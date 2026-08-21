# Trackline operations

## First deployment

The supported minimal production shape is one Docker-capable Linux host, a public DNS record, and ports 80/443 reachable from the internet. Caddy obtains and renews the TLS certificate automatically; no separate web server, certificate job, or database host is required.

1. Point `trackline.example.com` (or your chosen hostname) at the host, then open inbound TCP 80 and 443. Install Docker Engine with the Compose plugin.
2. Copy `.env.production.example` to `.env`. Set `APP_DOMAIN`, the matching `PUBLIC_URL` (for example `https://trackline.example.com`), a unique 32+ character `AUTH_SECRET`, a strong `POSTGRES_PASSWORD`, Google OAuth client credentials, and the required Workspace domain. Keep `NODE_ENV=production` and do not set `DEV_AUTH_EMAIL`.
3. Run `docker compose --profile production up --build -d --wait`. The API container applies the idempotent v1 migration and workflow seed before it becomes healthy. Caddy is the only public service; API and Postgres are bound to loopback/internal Docker networking.
4. Configure the Google OAuth redirect URI as `https://trackline.example.com/api/auth/google/callback`, exactly matching `PUBLIC_URL`. The callback verifies Google ID-token issuer/audience, `email_verified`, and the `hd` Workspace claim. Startup rejects a missing Workspace domain or public URL.

For an update after pulling a new revision, run the same command. Inspect `docker compose ps` and `docker compose logs --tail=100 api caddy` if it does not become healthy. Do not run `docker compose down -v`: it deletes the named Caddy certificate storage; the Postgres data is stored under `POSTGRES_DATA_DIR`.

MCP is a local stdio client, never an HTTP endpoint or container.

## Local development without OAuth

For a local machine only, set `NODE_ENV=development` and `DEV_AUTH_EMAIL=developer@example.test`, then use **本機開發登入** / **Development sign in** on the sign-in page. This creates or reuses a synthetic `development:<email>` user and issues the same signed browser session as OAuth, so ActorContext, audit rows, authorization, and MCP-token ownership behave normally.

This route is structurally disabled unless both conditions are true. `NODE_ENV=production` rejects `DEV_AUTH_EMAIL` at startup, still requires `GOOGLE_WORKSPACE_DOMAIN`, and never permits the development route. Do not put `DEV_AUTH_EMAIL` in a deployed `.env`.

Run the fully isolated browser suite with `npm run test:e2e`. It starts a temporary Docker Compose project on ports 3100/55432, enables only the development login, waits for service health, runs Playwright, then removes containers, volumes, and the temporary data directory.

## Browser language and API messages

The browser UI supports `zh-TW` and `en`. It first uses the saved `trackline.locale` value in browser `localStorage`; with no saved value it uses the browser language, selecting `zh-TW` for a Chinese preference and `en` otherwise. The language selector is available before and after sign-in, so an operator can always change it.

This is a presentation-layer choice. REST and MCP do **not** negotiate `Accept-Language`, store a server-side locale, or change their response shape by locale. Clients must branch on the stable envelope error code (`STALE_WRITE`, `ISSUE_NOT_FOUND`, `VALIDATION_FAILED`, `UNAUTHORIZED`, `FORBIDDEN`, or `INTERNAL`) rather than parsing `error.message`. The browser maps these known codes to its selected language; non-standard messages are shown unchanged for diagnostics.

To exercise both locales in browser automation, set `trackline.locale` before navigation, then select the other language from the `Language` / `語言` control. The repository E2E test starts in English, signs in through the development route, changes to Traditional Chinese, and checks the command palette copy.

## Backup and restore drill

On the host, install a daily cron job (the app container must not own backup scheduling):

```cron
0 2 * * * DATABASE_URL='postgres://…' BACKUP_DIR=/srv/trackline-backups /srv/trackline/scripts/backup.sh
```

The script keeps 30 daily custom-format dumps. Test restoration into a disposable database:

```sh
createdb trackline_restore
pg_restore --clean --if-exists --dbname=trackline_restore /srv/trackline-backups/trackline-YYYY-MM-DD.dump
psql trackline_restore -c 'select count(*) from issues'
dropdb trackline_restore
```

Never restore over production without an explicit maintenance decision.

## MCP

Create/revoke named scoped agent tokens through the signed-in human REST endpoints; the secret is shown only at creation. A token-management settings UI is not part of the delivered v1 browser shell. Start the adapter locally:

```sh
TRACKLINE_API_URL=https://trackline.internal TRACKLINE_MCP_TOKEN=tl_… npm run mcp
```

Its stdout is reserved for MCP JSON-RPC. Logs/errors go to stderr. The adapter exposes semantic tools and the read-only `trackline://workflow` resource; it cannot make direct database writes.
