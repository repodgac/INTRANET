import "dotenv/config";

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  databaseUrl: process.env.DATABASE_URL ?? "",
  databaseHost: process.env.DB_HOST ?? "localhost",
  databasePort: Number(process.env.DB_PORT ?? 5432),
  databaseName: process.env.DB_NAME ?? "postgres",
  databaseUser: process.env.DB_USER ?? "postgres",
  databasePassword: process.env.DB_PASSWORD ?? "",
  uploadDir: process.env.UPLOAD_DIR ?? "uploads",
  authMode: (process.env.AUTH_MODE ?? "local").trim().toLowerCase(),
  ssoBaseUrl: (process.env.SSO_BASE_URL ?? "").trim().replace(/\/$/, ""),
  ssoClientId: (process.env.SSO_CLIENT_ID ?? "").trim(),
  ssoClientSecret: process.env.SSO_CLIENT_SECRET ?? "",
  ssoTimeoutMs: Number(process.env.SSO_TIMEOUT_MS ?? 10000),
  sessionTtlMinutes: Number(process.env.SESSION_TTL_MINUTES ?? 30),
  cookieSecure: (process.env.COOKIE_SECURE ?? "true").trim().toLowerCase() === "true",
  ldapUrl: process.env.LDAP_URL ?? "",
  ldapBaseDn: process.env.LDAP_BASE_DN ?? "",
  ldapDomain: process.env.LDAP_DOMAIN ?? "",
  ldapBindDn: process.env.LDAP_BIND_DN ?? "",
  ldapBindPassword: process.env.LDAP_BIND_PASSWORD ?? "",
  ldapUserSearchFilter:
    process.env.LDAP_USER_SEARCH_FILTER ??
    "(&(|(mail={{username}})(userPrincipalName={{username}})(sAMAccountName={{accountName}}))(objectClass=person))",
};
