import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createAdminSessionToken,
  hashAdminSessionToken,
  readCookie,
} from "./admin-session";

test("la sesion usa un token aleatorio y almacenable solo como hash", () => {
  const firstToken = createAdminSessionToken();
  const secondToken = createAdminSessionToken();
  const firstHash = hashAdminSessionToken(firstToken);

  assert.notEqual(firstToken, secondToken);
  assert.notEqual(firstToken, firstHash);
  assert.equal(firstHash.length, 64);
  assert.equal(hashAdminSessionToken(firstToken), firstHash);
});

test("la cookie administrativa se extrae sin interpretar otras cookies", () => {
  const token = readCookie("theme=light; dgac_admin_session=abc%20123; other=value", "dgac_admin_session");

  assert.equal(token, "abc 123");
  assert.equal(readCookie("theme=light", "dgac_admin_session"), null);
});
