import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer, type Server } from "node:http";
import { env } from "../config/env";
import { findActiveSsoAdmin } from "./sso-admin-auth";
import { SsoClient, SsoError } from "./sso";

let server: Server;
const originalConfig = {
  baseUrl: env.ssoBaseUrl,
  clientId: env.ssoClientId,
  clientSecret: env.ssoClientSecret,
  timeoutMs: env.ssoTimeoutMs,
};

before(async () => {
  server = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");

    if (req.url === "/auth/token") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        const form = new URLSearchParams(body);
        const expectedBasic = Buffer.from("DGAC_INTRANET:test-secret").toString("base64");

        if (
          req.headers.authorization !== `Basic ${expectedBasic}` ||
          form.get("grant_type") !== "password" ||
          form.get("password") !== "correct-password"
        ) {
          res.writeHead(401).end(JSON.stringify({ message: "invalid" }));
          return;
        }

        res.end(JSON.stringify({ access_token: "valid-token" }));
      });
      return;
    }

    if (req.url === "/auth/validate") {
      if (req.headers.authorization === "Bearer wrong-client-token") {
        res.end(
          JSON.stringify({
            clientId: "OTHER_CLIENT",
            user: { id: 1, user_name: "administrator@example.test" },
          })
        );
        return;
      }

      if (req.headers.authorization !== "Bearer valid-token") {
        res.writeHead(401).end(JSON.stringify({ message: "invalid" }));
        return;
      }

      res.end(
        JSON.stringify({
          clientId: "DGAC_INTRANET",
          user: { id: 1, user_name: "administrator@example.test" },
        })
      );
      return;
    }

    res.writeHead(404).end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  env.ssoBaseUrl = `http://127.0.0.1:${address.port}`;
  env.ssoClientId = "DGAC_INTRANET";
  env.ssoClientSecret = "test-secret";
  env.ssoTimeoutMs = 1000;
});

after(async () => {
  env.ssoBaseUrl = originalConfig.baseUrl;
  env.ssoClientId = originalConfig.clientId;
  env.ssoClientSecret = originalConfig.clientSecret;
  env.ssoTimeoutMs = originalConfig.timeoutMs;
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve()))
  );
});

test("SSO autentica desde backend y valida el cliente del token", async () => {
  const result = await new SsoClient().authenticate(
    "administrator@example.test",
    "correct-password"
  );

  assert.equal(result.accessToken, "valid-token");
  assert.equal(result.validation.clientId, "DGAC_INTRANET");
});

test("SSO rechaza credenciales incorrectas", async () => {
  await assert.rejects(
    new SsoClient().authenticate("administrator@example.test", "wrong-password"),
    (error) => error instanceof SsoError && error.code === "invalid_credentials"
  );
});

test("SSO rechaza tokens invalidos", async () => {
  await assert.rejects(
    new SsoClient().validate("invalid-token"),
    (error) => error instanceof SsoError && error.code === "invalid_token"
  );
});

test("SSO rechaza tokens emitidos para otro cliente", async () => {
  await assert.rejects(
    new SsoClient().validate("wrong-client-token"),
    (error) => error instanceof SsoError && error.code === "invalid_client"
  );
});

test("SSO usa el subject inmutable para obtener el rol local", async () => {
  const requestedSubjects: string[] = [];
  const repository = {
    getAdminUserBySsoSubject: async (subject: string) => {
      requestedSubjects.push(subject);
      return {
        id: 7,
        username: "local-admin",
        login_name: "local-admin",
        role: "super_admin" as const,
        active: true,
      };
    },
    recordAdminLogin: async () => undefined,
  };

  const admin = await findActiveSsoAdmin(
    {
      clientId: "DGAC_INTRANET",
      user: { id: 314, email: "administrator@example.test" },
    },
    repository as never
  );

  assert.deepEqual(requestedSubjects, ["314"]);
  assert.equal(admin?.role, "super_admin");
});

test("SSO no autoriza identidades sin vinculo local activo", async () => {
  const repository = {
    getAdminUserBySsoSubject: async () => null,
    recordAdminLogin: async () => undefined,
  };

  const admin = await findActiveSsoAdmin(
    {
      clientId: "DGAC_INTRANET",
      user: { id: 999, email: "missing@example.test" },
    },
    repository as never
  );

  assert.equal(admin, null);
});
