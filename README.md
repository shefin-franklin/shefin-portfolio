# [Shefin Franklin’s portfolio](https://www.shefin.dev/)

Shefin Franklin’s personal site and publishing dashboard. Next.js renders the portfolio, blog and project pages. An Express API stores content and accounts in MongoDB. Owners and admins can preview, publish and schedule content without redeploying the site.

| [Home](https://www.shefin.dev/) | [Blog](https://www.shefin.dev/blog) | [Projects](https://www.shefin.dev/projects) |
| --- | --- | --- |
| [![Portfolio homepage](client/public/portfolio-homepage.png)](https://www.shefin.dev/) | [![Blog listing](client/public/portfolio-blog.png)](https://www.shefin.dev/blog) | [![Project listing](client/public/portfolio-projects.png)](https://www.shefin.dev/projects) |

[Quick start](#local-development) · [Publishing](#managing-the-portfolio) · [Live updates](#live-updates-and-maintenance) · [Roles](#roles-and-permissions) · [Site settings](#site-settings) · [Deployment](#deployment) · [Google Search](#get-the-site-into-google-search) · [Troubleshooting](#diagnosing-api-failures)

## Local development

Use Node.js 24, npm, [Bun](https://bun.sh/docs/installation) and Docker Compose. The frontend uses `bun.lock` and the API uses `server/package-lock.json`. If you already have a MongoDB instance, set `MONGODB_URI` in `.env.local` and skip the Compose command.

```sh
git clone https://github.com/shefin-franklin/shefin-portfolio.git
cd shefin-portfolio
bun install --frozen-lockfile
npm --prefix server ci
cp env.example.txt .env.local
docker compose up -d --wait
npm run dev
```

Open [localhost:3000](http://localhost:3000). The dev command starts Next.js on port 3000 and Express on port 4000. Next.js forwards browser requests under `/api` to Express. Compose starts MongoDB 8 on `127.0.0.1:27017`.

| Local check | Expected result |
| --- | --- |
| [API health](http://127.0.0.1:4000/health) | HTTP 200 with `{"status":"ok"}` when MongoDB responds |
| [Published portfolio](http://localhost:3000/api/portfolio) | A new database shows ten sample posts and fourteen projects |
| [Sitemap](http://localhost:3000/sitemap.xml) | The homepage, both listings and each public entry |

Local development can show sample content while Express is offline. Check API health before testing sign-in or saving changes. Stop the dev command with Ctrl+C and use `docker compose stop` to keep the database volume.

### Tools

Open [Tools](http://localhost:3000/tools) from the portfolio or the Projects page. All 13 editors inherit the portfolio’s typeface, palette, surfaces and appearance settings. Search or filter by category, then use the bookmark icon to pin a tool in this browser. The shared styles live in `client/src/features/tools/surface.module.css`. PDF processing libraries load on demand.

| Route | Workflow |
| --- | --- |
| `/tools/eventforge` | Publish events, register for tickets, manage the door and download attendance reports or certificates. |
| `/tools/formforge` | Build surveys and quizzes with conditional pages, private responses and verifiable certificates. See the [FormForge guide](docs/formforge.md). |
| `/tools/resume` | Build a resume with a live A4 preview, choose a template, compare job keywords locally and export PDF or plain text. |
| `/tools/pdf` | Preview original pages locally, reorder and merge up to 300 pages, split ranges, rotate or add text. Compression handles up to 75 pages and can be cancelled. It rasterises the pages. Keep the original for searchable text, links and forms. |
| `/tools/image` | Edit, crop and resize images, remove a flat background color, add a watermark or convert a batch to JPEG, PNG or WebP. |
| `/tools/image?mode=photo` | Crop or fit an image, choose pixel dimensions and export PNG or size-limited JPEG. Check application requirements before submitting. |
| `/tools/invoice` | Prepare an invoice with up to eight items. Choose the correct GST treatment and verify rates. Saved clients are local to the current browser profile. |
| `/tools/csv` | Filter, sort and export CSV, TSV and flat JSON data locally. Open legacy Study Deck and Attendance Planner JSON backups here. |
| `/tools/split` | Divide expenses, review balances and export a settlement plan. |
| `/tools/certificates` | Preview a UTF-8 CSV with a `name` column. Sign in to issue up to 50 certificates per batch, redownload the ZIP or revoke the batch. |
| `/qr` | Customize and download QR codes. |
| `/url-shortener` | Shorten links, manage destinations and view click counts. |
| `/link-in-bio` | Publish a page with your links and social profiles. |
| `/gradescope` | Calculate KTU B.Tech SGPA and CGPA and plan target grades. |

Image Studio processes up to 20 files in a tab, with a 20 MB limit per image and 100 MB combined. Use **Select crop** on the original, then adjust the output size and framing. **Apply edits to all images** copies the current settings while keeping individual crop selections. Percentage resizing scales each cropped image independently. Export settings apply to the entire batch. In **Export**, you can also combine the queue into one PDF, with a portrait or landscape A4 page per image. Images stay in memory until you close or reload the page. Re-encoding produces a still image without the original EXIF data. For passport and signature sizes, select **Passport photo or signature** in Image Studio. Its two print presets set 300 ppi in the downloaded JPEG or PNG. The optional JPEG file size limit includes the print metadata.

ResumeForge saves one draft in this browser by default. **Draft & backup settings** lets you disable autosave or move drafts between devices as JSON. Keep backups private. If a character is unsupported by the built-in PDF fonts, use **Print** and save as PDF with the browser’s fonts. The checklist and job keyword comparison are writing aids. They cannot predict an employer’s screening results.

Signing in enables one public snapshot per account via **Share**. Anyone with its link or QR code can view and download it. **Update published resume** keeps the same link. **Revoke link** disables it and a later publication gets a new URL. Publishing uses the API, MongoDB and the same optional Cloudinary image configuration as account photos.

Certificate Studio requires the API and MongoDB for issuance and verification. Use the public site origin when issuing real certificates. Each PDF links to `/tools/certificates/verify/{id}` on the issuing site. Anyone with an individual link can see that recipient’s name, achievement, date and claimed issuer. The link confirms the stored record only. Revoking a batch or deleting the account removes the verification records. Keep the ZIP and its list of verification links private.

### EventForge

Run the API with MongoDB. Open [EventForge](http://localhost:3000/tools/eventforge) and sign in with a verified portfolio account to host or register. Drafts are private to the team. Publishing makes the page available to anyone with its link. Enable public discovery to include it in search. Event times display in each visitor’s local time zone. The banner uses the existing artwork and optional Cloudinary configuration.

Filter discovery by category, price, date and remaining capacity. Sort by start time, lowest price or confirmed admissions. **My events & tickets** separates registrations, hosting duties and past or cancelled events. Download an event as an iCalendar file with **Add to calendar**. This is a snapshot, so import a fresh copy if the event changes.

General admission is the default. For reserved seats, choose **Numbered seating**. Rows run from the front in groups of ten with a partial last row when needed. With certificates disabled, a host can allow up to six seats on a single QR pass. The booking contact answers the form once and everyone enters together. The fee applies per seat. A waitlist entry is always for one person. If a seat opens before the deadline, the system assigns it automatically.

The server checks seat availability on submission. Choosing seats on screen does not reserve them. Before the registration deadline and check-in, the buyer may change seats while keeping the same quantity. Changing a confirmed booking replaces its QR code. The roster and exports show the assigned seats.

Attendees may edit their name and answers before registration closes and before check-in. Saving a change replaces an issued QR code. If a ticket is lost or shared by mistake, use **Replace ticket code** before admission. Each replacement invalidates all older copies. Download the updated PDF. Attendance certificates use the event creator’s time zone for new events. Older events without a saved zone use UTC.

An owner can manage up to 50 events, assign up to 20 team members and set up to six custom questions. Organizers can edit details, manage registration and export the filtered roster. Volunteers see totals and can check in guests. Use **Open scanner** on HTTPS or localhost, allow camera access and confirm each entry. Manual ticket codes also work. Check-in opens two hours before the event and closes at the end. Enabled certificates are issued on check-in and use Certificate Studio’s verification route. Hosts can revoke them from the roster.

Each event has up to 1,000 reserved or confirmed places and 500 waitlist entries. Vacancies promote the earliest waiting participants while registration is open. The dashboard refreshes every five seconds. The running API checks for expired holds, payment updates and email jobs every 30 seconds. Configure Mailtrap and `APP_ORIGIN` for confirmation, schedule, cancellation and certificate notices and a reminder within 24 hours of the start. Without email, attendees can still use **My events & tickets**.

For paid events set an HTTPS `APP_ORIGIN`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `EVENTFORGE_MERCHANT_EMAIL` on the API only. Use Razorpay test keys first. Only that verified merchant account can own paid events. Fees are in whole INR. Registration closes at least 35 minutes before the start. Start Razorpay checkout within the first 14 minutes of a 30-minute reservation. The API checks the stored Payment Link, amount, currency and reservation reference directly with Razorpay before issuing a pass. Linked holds require provider verification before release. The merchant handles refunds in Razorpay, including after cancellation. Export records before deleting the host account.

### GradeScope

Open [GradeScope](http://localhost:3000/gradescope) for the KTU B.Tech planner. Choose a starter layout or enter any department’s courses and credits from the grade card. Layouts are editable examples. Check the letter-to-point scale under **Grade scale & calculation rules** or enter numeric points directly. Enter a reported SGPA with its credits to include a completed semester without listing its courses.

Pending grades count only toward planning. Failed grades contribute zero points with their credits included. Exclude non-GPA courses and replace a cleared backlog in its original row. For a cumulative goal, enter future credits in addition to any pending courses already on the sheet. Estimates use unrounded weighted totals. Data stays in browser storage, so clear the sheet after using a shared device.

### Create the first owner

You can browse the sample site without email credentials. To register an owner, edit the root `.env.local` using [env.example.txt](env.example.txt) as a starting point.

| Variable | Local value |
| --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/dashboard` for Compose |
| `APP_ORIGIN` | `http://localhost:3000` — use the same hostname and port in the browser |
| `ADMIN_EMAILS` | Your email address, or several addresses separated by commas |
| `MAILTRAP_API_TOKEN` | A Mailtrap token with access to your sandbox |
| `MAILTRAP_INBOX_ID` | The numeric sandbox inbox ID. Omitting this selects live delivery. |
| `MAIL_FROM` | A valid sender email address |
| `JWT_SECRET` | Generate once with `openssl rand -hex 32`. A stable secret keeps sessions valid across restarts and enables two-factor setup. |

1. Restart `npm run dev` after editing the file. Keep credentials out of Git.
2. Open [Sign up](http://localhost:3000/auth/sign-up) using a listed owner address. Retrieve the six-digit code from Mailtrap and complete verification within ten minutes.
3. Open [Edit portfolio](http://localhost:3000/admin). Use [Sign in](http://localhost:3000/auth/sign-in) for an existing account. Only verified Portfolio accounts listed in `ADMIN_EMAILS` receive the Owner role.

### Cloudinary for profile images

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` together in the **API service** environment on Render, then restart the API. Use a separate Cloudinary product environment in root `.env.local` for local development. Keep the secret out of Vercel, client code, logs and Git. The API signs requests locally and needs the actual secret. No unsigned preset is needed.

Account photos, banners, dashboard profile photos and link page artwork use authenticated Cloudinary images. Public IDs follow `portfolio/<hashed owner>/<photo or banner>/<random ID>`. The API validates and re-encodes each upload as WebP. MongoDB stores the signed delivery URL and cleanup metadata. Anyone who receives a signed image URL can view that image while it exists. Publishing a link page shares the selected images. Replacing an account image leaves any saved draft or published copy intact.

With all three settings absent the API keeps the existing inline MongoDB behavior. Incomplete settings or provider failures reject new uploads. Existing inline images migrate when their profile or page is saved with the image included. Republish a link page to update its live copy. The running API checks for unused assets after a five-minute grace period and requests CDN invalidation. Avoid changing Cloudinary environments or removing signing credentials without migrating existing assets.

To verify a deployment, save a new photo and banner, reload the account and check that the image requests succeed on `res.cloudinary.com`. Confirm that replacing one image leaves the other unchanged. PDF editing stays in the browser.

### Development checks

Run these commands from the repository root. The API tests create disposable databases on `127.0.0.1:27017` and simulate email delivery. Keep local MongoDB running even if development uses a remote database.

```sh
npm run typecheck
npm run lint:strict
npm test
npm run build
```

Run `npm run check` to run strict lint and deprecation checks, both TypeScript checks, both test suites and the production web build. Run `npm run dev:web` or `npm run dev:api` to restart just one process. All commands run from the repository root and the local processes share the root `.env.local`.

Run `npm run test:web` for the frontend and project structure checks without MongoDB. Use `npm run test:api` for the API suite alone. Both commands discover new `*.test.mjs` files in their respective test directories.

## Production request handling

Concurrent public portfolio requests on the same API instance share one in-flight database read per section. Completed responses are never cached by this mechanism. Local writes and MongoDB change events immediately invalidate pending reads for subsequent visitors.

Public content and revision probes have a five-second database budget. Concurrent health checks share a separate 2.5-second ping. Set the hosting health timeout above that budget. Allow at least 30 seconds for shutdown so existing 20-second live polls can finish before the API closes remaining connections at 25 seconds.

The frontend blocks framing and disables camera, microphone and location permissions. Authentication pages suppress referrers. Preserve these response headers at your CDN.

## API protections and diagnostics

Owners and admins can open **Site settings → System health** to see the last ten API failures, request IDs and rate-limit counts for the current server process. Planned maintenance is excluded. Restarting clears this snapshot. For longer investigations use the activity log and private server logs. Never include credentials or request bodies in diagnostics.

The API limits each source IP to 900 requests per minute before body parsing. Smaller independent limits cover sign-in, email, recovery, QR and short-link actions. Respect the `Retry-After` header on HTTP 429. Clients should send uncompressed JSON up to 1 MB, or 160 KiB for the QR REST API. Keep health probes on `/health`.

In production, MongoDB shares per-account authentication limits, OAuth stage limits, demo, contact and admin action quotas, link creation and edits, and QR creation, pause and revocation limits. Counters expire automatically and contain hashed keys. Protected actions fail closed if the counter store is unavailable. Set `SHARED_RATE_LIMITS=true` to exercise this locally. General IP limits and public read limits remain per process to keep normal page loads independent of quota writes. Check how your hosting proxy forwards client addresses. If several visitors share one proxy address, they can share a quota. Apply additional per-client limits at Cloudflare for multi-instance deployments and restrict direct origin access. Only trust verified proxy hops.

## Monitoring and recovery

- **Portfolio uptime** in GitHub Actions checks the homepage and `/api/health` every 15 minutes with three attempts. The homepage must return the rendered portfolio or planned maintenance screen. Generic HTML and the reconnect screen fail the check. Enable Actions and failed workflow notifications in GitHub. Scheduled runs can be delayed. After deploying the API and frontend, run the workflow manually to confirm connectivity. The existing direct API `/health` probe still works.
- Each API startup and the first hourly check after midnight UTC save and verify the current stored portfolio revision. Unchanged revisions renew their 30-day retention. Failed checks retry hourly. Pre-edit backups continue independently. Restore through **Site settings → Backups**.
- **Portfolio recovery drill** runs every Monday in a disposable MongoDB service using test data. It checks snapshot reads, expiration, stale writes and restoration. It never accesses production. These snapshots share the portfolio database and cover approved portfolio content only. Enable separate database-provider backups for full disaster recovery, including accounts and tool data.
- The API creates indexes at startup for inbox ordering, activity by application and date, visit day ranges and quota expiration. The workspace reuses creator and creation-time indexes for both tools.

## My account

### Reading and browsing

Filter posts by reading time or projects by demo and GitHub availability. Search, topic, sort and saved-item choices work together in the URL. On a detail page, choose larger text or print a copy. Authors can use `## Heading` on a line by itself for a section heading and blocks of `- list item` lines for lists. Two or more headings generate section links. Article text stays plain text without embedded HTML.

### Saved posts and projects

Use the bookmark icon on a blog or project card, or **Save** on a detail page. Guests return to the chosen entry after sign-in and can save it there. Signed-in readers can filter by **Saved**, search and topic together. Sort by title, publication date when available, or reading time on the blog.

[Saved posts](https://www.shefin.dev/blog?saved=1) and [Saved projects](https://www.shefin.dev/projects?saved=1) show only currently published entries. Each portfolio account can store up to 250 paths. Unpublished entries stay hidden until their paths are published again. Remove individual items using their bookmark buttons or use **My account → Overview → Clear saved items** to remove the list, including hidden paths. New saves sync through the existing account updates connection.

### Link in bio

Open **/link-in-bio** to try the example, or sign in to create one page per portfolio account. The project is seeded once alongside the QR generator and URL shortener. The builder uses the existing API, sessions and MongoDB connection.

1. Choose a public name and a 3–32 character username. New pages start with your generated account mark. Choose another logo and banner or upload your own. Add an optional bio. Search indexing starts off.
2. Add up to 16 public HTTPS destinations. Drag to reorder or use the arrow buttons. Optional start and end times use the editor’s local time zone and are saved in UTC.
3. Choose a palette and font under **Design**. You can override the logo background in **Profile**. **Save draft** keeps the live version unchanged. **Publish page** makes your page available at `/u/<username>`. A conflict asks you to reload before overwriting another edit.
4. Copy the URL, share it on WhatsApp or download the QR code. Total views and clicks include repeat visits. **Unpublish** keeps the draft and reserves the address.

Choose or change a username under **My account → Profile** without publishing a draft. The editor also accepts a new username when you publish. Signed-in users see availability while typing. A unique MongoDB index protects names during concurrent saves. After the first publication, old addresses redirect to the current page and remain reserved. Each account can keep up to ten distinct addresses and can switch back to one of them. Unpublishing or hiding disables all public addresses.

The WhatsApp button includes the published revision in the shared URL so a new publication can get a fresh preview. Copy link and QR codes use the clean address. Use **Preview published WhatsApp card** to see the 1200 × 630 image with Outfit typography, your published banner, logo, name and username. Messaging apps may cache earlier previews.

Visitors can report a page. Portfolio administrators can review reports, find a username, hide a page or restore it under **Site settings → Link pages**. Account deletion removes content and counters while keeping published addresses unavailable for reuse.

Keep `/api/bio/*`, `/u/*` and `/share/bio/*` out of CDN page caches. The API filters scheduled links before rendering. Social networks may keep independent preview caches. The public and private APIs must share the existing site origin.

### Finding saved links and QR codes

Open **My links** or **My codes** while signed in. Search across all pages by private label, short-link slug, destination URL or QR code ID. You can combine search with a filter and sort by newest, oldest or most clicks or scans. **Clear filters** restores the newest items first.

Both libraries can show active items, paused items or items expiring within seven days. The link library also distinguishes expired links from those that reached their click limit. The code library has a password-protected filter and omits expired or exhausted codes.

Use **Rename** or **Add label** to give an item a private name of up to 60 characters. Save an empty label to remove it. Labels appear in your library and account overview. They are stored as plain text, so keep passwords and sensitive information out of them. Changing a label preserves shared addresses, printed QR codes, usage counters and access limits. If another device changes the label first, cancel the edit and reopen it to see the latest value.

### Account shortcuts

Bookmark [My codes](https://www.shefin.dev/qr?library=1) or [My links](https://www.shefin.dev/url-shortener?library=1) to reopen your library when signed in. Account tabs also have direct URLs, including [Security](https://www.shefin.dev/auth/account?panel=security) and [Devices](https://www.shefin.dev/auth/account?panel=devices).

Select the **My account** icon in the header to open [My account](https://www.shefin.dev/auth/account). Guests see **Log in** and **Sign up**. Signing in from the QR generator or URL shortener returns you to that tool. Each registered application keeps its accounts and sessions separate.

- **Overview** combines your latest three short links and QR codes with active counts, clicks and scans. Open a library to manage individual items. Totals cover retained links and unexpired managed codes. Static codes generated locally are private to the browser. Tool changes refresh the overview through the existing account update connection. The overview also refreshes at the next expiry, including items outside the three most recent rows.
- **Profile** opens by default. You can reserve your public username, update your name, add a private bio and website, and customise your logo and banner. Signup creates a mark from the first letter or digit of your name, using the site’s angular S design for Latin initials. Pick a preset or upload a JPEG, PNG or WebP up to 2 MB each. The browser centre-crops logos to a square and banners to 3:1. Profiles without a saved banner start with Twilight lake. Use the pencil on the profile card to jump to the banner picker, then choose **Save changes**. The header uses a generic profile icon. **Colour palette** coordinates your banner and logo. Choose a custom **Logo background** or select **Match theme** to restore automatic colours. New link pages use the same Twilight defaults. To share your artwork, choose **Copy my account logo and banner** in the link page builder and publish the page. Later account edits stay private. A conflicting edit in another tab prompts you to reload the latest details. Email and role are read-only here.
- **Security** lets you change your password and set up an authenticator. When two-factor authentication is on, changing your password requires a fresh authenticator code or a single-use recovery code. Keep the server’s `JWT_SECRET` stable so existing authenticator keys remain usable.
- **Replace recovery codes** is available under Security in both My account and the dashboard’s Site settings. Check how many codes remain and replace lost or exhausted sets with your password and a fresh authenticator code. Enabling an authenticator or replacing codes signs you out everywhere. Save the six new codes privately before leaving the screen. Each works once and previous sets stop working immediately.
- **Forgot password** sends a link valid for 15 minutes. A failed email request leaves the last active link usable until it expires. A successful password change or change to two-factor settings invalidates outstanding reset links. Resetting a password leaves two-factor authentication enabled.
- **Devices** shows sign-in and expiry times. Revoke one session or sign out all other devices. Use **Sign out** for this browser.
- Portfolio accounts have shortcuts to **My links** and **My QR codes**. Accounts for other applications stay within their application.

### Account deletion

In **My account → Security → Delete account**, users confirm their password, enter a fresh authenticator or recovery code if enabled, type `DELETE` and choose **Delete permanently**. Google or GitHub users without a password request a single-use email code via Mailtrap. It expires in ten minutes. Owners and admins must resolve staff access with the site owner first.

`DELETE /api/auth/me` and the scoped `/api/apps/:appId/auth/me` route only remove the authenticated account. The server checks the member identifier against the session, rejects stale account versions and clears the scoped cookie. Use `POST` on the corresponding `/me/deletion-code` endpoint for provider-only accounts. Deploy the API before the frontend.

Deletion ends all sessions for the selected account. Portfolio deletion also removes saved short-link destinations and managed QR codes. Removed slugs stay reserved. The API records a cleanup job before deleting the account and repeats cleanup after a minute to catch concurrent writes or interruptions. A 202 response means cleanup is pending. Keep the API running for retries. See the [privacy policy](https://www.shefin.dev/privacy-policy#account-deletion) for separate retention periods and the contact option.

### Newsletter preferences

The portfolio login and registration pages offer an optional newsletter checkbox. Email and social sign-in save consent after successful authentication. Leaving the box unchecked preserves the existing choice. Clear **Email me new posts and projects** in **My account** and save to unsubscribe. Changing your account email clears the preference. The API stores the preference on the account. Newsletter delivery requires a separate mailing workflow.

### Google and GitHub sign-in

Set `APP_ORIGIN=https://www.shefin.dev` on the Express API. Register a **Web application** in [Google Auth Platform](https://console.cloud.google.com/auth/clients) and an **OAuth App** in [GitHub developer settings](https://github.com/settings/developers). Use the exact public frontend callbacks below. The frontend proxies them to Express.

| Provider | Callback URL | Express environment variables |
| --- | --- | --- |
| Google | `https://www.shefin.dev/api/auth/oauth/google/callback` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| GitHub | `https://www.shefin.dev/api/auth/oauth/github/callback` | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` |

- Store the credentials as API secrets. Never use `NEXT_PUBLIC_` for them. Deploy the API and frontend together because they exchange a confirmation ID. Each sign-in button appears when its own credential pair and origin are configured. Email sign-in remains available. If Google is in testing, add test users or publish the consent app before opening access.
- For development use separate clients, replacing the origin with `http://localhost:3000` in both callbacks and `APP_ORIGIN`. Always begin and finish sign-in on the same host so the browser can return the temporary cookie.
- Google must confirm the email address and GitHub must provide a verified primary address. Sign-in uses single-use state, PKCE and a five-minute window. Provider tokens are discarded after identity verification. A new account is created only when registration is open and the address is unreserved. Create the first owner through email verification.
- If prompted for a password or second factor, finish in the same tab within five minutes. Starting a new social sign-in replaces the previous confirmation. If a prompt expires, start again.
- To connect an existing account, sign in with a provider using the same email, then confirm the existing password and any second factor. A verified provider address plus password confirmation can verify an ordinary user. Owners and administrators must verify their account first. Expired email changes no longer block login. Future provider logins still require the second factor. **My account → Security** lists connected providers. For provider-only accounts, use the password reset link there to set a password before disconnecting a provider, adding another one or enabling two-factor authentication. This requires working Mailtrap delivery. Disconnecting ends other sessions.
- Separate applications use the same registered callbacks. Each sign-in is bound to the application where it started. Provider identities, roles and sessions remain scoped to that application.

## URL shortener

Open [the shortener](https://www.shefin.dev/url-shortener) or choose **Open shortener** on its [project page](https://www.shefin.dev/projects/url-shortener). Every address follows `https://www.shefin.dev/url-shortener/<slug>`. Use public HTTPS destinations only. Anyone with a link can read its target, including query parameters and fragments.

- **Guests** get random names that expire in seven days. Copy the link, download a QR code or remove the link before leaving the result screen.
- **Signed-in users** can choose a unique name of 3–48 letters, digits and single hyphens between words. Names are lowercased. Leave the field empty to use a random name. Set a local expiry date, a duration or a limit of 1–1,000,000 clicks. By default an account link has no expiry or click limit.
- **Redirect immediately** is the default for new and existing links. Signed-in creators can instead choose **Redirect after 5 seconds** or **Wait for confirmation**. The countdown pauses when the tab is hidden. Recipients can pause it, resume it or continue manually. The explicit `/preview` address always waits for confirmation.
- **My links** lets you search by slug, private label or destination, view counts, edit a destination or redirect setting, pause, resume or permanently delete your links. Edits keep the original address, QR code and counters. Deleted names remain reserved.
- **Recipients** can append `/preview` to review the address before opening it. If the owner edits the link before they continue, the updated destination appears for review. A regular redirect counts once, including repeat visits and bots that follow links. Preview pages, HEAD requests and detected prefetches use no clicks.

**WhatsApp previews** are available for short links, posts and projects. The share button opens WhatsApp with the URL and lets you choose the recipient. Recognized WhatsApp and social preview requests receive Open Graph metadata and a 1200 × 630 PNG for active short links without spending a click. The card shows the destination hostname and short name. It omits the destination path, query and fragment. The server never downloads the destination. Chat services can cache old previews or disable them entirely. Test changes with a fresh link on a public HTTPS deployment.

Deploy the Express API first. Keep `APP_ORIGIN` and the frontend’s public origin aligned. The API creates the MongoDB indexes and adds the editable project once on startup. It preserves existing entries, drafts and later deletions. If a project review is pending or the portfolio is full, resolve that first and restart the API. The administrator can also use **Add sample entries**. Keep the demo URL set to `https://www.shefin.dev/url-shortener` for the project’s launch button.

## QR code generator

Open the [project details](https://www.shefin.dev/projects/qr-code-generator) and choose **Open generator**, or go directly to [the editor](https://www.shefin.dev/qr). The QR generator is an editable portfolio project. An API upgrade adds it once to existing portfolios, preserving matching entries and drafts. If the project list is full, a review is pending or the document is too large, the API defers the addition until a later restart. The admin sample picker also includes the QR project. Keep the live demo URL set to `https://www.shefin.dev/qr` to show **Open generator** on its detail page.

| Access | Available features |
|---|---|
| Guest | Direct codes for a website, plain text, contact, phone, email, SMS, Wi-Fi, social profile or location. Colours, live scan checks, copy and 512 or 1024 px PNG downloads. |
| Signed-in portfolio user | All guest features plus secure online codes, the text viewer, multi-link lists, passwords, expiry, scan limits, My codes, patterns, corner styles, logos, error correction, quiet zone, SVG and PNG up to 4096 px. |
| Recipient | Open a shared code without a portfolio account. Protected codes also require the creator’s password. |

Guests can select a locked feature, including **Multi-link**, to see what it does. **Keep editing** closes the prompt without changing the draft. Select **Sign in** on the generator to return there after authentication. Users, admins and owners have the same QR tools. Application-specific and demo sessions do not grant access. The API checks the portfolio session for creation and management and limits each library to its creator.

- Customise colours, patterns, corners, quiet zone and error correction. Adding a centre logo enables high error correction. PNG, JPEG and WebP logos up to 5 MB are processed locally.
- Check the live preview, copy a PNG, or download a PNG or SVG. The browser tries to read the rendered artwork with jsQR. Test the final size on a phone before printing.
- Direct codes embed the content, including any Wi-Fi credentials. Anyone with the image can read it. They work without this site and cannot be revoked.

### Security and limits

After sign-in, **Text** opens a copyable message. Choose **Plain text · offline** to embed raw text, which some cameras offer to search for. **Multi-link** shows 2–10 HTTPS destinations with their addresses. Both viewers use a clean `/qr/open/<token>` link by default.

1. Open **Security & limits** for any QR type. Choose a scan limit of 1–1,000,000, a duration or a local expiry date and time, and optionally a password of at least 12 characters. For revocation alone, use an online link without limits.
2. Select **Create secure QR code**. For limited codes, the visitor taps **Open QR code**. The server counts each authorized release of content, including repeat opens. Camera previews, page loads and incorrect passwords use no scans. Once either limit is reached, subsequent attempts show **QR code expired**. No limit can erase copies already saved.
3. Save the image or copy the URL before resetting or leaving the editor. The server cannot recover the scan secret. Editing content or access settings requires a new code. Restyling and switching tabs keep the same URL and limits.
4. Open **My codes** to view active and paused codes on any device signed into the same account. Use a non-sensitive name to identify each code. The library shows creation time, successful opens, remaining scans, password status and expiry. Pausing blocks new opens while the expiry clock continues. Resume to allow access again, or revoke permanently. Old anonymous codes remain readable without appearing in the library.

The browser encrypts content with AES-256-GCM using a random secret and, if supplied, a password processed with PBKDF2-SHA-256. Treat the whole URL as sensitive. It can appear in browser history or hosting logs. Share passwords separately. They cannot be recovered. MongoDB stores ciphertext, verification hashes, the creating account ID, the unencrypted label, access settings and aggregate opens. Expired records are cleared by a TTL index. Without expiry or a scan cap, content remains until revocation or deletion of the creating account.

Deploy the API and MongoDB indexes before the frontend. Use HTTPS and keep the configured site origin and viewer routes available. The older `/qr/text` and `/qr/links` formats remain readable. To add limits to old or offline codes, generate and distribute a new image.

The [editor](client/src/features/qr) and API share [QR validation, encryption and artwork rendering](server/src/shared). Run `npm run test:qr` for payloads, encryption and artwork decoding. Run `npm run test:api` with local MongoDB for access checks and concurrent opens.

### QR REST API

Open [`/api/qr?text=Hello%20world`](https://www.shefin.dev/api/qr?text=Hello%20world) or `/api/qr?=Hello%20world` for a public 512 px PNG without an API key. URL-encode the value. Use only public text because URLs may appear in browser history and hosting logs.

From **My account → Security → QR API keys**, create an expiring key for your server. Choose **Images only** for `POST /api/v1/qr/images` or **Manage codes** to also create, list, rename, pause and revoke online codes under `/api/v1/qr/codes`. Keys are shown once and can be revoked independently.

The API receives your content and optional password over HTTPS, then encrypts online content before storage. Direct images are returned without a library entry. The browser studio continues to generate and encrypt locally.

See the [request examples and limits](docs/qr-api.md), [web guide](https://www.shefin.dev/qr/api) and [OpenAPI specification](https://www.shefin.dev/api/v1/qr/openapi.json).

## Managing the portfolio

| Dashboard page | What you can do |
| --- | --- |
| `/admin` | Edit the profile, education and contact links or toggle maintenance |
| `/admin/blog` and `/admin/projects` | Search, filter, preview and edit entries or change publication status in bulk |
| `/admin/authentication` | Manage logins, invitations, team access and demo codes |
| `/admin/tools` | Open [Site settings](#site-settings) for the portfolio |
| `/admin/notifications` | Read the same updates shown in the header bell |

### Edit social links

Open **Edit portfolio → Social links** as an owner or admin. Paste your public LinkedIn profile address (for example, `www.linkedin.com/in/your-name`) or update your GitHub URL. Use **Add profile link** for up to six other public profiles. Each needs a label and an HTTPS URL. Open the preview links to check them, then select **Save profile**.

Clearing a GitHub or LinkedIn field hides that social link. The primary **Contact** link is independent. If it points to the same address, edit it separately. Saved links appear under **Get in touch**, in the public footer, in the SEO report and in the author’s structured data. LinkedIn controls when visitors need to sign in.

### Publish a post or project

1. Select **Blog → Add post** or **Projects → Add project**. To update an existing entry, select its title or **Edit**.
2. Enter a title, summary and unique slug within the section. Use lowercase letters, digits and single hyphens, such as `first-post`. The body supports plain text and line breaks. Keep published slugs stable to preserve links.
3. Choose a [cover](#covers) and select **Preview**. Leave publishing off for a private draft. Enable it to publish immediately or choose a future **Publish at** time. The displayed post date has no effect on publication.
4. Owners and admins save directly. A future publication time hides the entry until that time, including an already public version. Moving an entry to drafts or changing its status in bulk clears its schedule.

The homepage shows the first three published entries in each section. New entries go first. Each section holds up to 100 entries. The combined portfolio must fit the API’s 1 MB request limit.

### Recover a draft or resolve a conflict

The editor saves unfinished changes in the current tab’s session storage. After reloading, reopen the same entry or choose **Add post** or **Add project**, then select **Recover draft**. Save to the server before closing the tab.

- An unrelated change, such as a maintenance toggle, can arrive while you write. The editor keeps your text and uses the latest site revision on save.
- If the same section or its earlier submission changes, the editor blocks saving and deletion. Choose **Keep draft and load latest list** when available. Reopen the entry, recover your draft and compare it with the latest version before saving.
- If the entry was removed or browser storage is unavailable, copy your edits before leaving. **Cancel** discards the local draft after confirmation.

### Covers

**Automatic** matches the title, summary, tags, slug and body to built-in illustrations locally. Choose **Default** for a simple cover or select a specific design. **New variation** changes the colours or composition. **Reset variation** returns to the original. The selection is saved with the entry.

### Publish starter content

Use **Add sample entries** to add missing examples as drafts. To **publish** the missing samples directly, run `npm --prefix server run seed:portfolio`. Check the target database first. The seed script reads the shell environment and `server/.env`, while `npm run dev` reads the root `.env.local`.

The script creates a missing portfolio or appends missing slugs. It preserves existing entries, including drafts, and stops if an affected section has an earlier submission. Running it again leaves existing slugs untouched.

## Roles and permissions

| Role | Permissions |
| --- | --- |
| Owner | All Admin permissions, plus the ability to appoint, remove and manage Admins. Only verified Portfolio addresses in `ADMIN_EMAILS` can be Owners. The dashboard protects these accounts from changes by other accounts. |
| Admin | Edit the portfolio, publish posts and projects, manage site settings, applications and User accounts. Admins cannot change roles or manage other Admins or Owners. |
| User | Manage their profile, password, authenticator, devices and personal tool libraries. No dashboard access. |

To change a role, sign in as an Owner and select **Portfolio → Authentication → Manage → Edit details**. Choose **Admin** or **User** under **Portfolio role** and save. Resolve pending email changes first. A role change ends existing sessions and invalidates password reset links. Dashboard access requires a confirmed email and an active account. To change Owners, edit `ADMIN_EMAILS` on the API server and restart the API. Keep at least one verified Owner configured.

Existing Owner and Admin access is preserved. All retired roles and unknown values are treated as User automatically, including on existing sessions. Old access requests have no effect. Job titles in the Users directory and logins in other applications never grant dashboard access.

New edits save directly. Earlier submissions stay private until an Owner or Admin applies them. Use **Compare unpublished changes** in the affected section or open `/admin/reviews` to apply or discard them. Saving over an earlier submission requires confirmation.

## Site settings

Owners and admins can expand **Site settings** in the Portfolio sidebar. Bookmark a tool using `/admin/tools?tab=inbox`, replacing `inbox` with the tab listed below.

| Tool | Tab | What it shows |
| --- | --- | --- |
| System health | `health` | API uptime, database latency, mail configuration and the latest delivery attempt on the responding instance. Refreshes every 15 seconds. |
| Activity | `activity` | Latest 150 actions and service errors across the portfolio and owned applications. Includes request IDs. Records expire after 90 days. |
| Inbox | `inbox` | Latest 200 enquiries from **Get in touch**. Enquiries and their last 20 replies expire after 180 days. |
| Schedule | `schedule` | One maintenance window and upcoming approved publications, earliest first. Times display locally and are stored in UTC. |
| Analytics | `analytics` | Page views over 30 days. First views per tab approximate visits. Daily counters expire after 90 days. |
| SEO | `seo` | Metadata, the AI guide, link checks and optional [Google indexing reports](#search-monitoring). |
| Error pages | `screens` | Custom headings and messages for 404, 500 and maintenance pages. Blank fields use the defaults. |
| Backups | `backups` | Previous portfolio revisions for 30 days. Compare entries, download JSON or restore a version. |
| Recycle bin | `bin` | Removed and renamed URLs recoverable from retained snapshots. |
| Security | `security` | Authenticator setup, recovery codes during enrollment and individual session revocation. |

### Notifications and inbox replies

The bell and **Notifications** share the latest 50 updates. Active tabs refresh on inbox, activity and read-status changes, with a one-minute fallback. Each dashboard account has their own read status. Only owners and admins see enquiry alerts. An alert can open an older message beyond the latest 200 while it is retained. Opening the alert leaves the shared inbox status unchanged.

Choose **View → Reply by email** to reply to the original sender. A sandbox reply goes only to Mailtrap. Live acceptance marks a new enquiry as read. Check Mailtrap for final delivery before retrying an uncertain send. Archive messages to keep them until expiry. Deletion is permanent.

### Backups and recovery

Before committing a portfolio revision, the API saves the previous approved content and checks the stored copy against it. A mismatch stops the edit. You can inspect and download the current checkpoint. Only older versions can be restored. **Restore as draft** replaces the entry at that slug and clears its publication time. **Restore entire version** immediately replaces the profile, blog and projects while preserving current maintenance settings. Resolve open reviews in the affected sections first.

Snapshots share the application database. Keep independent MongoDB backups for disaster recovery, including accounts, settings and inbox data.

### Security

Under **Security**, enter your current password and add the setup key to an authenticator using time-based codes (SHA-1, six digits, 30 seconds). Verify within ten minutes. Save the six single-use recovery codes privately and sign in again with a fresh code. Revoke other browsers individually or use **Sign out** for the current session.

Keep `JWT_SECRET` stable across restarts and replicas. The API derives a key from it to encrypt authenticator secrets. Rotating it invalidates sessions and makes existing authenticator secrets unreadable. Plan for re-enrollment before rotating it.

### Live updates and maintenance

**My links** and **My codes** subscribe to changes for the signed-in creator. A save, pause, removal, click or scan refreshes the relevant open library and current result. The first count change signals immediately. Further changes in a burst are grouped over two seconds. A 90-second fallback and tab focus checks cover missed updates. Counts and expiry limits are enforced on the server even when a browser is offline. Test with two windows signed in to the same account and a third window signed out for opening links.

Owners and admins can turn on **Edit portfolio → Christmas decorations** at `/admin`. The overlay starts off. It adds hanging paper stars and a Santa hat on the logo across the homepage, blog and projects. A snowy village sits below the homepage buttons on larger screens. On phones, two clusters of stars frame the village above the introduction. Blog and project pages keep one cluster on the right. The layout, colours and fonts stay the same. Use **Snowfall** to control the snow separately. Visitors who prefer reduced motion see still snow.

Both switches save immediately and update open public pages without saving other profile edits. Switching decorations off removes the overlay and remembers the snowfall preference. Restoring a content backup leaves these settings unchanged.

Open **Edit portfolio → Maintenance mode** as an owner or admin. Confirm to pause the homepage, blog and project pages. Turning it off restores each open URL automatically. A manual toggle cancels any scheduled maintenance window. Existing submissions and unsaved form inputs stay separate. Sign-in, administration and legal pages stay available.

The portfolio API, sitemap and individual entry image routes return HTTP 503 with a retry interval during maintenance. Public pages render a temporary notice. Existing static screenshots and third-party caches can remain visible.

The homepage requests up to three public entries per section. Listings request their own section, and detail pages request one entry and a preview of the next. The full `GET /api/portfolio` response remains available. All views apply publication and maintenance rules before selecting entries. Hidden tabs pause live updates and check the current revision when you return.

The API sets a timer for the next publication or maintenance boundary on startup and after each portfolio commit. A five-second check covers missed deadlines and schedules written by other instances. Public reads also check the current time at maintenance and publication boundaries. Keep Express running for timely updates to open pages.

#### How a save reaches an open page

1. Next.js renders HTML, page metadata and structured data from the same request-scoped read. Visitors can read the page before JavaScript loads.
2. After hydration, a visible tab opens one long poll such as `GET /api/portfolio/updates?since=42&view=blog`. Detail pages also include `slug`. The API registers the listener before checking the revision so a save during page load is picked up.
3. After MongoDB accepts a write, Express filters out drafts and future entries. It builds each requested view once for the waiting tabs. Home and listing cards contain summaries, reading times and cover information. Only a detail view contains an article body. Maintenance and missing entries return a status and revision only.
4. The response includes the page and its revision. React applies that data in place and subscribes again. Normal updates preserve the open contact form and list filters. Private editors request only a revision and use a separate authenticated read to reconcile changes.

The 20-second timeout is an idle heartbeat. A save can complete the request immediately. Network distance, database writes, server cold starts and browser scheduling all affect how soon the change appears. The browser resumes from its last revision after a disconnect, so it can skip intermediate versions and show the latest state.

#### Verify a deployment

Deploy the API and frontend together. During a rolling deployment, update the API first. Older clients still receive revision-only responses. Keep the API near MongoDB, bypass CDN caching for `/api/*` and allow requests longer than 20 seconds through every proxy.

Open a published entry and the dashboard side by side in visible windows. In the visitor window, filter the Network panel by `portfolio/updates`. Save an edit to the published entry. The pending request should return JSON containing `revision` and `page`, the displayed text should change, and the next request should use that revision. A pending request while idle is expected. To measure latency, time the save to the visible text change. The full duration of a long poll includes time spent waiting for a save.

[Live API tests](server/tests/live.test.mjs) cover private data isolation, reconnects, scheduled maintenance and the public response format. Run them with `npm run test:api` against local MongoDB.

#### Dashboard and multi-instance updates

Dashboard tabs use one authenticated request to `/api/admin/updates` for dashboard data. It returns opaque change tokens scoped to the signed-in account and selected application. The browser refreshes affected queries and open views, while the portfolio editor keeps its revision checks. Only the analytics view subscribes to visit updates. Health probes still run every 15 seconds.

Sign-in and registration, account details and custom error screens have separate, scoped update endpoints. Live requests pause offline and in hidden tabs, then reconnect with the last cursor. Allow uncached long polling for at least 20 seconds on all `/updates` routes. On Atlas or a replica set, a change stream wakes the affected subscriptions across API instances. A shared check runs every five seconds as a backup, or once a second on standalone MongoDB and during outages. Tokens expire after 30 days. No message bodies, credentials or draft text are stored with them.

MongoDB replica sets and Atlas propagate portfolio changes between API instances via change streams. A shared revision check runs while browsers are connected, every second on standalone MongoDB or during stream outages and every five seconds as a backup on a healthy stream. No extra service is required.

## Switching applications

Open the application menu at the top of the admin sidebar. Choose **Create application** to start a separate workspace. Use the same menu to switch or rename the active application. The browser remembers your selection. Switching from Users or Product keeps you on that list and clears filters.

Portfolio retains the existing records and is the only workspace with the public site editor. Each additional application belongs to the admin who created it and has its own directory, products, Kanban board, chat, notifications and settings. Directory entries are managed records. Adding one does not create a login or grant access. Connecting a separate service to sync its users requires an integration with that service.

## Application authentication

Choose **Authentication** at `/admin/authentication` to copy the selected app’s registration and login links. These pages run on the portfolio domain. Additional apps use `/apps/<id>/sign-up`, `/apps/<id>/sign-in` and `/apps/<id>/account`. Portfolio keeps its existing `/auth` paths. Each app has separate verification codes, passwords, reset links and sessions. Configure Mailtrap and `APP_ORIGIN` on the API for email delivery.

Users can update their name, change their password and sign out. See [Roles and permissions](#roles-and-permissions) for dashboard access.

### Account management

| Action | Behaviour |
| --- | --- |
| Registration settings | Choose open sign-ups or invitation only. The API checks the setting both when requesting a code and when completing registration. |
| Create account | Sends a single-use password setup link valid for 24 hours. The account stays pending until setup. Resending replaces the old link. |
| Manage | View session counts, update a name, send a message or warning, or issue a 15-minute password reset link. |
| Change email | An Owner must change an Admin to User first. The old address works until the new recipient completes password setup, which ends existing sessions. |
| Suspend or sign out everywhere | Invalidates setup and reset links. Resend the invitation after restoring a pending account. |
| Create demo code | Issues a single-use code valid for 15 minutes at `/auth/demo`. Demo edits affect sample data only and disappear on reload. |

Owners and admins can issue demo codes and assist eligible accounts with verification, invitation resends, password resets and warnings. Staff verification requires independent identity checks. It permits account messages while mailbox ownership remains unconfirmed. Invitations still require password setup and dashboard access requires confirmed email.

Deleting a login leaves the Users directory unchanged. At startup the API fills missing email fields from existing account IDs and creates a unique index per application. Existing IDs stay unchanged. Older accounts may lack creation or login dates.

## Deployment

Keep the Vercel project root at the repository root. [vercel.json](vercel.json) builds the app in `client/`, collects the output from `client/.next` and copies static assets into the deployment workspace. Leave Render rooted at `server/`. No database migration is required for the folder move.

Follow the [Render API and Vercel frontend guide](server/README.md) or [host Next.js and Express together](docs/deployment.md). Deploy compatible frontend and API versions. Check the API’s `/health` endpoint and the public sitemap after deployment.

| Location | Variables |
| --- | --- |
| Next.js | `NEXT_PUBLIC_APP_URL`, `API_ORIGIN` for a separate backend, `GOOGLE_SITE_VERIFICATION` for Google HTML verification and optionally `BING_SITE_VERIFICATION` |
| Express | `APP_ORIGIN`, `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAILS`, Mailtrap settings |

Use the same public HTTPS origin for `NEXT_PUBLIC_APP_URL` and `APP_ORIGIN`. For separate hosting, set `API_ORIGIN` to the API’s HTTPS origin without a path or trailing slash at build time and runtime. Keep database, email and signing credentials on the API server.

For live email, remove `MAILTRAP_INBOX_ID`, set `MAIL_FROM` to an address on a verified domain and use a sending token authorized for that domain. Restart the API. See the [Mailtrap guide](docs/deployment.md#mailtrap) for delivery checks.

## Get the site into Google Search

The website generates canonical URLs, structured data, social previews, `robots.txt` and a sitemap. For a domain verified through Cloudflare, keep the verification record in place and [submit the sitemap](#3-submit-the-sitemap-and-inspect-pages).

### 1. Confirm the production address

Use `https://www.shefin.dev` as the primary origin. In **Vercel → Project → Settings → Domains**, check that `www.shefin.dev` serves the production deployment. Configure a permanent redirect from `shefin.dev` to `www.shefin.dev` that preserves paths and query strings. Avoid conflicting redirects in Cloudflare.

| Platform | Production variable | Value |
| --- | --- | --- |
| Vercel | `NEXT_PUBLIC_APP_URL` | `https://www.shefin.dev` |
| Render | `APP_ORIGIN` | `https://www.shefin.dev` |

Keep Vercel’s `API_ORIGIN` pointed at the Express backend. Redeploy after changing environment variables. Check that sign-in works on the www domain.

### 2. Confirm Cloudflare verification

Open [Google Search Console](https://search.google.com/search-console/welcome) and select the **shefin.dev** Domain property. If it shows verified ownership, it covers `www.shefin.dev` too. Keep the Cloudflare verification DNS record in place and go to step 3. A separate HTML tag is optional.

<details>
<summary>Alternative verification for a URL-prefix property</summary>

1. Open [Google Search Console](https://search.google.com/search-console/welcome) with the Google account that will manage the site.
2. Select **Add property → URL prefix**, enter the full homepage URL including `https://`, and select **Continue**. Use `https://www.shefin.dev/` for this site.
3. Choose **HTML tag**. Google will show a tag similar to the one below.

   ```html
   <meta name="google-site-verification" content="your-verification-value" />
   ```

4. In Vercel, add `GOOGLE_SITE_VERIFICATION` to **Production**. Paste only the value inside the `content` quotes. Use your own value from Google.
5. Redeploy the production frontend. Open the homepage, view its source and search for `google-site-verification`. Confirm the value matches, then click **Verify** in Search Console. Keep the variable in place after verification.

</details>

### 3. Submit the sitemap and inspect pages

| Check | Expected result |
| --- | --- |
| [Homepage](https://www.shefin.dev/) | Loads without signing in and displays the correct name, bio and published work |
| [robots.txt](https://www.shefin.dev/robots.txt) | Allows public pages and lists the sitemap on the primary domain |
| [sitemap.xml](https://www.shefin.dev/sitemap.xml) | Lists canonical URLs for the homepage, blog, projects and published entries, each with its preview image |
| [feed.xml](https://www.shefin.dev/feed.xml) | Returns an RSS feed of published blog posts in the order set by the editor |

1. In Search Console, open **Sitemaps**. For the Domain property, paste `https://www.shefin.dev/sitemap.xml`. Click **Submit** and check for **Success**.
2. Open **URL inspection** and paste the full homepage URL. Choose **Test live URL**. If the page is available to Google and is new or recently changed, select **Request indexing**.
3. Repeat for `/blog`, `/projects` and a few important published detail pages. The sitemap updates automatically as entries are published or unpublished.
4. Check **Page indexing** for exclusions and **Performance → Search results → Queries** for impressions and clicks. Google may take days or weeks to crawl changes. Repeated requests do not speed up crawling.

The sitemap includes `lastmod` only when the server has recorded a public change for that URL. Existing pages without a known modification time omit the field until a relevant edit. Draft edits and toggling maintenance leave these dates unchanged. The optional date in the editor is the publication date and appears in the feed when supplied.

Both XML routes read a compact public index from `/api/portfolio?view=discovery`. During maintenance or an API outage they return HTTP 503 with a retry interval. Deploy the Express API and Next.js frontend together. The frontend can read the previous public portfolio format during a rolling deployment.

### 4. Help readers find the right page

- Keep **Shefin Franklin** in the profile name. Use the bio to explain what you build and what you write about. Link the primary portfolio URL from your GitHub profile and relevant project repositories.
- Give each project or article a descriptive title, a unique summary and a stable slug. Describe the problem, the implementation and the result. For example, a post titled **How I persist a colour palette in Next.js** gives readers more context than **Theme update**.
- Monitor queries such as **Shefin Franklin**, **Shefin portfolio** and the topics you publish about. Google decides which pages to index and rank. A broad query like **Shefin** may have many competing results.

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| Verification failed | Match the URL prefix to the final domain. Check the production deployment and the exact tag value in the homepage source. |
| Sitemap returns 503 or the homepage says “Reconnecting” | Check the API’s `/health` endpoint, MongoDB connectivity and Vercel’s `API_ORIGIN`. The sitemap asks crawlers to retry after 60 seconds during an outage. |
| Google sees 401 or 403 | Check production deployment protection and firewall settings with **Test live URL**. Keep authentication enabled on private routes. |
| Google chose another canonical | Compare the canonical in the page source with the primary domain. Align `NEXT_PUBLIC_APP_URL`, redirects, shared links and sitemap URLs. |
| A post is missing | Check the published status and scheduled time, then inspect the exact detail URL. Drafts, admin pages and demo accounts are intentionally excluded from the sitemap. |

Google documentation — [Verify ownership](https://support.google.com/webmasters/answer/9008080) · [Submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Request a recrawl](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)

### Generative engine optimization (GEO)

The public HTML is the primary source for search and AI citations. Each post and project links to the author’s profile. The homepage, lists and detail pages use the same author and work identifiers in their structured data. Supply an accurate publication date when you know it. The API tracks page changes separately and omits unknown dates.

- Open **Site settings → SEO → AI guide** or [llms.txt](https://www.shefin.dev/llms.txt) to check the current bio, profile links, topics and published summaries. This optional guide is generated on request. Support varies across AI services.
- Append `/index.md` to a published post or project URL for a Markdown copy with the byline, summary, body and source links. Each copy points back to its HTML page through a canonical HTTP link. Share the HTML URL.
- Drafts and scheduled entries stay out of the guide until publication. Their Markdown URLs return 404. During maintenance or an API outage, the guide and Markdown routes return 503 with a retry interval. Deploy the API and frontend together.
- After deployment, test a few public URLs while signed out. If you use Cloudflare, review crawler and firewall events for blocked requests to those pages. Keep private routes protected. A crawlable page can still be omitted from search results and AI answers.

For a new project, start the summary with what it does and who uses it. In the body, describe one design decision, how you tested it and what you observed. Where possible link to a working demo or repository so readers can check the result.

### Search monitoring

**SEO** shows the same titles and descriptions as the published pages. It flags duplicate titles and descriptions, long titles and missing internal destinations. The site suggests concise search snippets without changing the full bio or article summary. Search engines may choose different text.

The homepage identifies the author and links to their public profiles. Lists and detail pages include breadcrumb data. Blog posts use `BlogPosting` and projects use `CreativeWork`. Test representative URLs with [Google’s Rich Results Test](https://search.google.com/test/rich-results) and [Schema.org’s validator](https://validator.schema.org/). Generated sharing images omit emoji so the image renderer does not depend on a remote emoji service. Page titles, image alt text and RSS keep the original characters.

**Check link** makes a single HEAD request to a published GitHub or LinkedIn link. Other hosts, redirects and sites blocking automated checks need manual verification.

For live Google indexing status, enable the Search Console API in Google Cloud and grant a service account access to your verified Search Console property. Set these variables only on the Express server, then restart it.

| Variable | Value |
| --- | --- |
| `GOOGLE_CLIENT_EMAIL` | Service account email |
| `GOOGLE_PRIVATE_KEY` | Private PKCS#8 PEM key from that service account, with actual newlines or escaped `\n` |
| `GOOGLE_SITE_PROPERTY` | `sc-domain:shefin.dev` for the verified domain, or the exact URL-prefix property including the trailing slash |

**Inspect URL** reads Google’s last known coverage state. Indexing requests still go through Search Console. No credentials are needed for the other reports.

## Diagnosing API failures

The dashboard checks the session before loading protected routes. An expired session sends you to sign-in. A failed session check returns HTTP 503 with a retry link that keeps your URL. If a save times out, keep your draft and check the saved version in a second tab before submitting again. The client never retries a write automatically.

Express sets `X-Request-Id` on each response. For unexpected server errors, match the reference in the dashboard or browser Network panel to the API log entry. The error handler records the route template, method, status and error category without logging request bodies, cookies or database messages.

- **400, 413 or 415** indicate invalid input, a JSON body over 1 MB or an unsupported request format.
- **403** on a write can indicate that the browser address differs from `APP_ORIGIN`. Check the protocol, hostname, port and account permissions.
- **409** means the write conflicted with current data. For a post or project, [recover the draft](#recover-a-draft-or-resolve-a-conflict) before retrying.
- **503** with `SERVICE_UNAVAILABLE` indicates a temporary service failure. Admins can check System health for `DATABASE_UNAVAILABLE`. Check `/health` and respect `Retry-After`. Confirm whether a write succeeded before submitting again. Maintenance responses instead include `maintenance: true` and a revision number.

If local development reports `Cannot find module './sitemap.ts'` after switching revisions, stop the dev server, move the generated `client/.next/dev` directory aside and restart `npm run dev`. Check [the sitemap](http://localhost:3000/sitemap.xml) again. The current handler is [client/src/app/sitemap.xml/route.ts](client/src/app/sitemap.xml/route.ts).

## Project structure

The root package manages the web dependencies, lockfile and development commands. Next.js configuration, source, assets and tests live together under [client/](client). The API has its own package and lockfile under [server/](server).

| Directory | What belongs here |
| --- | --- |
| [`client/src/app/`](client/src/app) | Next.js routes, layouts, metadata, request handlers and page-level data loading |
| [`client/src/features/`](client/src/features) | Feature components, local styles, hooks and API helpers |
| [`client/src/components/showcase/`](client/src/components/showcase) | Public page layout, branding, theme picker and legal page layout |
| [`client/src/lib/`](client/src/lib) and [`client/src/config/`](client/src/config) | Shared frontend helpers and site configuration |
| [`server/src/shared/`](server/src/shared) | Types, validation schemas, sample content and rules used by both apps |
| [`client/src/hooks/`](client/src/hooks) | Shared React hooks, including live updates and URL options |
| [`server/src/routes/`](server/src/routes) | Endpoints, rate limits and middleware order |
| [`server/src/controllers/`](server/src/controllers) | Express handlers, request validation and responses |
| [`server/src/middleware/`](server/src/middleware) | Application scope, browser request checks, audit, live signals and error handling |
| [`server/src/services/`](server/src/services) | Portfolio workflow, account operations, live subscriptions and integrations |
| [`server/src/models/`](server/src/models) | Typed MongoDB collections and persistence helpers |
| [`server/src/config/`](server/src/config) and [`lib/`](server/src/lib) | Environment settings, startup indexes and MongoDB client |
| [`server/src/schemas/`](server/src/schemas), [`types/`](server/src/types) and [`utils/`](server/src/utils) | API input schemas, Express request types and reusable utilities |
| [`client/tests/`](client/tests) and [`server/tests/`](server/tests) | Frontend and repository checks, and API tests respectively |

Use `@/` for frontend modules and `#shared/` for shared code, for example `import type { Portfolio } from '#shared/portfolio-schema'`. The root [package.json](package.json) maps `#shared/*` for Next.js and Node tests. The API builds independently from `server/` and uses relative imports with explicit `.ts` extensions. Keep shared modules free of Express, database access and server configuration.

## Where to make changes

| Task | Files |
| --- | --- |
| Change sign-in, sign-up or social confirmation | [`auth-form.tsx`](client/src/features/authentication/auth-form.tsx) and [`social-confirmation.tsx`](client/src/features/authentication/social-confirmation.tsx) |
| Edit personal profiles, security or device controls | [`authentication/account/`](client/src/features/authentication/account) |
| Change the admin account list and dialogs | [`authentication/admin/`](client/src/features/authentication/admin) |
| Edit the portfolio dashboard or review queue | [`portfolio-editor.tsx`](client/src/features/portfolio/admin/portfolio-editor.tsx) and [`review-queue.tsx`](client/src/features/portfolio/admin/review-queue.tsx) |
| Change server-rendered page composition | [`client/src/features/portfolio/portfolio-page.tsx`](client/src/features/portfolio/portfolio-page.tsx) and [`published-page.tsx`](client/src/features/portfolio/published-page.tsx) |
| Edit the homepage, contact form, lists or articles | [`home.tsx`](client/src/features/portfolio/home.tsx), [`contact.tsx`](client/src/features/portfolio/contact.tsx), [`browser.tsx`](client/src/features/portfolio/browser.tsx) and [`detail.tsx`](client/src/features/portfolio/detail.tsx) |
| Change public response fields and card summaries | [`server/src/shared/public-page.ts`](server/src/shared/public-page.ts) and [`entries.ts`](server/src/shared/entries.ts) |
| Trace a public update from Express to React | [`public-portfolio.ts`](server/src/controllers/public-portfolio.ts) and [`live-portfolio.tsx`](client/src/features/portfolio/live-portfolio.tsx) |
| Update live titles and JSON-LD | [`page-head.ts`](server/src/shared/page-head.ts) and [`structured-data.tsx`](client/src/features/portfolio/seo/structured-data.tsx) |
| Adjust published content loading and outage handling | [`client/src/features/portfolio/public-site.ts`](client/src/features/portfolio/public-site.ts) |
| Update search and sharing previews | [`client/src/features/portfolio/seo/metadata.tsx`](client/src/features/portfolio/seo/metadata.tsx), [`previews.ts`](client/src/features/portfolio/seo/previews.ts) and the wide and square screenshots in `client/public/portfolio-*.png` |
| Change entry editing or cover selection | [`client/src/features/portfolio/admin/entry-editor.tsx`](client/src/features/portfolio/admin/entry-editor.tsx) and [`cover-picker.tsx`](client/src/features/portfolio/admin/cover-picker.tsx) |
| Change role rules used by both the dashboard and API | [`server/src/shared/workflow.ts`](server/src/shared/workflow.ts) |
| Change working copies, section locks or size checks | [`server/src/services/portfolio-workflow.ts`](server/src/services/portfolio-workflow.ts) |
| Change dashboard and account updates | [`server/src/services/live.ts`](server/src/services/live.ts) and [`client/src/hooks/use-live-updates.ts`](client/src/hooks/use-live-updates.ts) |
| Update sitemap dates, search discovery or RSS | [`public-dates.ts`](server/src/services/public-dates.ts), [`discovery.ts`](client/src/features/portfolio/seo/discovery.ts), [`sitemap.xml`](client/src/app/sitemap.xml/route.ts) and [`feed.xml`](client/src/app/feed.xml/route.ts) |
| Change MongoDB portfolio revision checks | [`server/src/services/portfolio-store.ts`](server/src/services/portfolio-store.ts) |
| Change maintenance and publishing schedules | [`server/src/services/schedule.ts`](server/src/services/schedule.ts) |
| Change tools, alerts and inbox replies | `client/src/features/site-tools/` and [`reports.ts`](server/src/controllers/reports.ts), [`notifications.ts`](server/src/controllers/notifications.ts) and [`inbox.ts`](server/src/controllers/inbox.ts) |
| Change account search or account actions | [`server/src/controllers/account-directory.ts`](server/src/controllers/account-directory.ts) and [`accounts.ts`](server/src/controllers/accounts.ts) |

Keep browser imports from the API limited to shared types, schemas, defaults and pure rules. Database access and session handling belong on the server. When a layout changes, refresh both static screenshots and their dimensions in [`previews.ts`](client/src/features/portfolio/seo/previews.ts). Individual entry previews use the dynamic route under `client/src/app/share`.

## Maintenance and license

The dashboard is based on [Kiranism’s Next.js dashboard starter](https://github.com/Kiranism/next-shadcn-dashboard-starter). Its original cleanup script can remove code used by this portfolio. Avoid running it on this fork.

Released under the [MIT License](LICENSE).
