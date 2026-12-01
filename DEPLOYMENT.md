# Despliegue de INTRANET

## Requisitos

- Node.js 22 LTS o posterior.
- PostgreSQL accesible desde el backend.
- PM2, systemd o un servicio equivalente para ejecutar `backend/dist/server.js`.
- IIS, Nginx u otro servidor web para publicar el frontend y reenviar `/api` al backend.
- Una carpeta persistente, escribible por la cuenta del servicio, para los archivos cargados.

## Variables del backend

Crear `backend/.env` en el servidor. No subirlo a Git.

```env
PORT=3000
CORS_ORIGIN=https://intranet.dominio.local
SESSION_TTL_MINUTES=30
COOKIE_SECURE=true

DB_HOST=servidor-postgresql
DB_PORT=5432
DB_NAME=portal_dashboard_db
DB_USER=usuario_aplicacion
DB_PASSWORD=REEMPLAZAR

UPLOAD_DIR=D:\INTRANET_DATA\uploads
AUTH_MODE=local

SSO_BASE_URL=
SSO_CLIENT_ID=
SSO_CLIENT_SECRET=
SSO_TIMEOUT_MS=10000

LDAP_URL=
LDAP_BASE_DN=
LDAP_DOMAIN=
LDAP_BIND_DN=
LDAP_BIND_PASSWORD=
```

### Autenticacion SSO

Para habilitar el SSO, cambiar solamente las variables del servidor. Los secretos nunca deben incluirse en Angular ni confirmarse en Git:

```env
AUTH_MODE=sso
SSO_BASE_URL=https://sso-pruebas.ejemplo.local/api
SSO_CLIENT_ID=IDENTIFICADOR_DE_LA_INTRANET
SSO_CLIENT_SECRET=SECRETO_ROTADO_PROVISTO_POR_SSO
SSO_TIMEOUT_MS=10000
SESSION_TTL_MINUTES=30
COOKIE_SECURE=true
```

`COOKIE_SECURE=true` requiere HTTPS. Puede usarse `false` exclusivamente durante una prueba temporal por HTTP. El frontend consume `/api` en su mismo origen; Nginx debe reenviar esa ruta al backend.

El SSO valida la identidad, pero PostgreSQL conserva el estado y el rol administrativo. La aplicacion no autoriza automaticamente por correo: cada cuenta debe vincularse manualmente mediante el identificador inmutable (`sub` o id) entregado por el SSO.

`UPLOAD_DIR` debe estar fuera de la carpeta que se reemplaza en cada despliegue. La cuenta que ejecuta Node.js necesita permisos de lectura, escritura y eliminación en esa ruta.

## Compilacion

```powershell
Set-Location backend
npm ci
npm run build
npm audit --omit=dev

Set-Location ..\frontend
npm ci
npm run build
```

El backend compilado queda en `backend/dist`. El frontend queda en `frontend/dist/frontend`.

## Secuencia de despliegue

1. Respaldar PostgreSQL, el `.env` productivo y `UPLOAD_DIR`.
2. Detener el servicio del backend.
3. Actualizar el codigo desde Git.
4. Aplicar las migraciones pendientes antes de iniciar la nueva version.
5. Ejecutar `npm ci` y las compilaciones.
6. Conservar el `.env` productivo; nunca sustituirlo por `.env.example`.
7. Publicar el frontend compilado en el sitio web.
8. Iniciar el servicio del backend.
9. Verificar `GET /api/health`, login, cierre de sesion, dashboard, permisos por rol, carga y descarga.

### Migracion del rol de RR. HH.

Esta version requiere ampliar la validacion de roles sin modificar los usuarios existentes:

```powershell
psql -d portal_dashboard_db -f backend/src/data/migrations/20261111-add-hr-admin-role.sql
```

Ejecutar el comando con una cuenta que pueda alterar `admin_users`. La migracion es transaccional y puede volver a ejecutarse si el constraint conserva el nombre `chk_admin_users_role`.

### Migracion de identidad SSO

Aplicar las migraciones de sesiones e identidad una sola vez antes de iniciar el backend con `AUTH_MODE=sso`:

```bash
psql -h SERVIDOR_BD -U USUARIO_MIGRACION -d portal_dashboard_db \
  -v ON_ERROR_STOP=1 \
  -f backend/src/data/migrations/20261201-add-admin-sessions.sql

psql -h SERVIDOR_BD -U USUARIO_MIGRACION -d portal_dashboard_db \
  -v ON_ERROR_STOP=1 \
  -f backend/src/data/migrations/20261130-add-sso-identity.sql
```

Luego vincular cada administrador autorizado usando el id inmutable confirmado por el SSO:

```sql
UPDATE admin_users
SET sso_subject = 'ID_INMUTABLE_ENTREGADO_POR_SSO'
WHERE login_name = 'usuario.institucional';
```

Verificar las cuentas y sus vinculos antes de habilitar SSO:

```sql
SELECT id, login_name, role, active, sso_subject
FROM admin_users
ORDER BY id;
```

## Proxy requerido

El proxy debe reenviar todas las rutas `/api/*` al backend, no solamente las rutas de autenticacion. Los archivos administrados se sirven bajo `/api/public/files/*`.

## Reversion

Si falla la verificacion, detener el backend, restaurar la carpeta publicada y el `.env`, iniciar la version anterior y restaurar la base de datos solamente si el despliegue incluyo cambios de esquema o datos.

## Respaldos posteriores

Incluir siempre en los respaldos:

- Base de datos PostgreSQL.
- Archivo `backend/.env`.
- Directorio configurado en `UPLOAD_DIR`.
