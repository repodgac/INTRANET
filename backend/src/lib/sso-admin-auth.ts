import type { AdminRole } from "./auth";
import { PortalRepository } from "./portal-repository";
import { ssoClient, type SsoValidation } from "./sso";

type SsoAdminRepository = Pick<
  PortalRepository,
  "getAdminUserBySsoSubject" | "recordAdminLogin"
>;

export interface SsoAdmin {
  id: number;
  username: string;
  role: AdminRole;
  mustChangePassword: false;
}

export async function findActiveSsoAdmin(
  validation: SsoValidation,
  repository: SsoAdminRepository
): Promise<SsoAdmin | null> {
  if (validation.user.id == null) {
    return null;
  }

  const admin = await repository.getAdminUserBySsoSubject(String(validation.user.id));
  if (!admin?.active) {
    return null;
  }

  return {
    id: admin.id,
    username: admin.login_name ?? admin.username,
    role: admin.role,
    mustChangePassword: false,
  };
}

export async function authenticateSsoAdmin(
  username: string,
  password: string,
  repository: SsoAdminRepository
) {
  const authenticated = await ssoClient.authenticate(username, password);
  const admin = await findActiveSsoAdmin(authenticated.validation, repository);

  if (admin) {
    await repository.recordAdminLogin(admin.id);
  }

  return { accessToken: authenticated.accessToken, admin };
}
