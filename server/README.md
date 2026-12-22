# Shefin Dashboard API on Render

The server directory is a standalone Node.js service. The browser uses the Next.js site for all requests, including /api. Next.js forwards those requests to Express over HTTPS. This keeps session cookies on the frontend domain.

## QR REST API

[Endpoint reference and examples](../docs/qr-api.md) cover the public text generator at `GET /api/qr?=Hello` and the versioned `/api/v1/qr` routes. Preserve empty query parameter names through reverse proxies. Deploy the server first so the API key index exists before users see key management. Keep `APP_ORIGIN` set to the public frontend that serves `/qr/open`. Preserve Authorization headers, disable caching under `/api/*` and exclude request bodies and credentials from logging. No global QR secret is required. Install the platform-specific optional dependencies for Sharp when building the server.

## Deploy

1. Create a MongoDB Atlas database user with readWrite access to the dashboard database. Get the driver connection string and include the database name before the query string. URL-encode special characters in credentials.
2. In Render select **New → Blueprint**, connect the GitHub repository on main and use the root render.yaml. It selects a free web service that can sleep when idle. Choose a unique service name if required.
3. Enter the values below in Render. Keep secrets out of Git and the frontend.
4. In the Render service's **Connect → Outbound** panel, copy the outbound IP ranges into Atlas Network Access. Redeploy if the first connection timed out.
5. Open the service URL followed by /health. Expect HTTP 200 and `{"status":"ok"}` after the database indexes are ready. The root path is not a UI.
6. Keep Vercel rooted at the repository root so it can read the frontend package, `client/` and shared source. In the Vercel frontend's production environment set **API_ORIGIN** to the actual Render URL, for example `https://shefin-api.onrender.com`. Omit the trailing slash and /api. Redeploy the frontend so the build and server runtime both use this value. Keep NEXT_PUBLIC_APP_URL set to the frontend origin.
7. From the frontend, sign up with an address listed in ADMIN_EMAILS, verify the email code and open `/admin`. Test recovery with a Mailtrap sandbox before enabling live delivery.

| Render variable | Value |
| --- | --- |
| JWT_SECRET | Blueprint generates this automatically for new services. For manual or existing services generate with `openssl rand -hex 32` and store only on Render. |
| ADMIN_EMAILS | Comma-separated Portfolio owner emails. Keep a verified Owner configured to assign Admin access. See [Roles and permissions](../README.md#roles-and-permissions). |
| APP_ORIGIN | Exact frontend HTTPS origin, e.g. https://www.shefin.dev with no trailing slash. Use the canonical domain visitors open. |
| MONGODB_URI | Atlas URI ending in /dashboard followed by any connection options |
| MAILTRAP_API_TOKEN | Mailtrap Email Sending API token |
| MAIL_FROM | Bare sender address on a verified domain |
| MAILTRAP_INBOX_ID | Optional numeric inbox ID for sandbox delivery with a compatible token |

For a manual Render Web Service use Node 24, root directory `server`, build `npm run build && npm prune --omit=dev`, start `npm start`, health path `/health` and NODE_ENV=production. Render assigns PORT automatically. With a standalone copy of this directory use the repository root instead.

The build script installs the locked backend dependencies including TypeScript and type declarations even when NODE_ENV is production. Use `npm run compile` for repeat local builds with dependencies already installed.

## Troubleshooting verification

In the browser Network panel, inspect the status of the POST to `/api/auth/request-code`. Do not share request bodies, cookies or verification codes.

- **403 from the site** — Check that the address in the browser matches the API’s `APP_ORIGIN`, including the subdomain. Preview domains and custom domains differ. Restart the API after changing this setting.
- **404 or 502 with a non-JSON response** — Check `API_ORIGIN` in the frontend deployment and rebuild the frontend. The portfolio can render fallback content even when the API is offline. Check the API’s `/health` endpoint separately.
- **429** — Wait before requesting another code. If a code was already sent, use the most recent one.
- **503 with a JSON error** — Check the API logs for missing email settings or a Mailtrap delivery failure. A Mailtrap 403 in server logs means the request reached the provider. Verify sending permissions and the sender domain.

## Local checks

Use Node 24 and a local MongoDB on port 27017. Run `npm ci` and `npm test` here. Tests use a disposable database and mock Mailtrap. For a standalone server copy .env.example to .env, set local values and run `npm run build && npm start`. Use NODE_ENV=development and APP_ORIGIN=http://localhost:3000 for local HTTP. The standalone listener binds all interfaces. For loopback-only development use the parent project's dev script.

If writes return 403, check APP_ORIGIN against the browser origin. If recovery returns 503, check Mailtrap configuration. Rate limits are per process. Configure per-client throttling on the frontend proxy before scaling. The free instance has limited memory and concurrent password operations are memory intensive.

## API structure

Keep API tests in `tests/*.test.mjs`. They import the compiled modules from `../dist/`. Run `npm test` from this directory to compile and run all suites. To run the portfolio recovery drill alone, use `npm run compile && node --test tests/tools.test.mjs`.

Shared rules, portfolio schemas and defaults live in [`src/shared/`](src/shared). Import them by relative path inside the API. The frontend consumes these modules through its own `#shared/*` mapping. Keep request handlers and database code outside this folder.

[`src/index.ts`](src/index.ts) connects to MongoDB, starts scheduled jobs and listens for requests. [`src/app.ts`](src/app.ts) assembles the middleware and routers without starting the HTTP server, so integration tests can use ephemeral ports.

Follow a request from [routes](src/routes) through [middleware](src/middleware) to [controllers](src/controllers). Put business operations in [services](src/services), document types and collections in [models](src/models), and database connection and index setup in [lib/mongo.ts](src/lib/mongo.ts) and [config/database.ts](src/config/database.ts). Request schemas live in [schemas](src/schemas), Express extensions in [types](src/types) and reusable helpers in [utils](src/utils).

[`tests/structure.test.mjs`](tests/structure.test.mjs) checks the dependency direction. Lower layers must remain usable without importing routes or controllers.

- POST /api/auth/signup, login, logout, forgot, reset and password. GET /api/auth/me returns the signed-in account.
- GET /api/overview returns private counts for products, users and tasks. Only the Portfolio workspace also receives publishing totals, new enquiry count and maintenance status.
- GET and POST /api/products and /api/users. GET, PUT and DELETE individual records by appending /:id.
- GET and PUT /api/state/:key for kanban, notifications, profile, account and preferences. Legacy chat records remain accessible through authenticated GET /api/state/chat in their original workspace. New chat writes are disabled.

JWTs use HS256 and expire after seven days. A session digest and account version in MongoDB enforce revocation. Changing JWT_SECRET signs everyone out. Existing passwords and records are retained, but legacy cookies require a fresh login. Development generates an ephemeral key if omitted.
