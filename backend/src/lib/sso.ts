import { env } from "../config/env";

export interface SsoUser {
  id?: number | string;
  user_name?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
}

export interface SsoValidation {
  clientId: string;
  user: SsoUser;
}

interface SsoTokenResponse extends SsoValidation {
  access_token: string;
  expires_in?: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
}

export type SsoErrorCode =
  | "invalid_credentials"
  | "invalid_token"
  | "invalid_client"
  | "unavailable"
  | "misconfigured";

export class SsoError extends Error {
  constructor(public readonly code: SsoErrorCode) {
    super(code);
    this.name = "SsoError";
  }
}

export function isSsoEnabled() {
  return env.authMode === "sso";
}

export class SsoClient {
  async authenticate(username: string, password: string) {
    this.assertConfigured();

    const body = new URLSearchParams({
      grant_type: "password",
      username,
      password,
    });
    const basicCredentials = Buffer.from(`${env.ssoClientId}:${env.ssoClientSecret}`).toString(
      "base64"
    );
    const response = await this.request("/auth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicCredentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    if ([400, 401, 403].includes(response.status)) {
      throw new SsoError("invalid_credentials");
    }
    if (!response.ok) {
      throw new SsoError("unavailable");
    }

    const payload = await this.parseJson<SsoTokenResponse>(response);
    if (!payload.access_token) {
      throw new SsoError("unavailable");
    }

    const validation = await this.validate(payload.access_token);
    return { accessToken: payload.access_token, validation };
  }

  async validate(accessToken: string): Promise<SsoValidation> {
    this.assertConfigured();

    const response = await this.request("/auth/validate", {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if ([401, 403].includes(response.status)) {
      throw new SsoError("invalid_token");
    }
    if (!response.ok) {
      throw new SsoError("unavailable");
    }

    const payload = await this.parseJson<SsoValidation>(response);
    if (payload.clientId !== env.ssoClientId) {
      throw new SsoError("invalid_client");
    }
    if (!payload.user?.user_name && !payload.user?.email && payload.user?.id == null) {
      throw new SsoError("invalid_token");
    }

    return payload;
  }

  assertConfigured() {
    if (
      !env.ssoBaseUrl ||
      !env.ssoClientId ||
      !env.ssoClientSecret ||
      !Number.isFinite(env.ssoTimeoutMs) ||
      env.ssoTimeoutMs < 1000 ||
      env.ssoTimeoutMs > 30000
    ) {
      throw new SsoError("misconfigured");
    }

    let url: URL;
    try {
      url = new URL(env.ssoBaseUrl);
    } catch {
      throw new SsoError("misconfigured");
    }

    const isLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    if (url.protocol !== "https:" && !isLocal) {
      throw new SsoError("misconfigured");
    }
  }

  private async request(path: string, init: RequestInit) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.ssoTimeoutMs);

    try {
      return await fetch(`${env.ssoBaseUrl}${path}`, {
        ...init,
        signal: controller.signal,
      });
    } catch {
      throw new SsoError("unavailable");
    } finally {
      clearTimeout(timeout);
    }
  }

  private async parseJson<T>(response: Response): Promise<T> {
    try {
      return (await response.json()) as T;
    } catch {
      throw new SsoError("unavailable");
    }
  }
}

export const ssoClient = new SsoClient();
