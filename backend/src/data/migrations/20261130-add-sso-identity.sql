BEGIN;

ALTER TABLE admin_users
ADD COLUMN IF NOT EXISTS sso_subject VARCHAR(200);

CREATE UNIQUE INDEX IF NOT EXISTS uq_admin_users_sso_subject
ON admin_users (sso_subject)
WHERE sso_subject IS NOT NULL;

COMMIT;
