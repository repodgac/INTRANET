import crypto from "node:crypto";
import { env } from "../config/env";

export const adminSessionCookieName = "dgac_admin_session";

export function createAdminSessionToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashAdminSessionToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function adminSessionExpiresAt() {
  return new Date(Date.now() + env.sessionTtlMinutes * 60 * 1000);
}

export function readCookie(cookieHeader: string | undefined, name: string) {
  if (!cookieHeader) return null;

  for (const entry of cookieHeader.split(";")) {
    const separator = entry.indexOf("=");
    if (separator < 0) continue;

    const key = entry.slice(0, separator).trim();
    if (key !== name) continue;

    try {
      return decodeURIComponent(entry.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
}
