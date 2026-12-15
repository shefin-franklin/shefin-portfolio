# [Shefin Franklin’s portfolio](https://www.shefin.dev/)

A personal website for Shefin Franklin’s projects, writing, education and contact links. The Next.js frontend renders public pages and an admin dashboard. An Express API stores content and accounts in MongoDB.

[Google Search setup](#get-the-site-into-google-search) · [Local development](#local-development) · [Publishing](#managing-the-portfolio) · [Team permissions](#team-access-and-reviews) · [Deployment](#deployment)

## Get the site into Google Search

The website already generates canonical URLs, structured data, social previews, `robots.txt` and a sitemap. The remaining steps are to verify the production site in Google Search Console and submit its public URLs.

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
| [sitemap.xml](https://www.shefin.dev/sitemap.xml) | Returns XML with the homepage, blog, projects and published entries |

1. In Search Console, open **Sitemaps**. For the Domain property, paste `https://www.shefin.dev/sitemap.xml`. Click **Submit** and check for **Success**.
2. Open **URL inspection** and paste the full homepage URL. Choose **Test live URL**. If the page is available to Google and is new or recently changed, select **Request indexing**.
3. Repeat for `/blog`, `/projects` and a few important published detail pages. The sitemap updates automatically as entries are published or unpublished.
4. Check **Page indexing** for exclusions and **Performance → Search results → Queries** for impressions and clicks. Google may take days or weeks to crawl changes. Repeated requests do not speed up crawling.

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
| A post is missing | Check its published status and review queue, then inspect the exact detail URL. Drafts, admin pages and demo accounts are intentionally excluded from the sitemap. |

Google documentation — [Verify ownership](https://support.google.com/webmasters/answer/9008080) · [Submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Request a recrawl](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)

## Local development

Use Node.js 24, Bun, npm and Docker Compose. If you already have a MongoDB instance, set `MONGODB_URI` in `.env.local` and skip the Compose command.

```sh
git clone https://github.com/shefin-franklin/shefin-portfolio.git
cd shefin-portfolio
bun install --frozen-lockfile
npm --prefix server ci
cp env.example.txt .env.local
docker compose up -d --wait
bun run dev
```

Open [localhost:3000](http://localhost:3000). Next.js forwards `/api` requests to Express on port 4000. Local development can display sample entries while the API is offline. Saving and signing in require a working database.

Before registration, set `APP_ORIGIN=http://localhost:3000`, `ADMIN_EMAILS`, `MAIL_FROM`, `MAILTRAP_API_TOKEN` and a sandbox `MAILTRAP_INBOX_ID` in `.env.local`. Restart both services and use the code from the Mailtrap sandbox. Keep credentials out of Git.

Run `bun run typecheck`, `bun run lint` and `bun run build` to check the frontend. Run `bun run test:api` with MongoDB on `127.0.0.1:27017` for the isolated integration tests. The tests simulate email delivery.

### Diagnosing API failures

Express sets `X-Request-Id` on each response. For unexpected server errors, match the reference in the dashboard or browser Network panel to the API log entry. The error handler records the route template, method, status and error category without logging request bodies, cookies or database messages.

- **400, 413 or 415** indicate invalid input, a JSON body over 1 MB or an unsupported request format.
- **409** means the write conflicted with current data. Keep a copy of unsaved edits before refreshing.
- **503** with `DATABASE_UNAVAILABLE` means a temporary storage failure. Check `/health` and respect `Retry-After`. Confirm whether a write succeeded before submitting again. Maintenance responses instead include `maintenance: true` and a revision number.

### Where to make changes

| Task | Files |
| --- | --- |
| Change public layouts or page composition | `src/app/portfolio.tsx` and `src/app/page.tsx` |
| Adjust published content loading and outage handling | `src/features/portfolio/public-site.ts` |
| Update search and sharing previews | `src/features/portfolio/metadata.tsx`, `previews.ts` and the wide and square screenshots in `public/portfolio-*.png` |
| Change entry editing or cover selection | `src/features/portfolio/admin/entry-editor.tsx` and `cover-picker.tsx` |
| Change role rules used by both the dashboard and API | `server/src/workflow.ts` |
| Change working copies, section locks or size checks | `server/src/services/portfolio-workflow.ts` |
| Change MongoDB revision checks or live updates | `server/src/services/portfolio-store.ts` |
| Change account search or account actions | `server/src/controllers/account-directory.ts` and `accounts.ts` |

Keep browser imports from the API limited to shared types, schemas, defaults and pure rules. Database access and session handling belong on the server. When a layout changes, refresh both static screenshots and their dimensions in `previews.ts`. Individual entry previews use the dynamic route under `src/app/share`.

## Deployment

Follow the [Render API and Vercel frontend guide](server/README.md) or [host Next.js and Express together](docs/deployment.md). Deploy compatible frontend and API versions. Check the API’s `/health` endpoint and the public sitemap after deployment.

| Location | Variables |
| --- | --- |
| Next.js | `NEXT_PUBLIC_APP_URL`, `API_ORIGIN` for a separate backend, `GOOGLE_SITE_VERIFICATION` for Google HTML verification and optionally `BING_SITE_VERIFICATION` |
| Express | `APP_ORIGIN`, `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAILS`, Mailtrap settings |

## Managing the portfolio

The public pages at `/`, `/projects` and `/blog` load published content from the Express API. Start both services with `bun run dev` and keep MongoDB running. Deploy the API and frontend together when updating from the dashboard starter.

1. Set `ADMIN_EMAILS` to your own email address on the API server. Use the root `.env.local` for local development or Render environment variables for production. Restart the API after changes. Separate multiple addresses with commas. All listed accounts can edit the same site. Keep at least one owner configured to manage team access.
2. Sign in at `/auth/sign-in`. New accounts must first complete email verification at `/auth/sign-up` with Mailtrap configured. Signing up alone grants no admin rights.
3. Open **Dashboard** at `/admin` for open reviews, new enquiries, publishing totals, traffic and upcoming events. Use **Edit portfolio** at `/admin/portfolio` to update your profile, education and links. Open `/admin/projects` or `/admin/blog` to search entries by title, filter by publication status or update selected entries together.
4. Select a title or **Edit** to open the editor. Each entry needs a title, a unique slug within its section and a summary. Use lowercase letters, digits and single hyphens, for example `first-post`. Content is plain text with line breaks. Choose **Automatic** for a suggestion based on title, tags, summary, slug and body. Select an illustration or use **New variation** to change the colours or composition. The chosen variation is saved with the entry. Preview the result, then save directly as an admin or submit for review as an editor. Keep the publish switch off for private drafts.
5. The overview refreshes every ten seconds while open. It shows up to four drafts and four upcoming events. Select a draft to resume editing. **New enquiries** opens the New filter for the latest 200 messages. Page views cover seven UTC calendar days.
6. The first three published entries in each section appear on the homepage. New entries go first. The editor allows 100 entries per section and the combined request must fit the API’s 1 MB limit.

### Site settings

Owners and admins can open **Portfolio → Site settings** at `/admin/tools`. Other team members keep their existing editorial permissions. The header bell and **Notifications** page share the latest 50 updates. Foreground tabs check every four seconds. Each team member has their own read status. Only owners and admins see enquiry alerts. Opening an alert leaves the shared inbox status unchanged.

Expand **Site settings** in the dashboard sidebar to choose a section. On mobile, open the sidebar first. Bookmark individual views such as `/admin/tools?tab=inbox`. Open **Reviews** from the main sidebar. Search or filter the tables and expand a row to view a message, compare changes or make a decision.

- **Security** lists your signed-in browsers. Revoke one session or sign out on the current device. To enable two-factor authentication, enter your current password and add the setup key to an authenticator as a time-based account (SHA-1, six digits, 30 seconds). Verify within ten minutes. Save the six single-use recovery codes somewhere private, then sign in again with a fresh code. The API uses a key derived from `JWT_SECRET` to encrypt authenticator secrets. Use a stable random value of at least 32 bytes across replicas. Before rotating it, plan for re-enrollment. Changing the secret invalidates sessions and prevents decryption of existing keys.
- **Activity** shows the latest 150 actions and service errors for the portfolio and applications you own with timestamps, status codes and request IDs. Records expire after 90 days. **System health** polls every 15 seconds for API uptime, database latency, mail configuration and the result of the latest delivery attempt on the responding instance. For independent monitoring during outages, use the API’s `/health` endpoint.
- **Backups** saves a copy of the previous portfolio before each committed revision. Compare entries, download JSON or restore a whole version. A whole restore replaces profile and content immediately, preserving the current maintenance settings. **Recycle bin** recovers missing URLs, including renamed entries. Restoring one entry replaces the matching slug with a private draft and clears its publication time. Resolve reviews in the affected section first. Snapshots expire after 30 days in the same MongoDB database. Enable separate database backups for disaster recovery, including accounts, settings and inbox messages.
- **Schedule** lets you set one maintenance window and see approved entries awaiting publication. The manual maintenance switch cancels a scheduled window. Keep the API running. It checks schedules on startup and every five seconds. Times are entered in local time and stored in UTC.
- **Blog** and **Projects** save unfinished changes to session storage in the current tab. After reloading, reopen the same entry or choose **Add post** or **Add project** to recover a new draft. Save to the server before closing the tab. Turn on publishing and set **Publish at** to schedule an entry. A future time hides even an existing public version. Approval is still required for editors. Late approvals publish immediately. The post date is for display only.
- **Inbox** receives messages from **Get in touch** on the homepage. Review, mark, archive or permanently delete enquiries. Choose **View → Reply by email** to send directly to the original sender. Configure `MAILTRAP_API_TOKEN`, a verified `MAIL_FROM` and `APP_ORIGIN` on the API. Setting `MAILTRAP_INBOX_ID` directs replies to the sandbox only. Live acceptance marks new enquiries read. Check Mailtrap for final delivery or before retrying an unconfirmed send. The last 20 replies expire with the enquiry after 180 days. **Analytics** shows page totals over 30 days. First views per tab approximate visits without identifying individuals. Daily counters expire after 90 days.
- **Error pages** changes the headings and messages for 404, 500 and maintenance screens. Empty fields and unavailable settings use the built-in text.

### Search monitoring

**SEO** lists public page metadata and flags long titles, descriptions, duplicate titles and missing internal destinations. **Check link** makes a single HEAD request to a published GitHub or LinkedIn link. Other hosts, redirects and sites blocking automated checks need manual verification.

For live Google indexing status, enable the Search Console API in Google Cloud and grant a service account access to your verified Search Console property. Set these variables only on the Express server, then restart it.

| Variable | Value |
| --- | --- |
| `GOOGLE_CLIENT_EMAIL` | Service account email |
| `GOOGLE_PRIVATE_KEY` | Private PKCS#8 PEM key from that service account, with actual newlines or escaped `\n` |
| `GOOGLE_SITE_PROPERTY` | `sc-domain:shefin.dev` for the verified domain, or the exact URL-prefix property including the trailing slash |

**Inspect URL** reads Google’s last known coverage state. Indexing requests still go through Search Console. No credentials are needed for the other reports.

### Live updates and maintenance

Open **Admin → Edit portfolio → Maintenance mode** as an owner or admin. Confirm to pause the homepage, blog and project pages. Turning it off restores each open URL automatically. The switch writes only availability, so existing submissions and unsaved form inputs remain separate. Sign-in, administration and legal pages stay available.

The portfolio API, sitemap and individual entry image routes return HTTP 503 with a retry interval during maintenance. Public pages render a temporary notice. Existing static screenshots and third-party caches can remain visible.

Deploy the Express API and frontend together. Each open tab holds a request to `/api/portfolio/updates` for up to 20 seconds. Allow these requests through the proxy without caching. A save wakes waiting requests immediately and the page reloads its published data. Unapproved changes stay private. Network latency and background tab suspension can delay rendering.

MongoDB replica sets and Atlas propagate changes between API instances via change streams. A shared revision check runs while browsers are connected, every second on standalone MongoDB or during stream outages and every five seconds as a backup on a healthy stream. No extra service is required.

### Publish starter content

Run `npm --prefix server run seed:portfolio` to publish the ten posts and ten project case studies in the database selected by the server’s `MONGODB_URI`. The command creates a missing portfolio or appends missing slugs. It preserves existing entries, including drafts, and stops if a section it would update has a pending review. Running it again leaves existing slugs untouched.

### Covers

Choose a built-in illustration or leave **Automatic** selected to match the entry’s text locally. **New variation** adjusts the artwork. Older entries with retired cover references use a built-in illustration.

## Switching applications

Open the application menu at the top of the admin sidebar. Choose **Create application** to start a separate workspace. Use the same menu to switch or rename the active application. The browser remembers your selection. Expand **Workspace** to open Directory, Products or Kanban. Switching from Directory or Products keeps you on that list and clears filters.

Portfolio retains the existing records and is the only workspace with the public site editor. Each additional application belongs to the admin who created it and has its own directory, products, Kanban board, notifications and settings. The previous chat demo remains available at `/admin/chat` for saved conversations. It uses simulated replies. Directory entries are managed records. Adding one does not create a login or grant access. Connecting a separate service to sync its users requires an integration with that service.

## Application authentication

Choose **Authentication** at `/admin/authentication` to copy the selected app’s registration and login links. These pages run on the portfolio domain. Additional apps use `/apps/<id>/sign-up`, `/apps/<id>/sign-in` and `/apps/<id>/account`. Portfolio keeps its existing `/auth` paths. Each app has separate verification codes, passwords, reset links and sessions. Configure Mailtrap and APP_ORIGIN on the API for email delivery.

Members can update their name, change their password and sign out. Verified Portfolio accounts in `ADMIN_EMAILS` are protected owners. Owners and admins manage logins and portfolio roles under **Authentication**. A job title in the directory or a login in another application never grants team access.

### Team access and reviews

1. In **Authentication**, owners and admins can assign roles immediately. Role changes end the affected user's sessions. Choose **Member** to remove dashboard access. Owner accounts remain protected.
2. **Admin** and **Owner** save, publish, unpublish and delete directly. They edit the approved version. If the same section has a pending submission, saving requires confirmation to discard it. Other sections stay in review.
3. **Blog editor** and **Projects editor** can submit changes to their own sections. **Editor** can submit to both. The submitter can revise or withdraw an open request. A revision restarts approval. Saving a section that exactly matches the approved version withdraws the open submission and releases the section lock.
4. In **Reviews**, a **Team lead** reviews the changes before a separate **Manager** applies them. Both can return feedback. An admin or owner can apply or withdraw a submission directly.

### Account management

- **Registration settings** lets each app accept open sign-ups or require invitations. The API checks the setting both before sending a code and when completing sign-up.
- **Create account** sends a single-use password setup link valid for 24 hours. New accounts appear under Pending until setup completes. Resending replaces the previous link. Passwords are never emailed.
- **Manage** shows session counts and available dates. Change a member’s name, request a verified address change, send a plain-text email or issue a 15-minute password reset. For an active login, the old address works until the new recipient sets a password. Completing setup ends existing sessions.
- Suspension and signing out everywhere invalidate setup links and password resets. After restoring a pending account, resend its setup link. Deleting a login leaves the Users directory unchanged.
- Set MAIL_FROM, MAILTRAP_API_TOKEN and APP_ORIGIN on the API. MAILTRAP_INBOX_ID routes messages to a sandbox. A successful submission means the provider accepted the message. Check Mailtrap for final delivery.
- Deploy the API with the dashboard. On startup it fills missing email fields from existing account IDs and creates a unique index per application. Existing IDs stay unchanged. Historical creation and login dates may be unavailable.
- In Authentication, owners and admins manage accounts. Managers can verify ordinary portfolio accounts, send password resets or warnings, and issue demo codes. Staff approval requires independent identity checks. It permits account messages but never proves mailbox ownership. Invitations require password setup and team permissions require a confirmed mailbox. Password reset links expire after 15 minutes. Configure Mailtrap as described above.
- **Create demo code** issues a single-use code valid for 15 minutes at `/auth/demo`. Demo edits affect only local sample data and disappear on reload. Demo visitors have no live dashboard session.

## Maintenance and license

The dashboard is based on [Kiranism’s Next.js dashboard starter](https://github.com/Kiranism/next-shadcn-dashboard-starter). Its original cleanup script can remove code used by this portfolio. Avoid running it on this fork.

Released under the [MIT License](LICENSE).
