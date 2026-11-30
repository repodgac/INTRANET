import { Request, Response, NextFunction } from "express";
import type { AdminRole } from "../lib/auth";
import {
  adminSessionCookieName,
  hashAdminSessionToken,
  readCookie,
} from "../lib/admin-session";
import { isLdapEnabled } from "../lib/ldap-auth";
import { isSsoEnabled } from "../lib/sso";
import { PortalRepository } from "../lib/portal-repository";

export interface AuthenticatedRequest extends Request {
  adminSessionTokenHash?: string;
  adminUser?: {
    id: number;
    username: string;
    role: AdminRole;
    mustChangePassword: boolean;
  };
}

const portalRepository = new PortalRepository();

export async function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const sessionToken = readCookie(req.header("cookie"), adminSessionCookieName);
  if (!sessionToken) {
    return res.status(401).json({ message: "Autenticación requerida." });
  }

  const tokenHash = hashAdminSessionToken(sessionToken);
  const admin = await portalRepository.getAdminUserBySessionHash(tokenHash);
  if (!admin?.active) {
    return res.status(401).json({ message: "Sesión inválida o expirada." });
  }

  req.adminSessionTokenHash = tokenHash;
  req.adminUser = {
    id: admin.id,
    username: admin.login_name ?? admin.username,
    role: admin.role,
    mustChangePassword: isLdapEnabled() || isSsoEnabled() ? false : admin.must_change_password,
  };

  const passwordChangeAllowedPaths = new Set([
    "/api/auth/me",
    "/api/auth/change-password",
    "/api/auth/logout",
  ]);
  const requestPath = req.originalUrl.split("?", 1)[0];
  if (req.adminUser.mustChangePassword && !passwordChangeAllowedPaths.has(requestPath)) {
    return res.status(403).json({
      code: "PASSWORD_CHANGE_REQUIRED",
      message: "Debe cambiar la contraseña temporal antes de continuar.",
    });
  }

  next();
}

export function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.adminUser?.role !== "super_admin") {
    return res.status(403).json({ message: "Se requieren privilegios de super administrador." });
  }

  next();
}

export function requireRoles(...roles: AdminRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.adminUser || !roles.includes(req.adminUser.role)) {
      return res.status(403).json({ message: "No tiene permisos para realizar esta acción." });
    }

    next();
  };
}
