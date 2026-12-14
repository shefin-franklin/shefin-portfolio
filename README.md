<h1 align="center">Shefin Dashboard</h1>

<div align="center">Free, open source admin dashboard starter built with Next.js 16, shadcn/ui, Tailwind CSS, and TypeScript</div>

<div align="center">
  <a href="https://next-shadcn-dashboard-starter-tan.vercel.app"><strong>View Demo</strong></a>
</div>

<br />

<div align="center">
  <img src="/public/shadcn-dashboard.png" alt="Shefin Dashboard Cover" style="max-width: 100%; border-radius: 8px;" />
</div>

<br />

<p align="center">
  <a href="https://github.com/shefin-franklin/next-shadcn-dashboard-starter/stargazers"><img src="https://img.shields.io/github/stars/shefin-franklin/next-shadcn-dashboard-starter?style=social" alt="GitHub stars" /></a>
  <a href="https://github.com/shefin-franklin/next-shadcn-dashboard-starter/network/members"><img src="https://img.shields.io/github/forks/shefin-franklin/next-shadcn-dashboard-starter?style=social" alt="Forks" /></a>
  <a href="https://github.com/shefin-franklin/next-shadcn-dashboard-starter/blob/main/LICENSE"><img src="https://img.shields.io/github/license/shefin-franklin/next-shadcn-dashboard-starter" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-black" alt="Next.js" />
</p>

## Switching applications

Open the application menu at the top of the admin sidebar. Choose **Create application** to start a separate workspace. Use the same menu to switch or rename the active application. The browser remembers your selection. Switching from Users or Product keeps you on that list and clears filters.

Portfolio retains the existing records and is the only workspace with the public site editor. Each additional application belongs to the admin who created it and has its own directory, products, Kanban board, chat, notifications and settings. Directory entries are managed records. Adding one does not create a login or grant access. Connecting a separate service to sync its users requires an integration with that service.

## Application authentication

Choose **Authentication** at `/admin/authentication` to copy the selected app’s registration and login links. These pages run on the portfolio domain. Additional apps use `/apps/<id>/sign-up`, `/apps/<id>/sign-in` and `/apps/<id>/account`. Portfolio keeps its existing `/auth` paths. Each app has separate verification codes, passwords, reset links and sessions. Configure Mailtrap and APP_ORIGIN on the API for email delivery.

Members can update their name, change their password and sign out. Verified Portfolio accounts in `ADMIN_EMAILS` are protected owners. Owners and admins manage logins and portfolio roles under **Authentication**. A job title in the Users directory or a login in another application never grants team access.

### Team access and reviews

1. In **Authentication**, owners and admins can assign roles immediately. Role changes end the affected user's sessions. Choose **Member** to remove dashboard access. Owner accounts remain protected.
2. **Admin** and **Owner** save, publish, unpublish and delete directly. They edit the approved version. If the same section has a pending submission, saving requires confirmation to discard it. Other sections stay in review.
3. **Blog editor** and **Projects editor** can submit changes to their own sections. **Editor** can submit to both. The submitter can revise or withdraw an open request. A revision restarts approval.
4. In **Reviews**, a **Team lead** reviews the changes before a separate **Manager** applies them. Both can return feedback. An admin or owner can apply or withdraw a submission directly.

### Account management

- **Registration settings** lets each app accept open sign-ups or require invitations. The API checks the setting both before sending a code and when completing sign-up.
- **Create account** sends a single-use password setup link valid for 24 hours. New accounts appear under Pending until setup completes. Resending replaces the previous link. Passwords are never emailed.
- **Manage** shows session counts and available dates. Change a member’s name, request a verified address change, send a plain-text email or issue a 15-minute password reset. For an active login, the old address works until the new recipient sets a password. Completing setup ends existing sessions.
- Suspension and signing out everywhere invalidate setup links and password resets. After restoring a pending account, resend its setup link. Deleting a login leaves the Users directory unchanged.
- Set MAIL_FROM, MAILTRAP_API_TOKEN and APP_ORIGIN on the API. MAILTRAP_INBOX_ID routes messages to a sandbox. A successful submission means the provider accepted the message. Check Mailtrap for final delivery.
- Deploy the API with the dashboard. On startup it fills missing email fields from existing account IDs and creates a unique index per application. Existing IDs stay unchanged. Historical creation and login dates may be unavailable.

## Managing the portfolio

The public pages at `/`, `/projects` and `/blog` load published content from the Express API. Start both services with `bun run dev` and keep MongoDB running. Deploy the API and frontend together when updating from the dashboard starter.

1. Set `ADMIN_EMAILS` to your own email address on the API server. Use the root `.env.local` for local development or Render environment variables for production. Restart the API after changes. Separate multiple addresses with commas. All listed accounts can edit the same site. Keep at least one owner configured to manage team access.
2. Sign in at `/auth/sign-in`. New accounts must first complete email verification at `/auth/sign-up` with Mailtrap configured. Signing up alone grants no admin rights.
3. Edit your profile, education and links at `/admin`. Open `/admin/projects` or `/admin/blog` to search entries by title, filter by publication status or update selected entries together.
4. Select a title or **Edit** to open the editor. Each entry needs a title, a unique slug within its section and a summary. Use lowercase letters, digits and single hyphens, for example `first-post`. Content is plain text with line breaks. Choose **Automatic** for a suggestion based on title, tags, summary, slug and body. Select an illustration or use **New variation** to change the colours or composition. The chosen variation is saved with the entry. Preview the result, then save directly as an admin or submit for review as an editor. Keep the publish switch off for private drafts.
5. New portfolios start with three projects and two posts. For an existing portfolio, choose **Add sample entries** in Projects or Blog to save missing examples as drafts. Review them before publishing.
6. The first three published entries in each section appear on the homepage. New entries go first. The editor allows 100 entries per section and the combined request must fit the API’s 1 MB limit.


## Overview

A free, open source (MIT) admin dashboard starter built with Next.js 16, shadcn/ui on Base UI primitives, TypeScript, and Tailwind CSS v4.

Every feature is a working, production-ready implementation, not static demo UI. Tables search, filter, sort, and paginate for real. Forms validate and mutate with cache invalidation.

Clone it, strip what you don't need with the built-in cleanup script, and start building on patterns you'd write yourself. It works well as a base for SaaS apps, internal tools, and admin panels.

### Why This Template

Most dashboard templates are static demo boilerplates: screens that look finished but need rebuilding the moment you wire in real data. This starter takes the opposite approach:

- **Everything actually works.** Data tables run end-to-end: server prefetch, client-side React Query cache, and URL-synced search, filtering, sorting, and pagination via nuqs. Forms are built from reusable, composable fields with Zod validation, including advanced patterns like multi-step and dialog/sheet forms, with real create/update mutations and cache invalidation on success.
- **Industry-standard implementations.** The data layer follows the official TanStack Query SSR pattern (server prefetch + `HydrationBoundary` + `useSuspenseQuery`), typed end to end, organized in a feature-based structure with a clean API layer per feature. These are patterns you copy into production code as-is, not mockups you rebuild from scratch.
- **Minimal by design.** Deliberately lean, with no bloated boilerplate, so you spend your time tweaking it to your use case, not deleting someone else's code. The built-in [cleanup script](#cleanup-script-start-minimal-in-60-seconds) strips any feature you don't need in under a minute.

### Tech Stack

- Framework - [Next.js 16](https://nextjs.org/16)
- Language - [TypeScript](https://www.typescriptlang.org)
- Error tracking - [Sentry](https://sentry.io/for/nextjs/?utm_source=github&utm_medium=paid-community&utm_campaign=general-fy26q2-nextjs&utm_content=github-banner-project-tryfree)
- Styling - [Tailwind CSS v4](https://tailwindcss.com)
- Components - [shadcn/ui](https://ui.shadcn.com) on [Base UI](https://base-ui.com) primitives
- Charts - [Recharts](https://recharts.org) • [Evil Charts](https://evilcharts.com/)
- Schema validation - [Zod](https://zod.dev)
- Data fetching - [TanStack React Query](https://tanstack.com/query)
- State management - [Zustand](https://zustand-demo.pmnd.rs)
- Search param state - [Nuqs](https://nuqs.47ng.com/)
- Tables - [TanStack Data Tables](https://ui.shadcn.com/docs/components/data-table) • [Dice Table](https://diceui.com/docs/components/data-table)
- Forms - [TanStack Form](https://tanstack.com/form) + [Zod](https://zod.dev)
- Command+K interface - [kbar](https://kbar.vercel.app/)
- Linter / Formatter - [OxLint](https://oxc.rs/docs/guide/usage/linter) • [Oxfmt](https://oxc.rs/docs/guide/usage/formatter)
- Pre-commit hooks - [Husky](https://typicode.github.io/husky/)
- Themes - [tweakcn](https://tweakcn.com/)

_Looking for a TanStack Start version? Here's the [repo](https://git.new/tanstack-start-dashboard)._

## Features

- Pre-built dashboard layout with sidebar, header, and content area
- Analytics overview page with cards and charts
- Data tables with React Query prefetch, client-side cache, search, filter, and pagination
- Infobar component for tips, status messages, or contextual notes on any page
- shadcn/ui components on Base UI primitives, styled with Tailwind CSS
- Six-plus themes with a theme switcher
- Feature-based folder structure
- A starting point for SaaS dashboards, internal tools, and client admin panels

## Use Cases

A few things you can build with it:

- SaaS admin dashboards
- Internal tools and operations panels
- Analytics dashboards
- Client project admin panels
- A boilerplate for new Next.js shadcn projects

## Pages

| Page                                                                                                                                                                  | Notes                                                                                                                                                                                |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Dashboard Overview](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard)                                                                                                 | Cards and Recharts graphs. Parallel routes give each section its own loading and error state.                                                                                       |
| [Product List (Table)](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/product)                                                                                       | TanStack Table plus React Query (server prefetch, client cache) with nuqs URL state for search, filter, and pagination. `shallow: true` keeps interactions on the client.           |
| [Create Product Form](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/product/new)                                                                                    | TanStack Form and Zod with `useMutation` for create and update. Cache is invalidated on success.                                                                                    |
| [Users (Table)](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/users)                                                                                                | Same setup as Products: React Query with nuqs, server prefetch, and client-side pagination and filtering.                                                                           |
| [React Query Demo](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/react-query)                                                                                       | A Pokemon API example showing the server prefetch, `HydrationBoundary`, and `useSuspenseQuery` pattern with client-side cache. |
| [Kanban Board](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/kanban)                                                                                                | Drag-and-drop task board built with dnd-kit and Zustand. Column sorting, priority badges, assignees, and due dates. |
| [Chat](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/chat)                                                                                                          | Messaging UI with a conversation list, message bubbles, quick replies, attachments, and an auto-reply demo. Multi-panel layout that works on mobile. |
| [AI Chat](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/ai-chat)                                                                                                    | Scripted AI chat that streams a predefined conversation through the real `useChat` lifecycle — no model, API route, or key. Built with the shadcn chat components (MessageScroller, Bubble, Marker). |
| [Notifications](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/notifications)                                                                                        | Notification center with a header badge, popover preview, and a full page with All / Unread / Read tabs. Includes mark-as-read and mark-all-as-read. |
| [Settings](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/settings)                                                                                                  | Settings with Profile, Account, Appearance and Notifications pages. Built on the form system with async username check, live theme and mode cards, and a danger zone with typed confirmation. |
| [Error & Empty States](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/elements/states)                                                                               | 404 (inside the dashboard and site-wide), error page with retry and error ID, 403, maintenance, and empty states, all built on shadcn’s Empty component. |
| [Not Found](https://next-shadcn-dashboard-starter-tan.vercel.app/dashboard/notfound)                                                                                                 | A root-level not-found page.                                                                                                                                                        |
| [Global Error](https://sentry.io/for/nextjs/?utm_source=github&utm_medium=paid-community&utm_campaign=general-fy26q2-nextjs&utm_content=github-banner-project-tryfree) | A shared error page wired to Sentry for logging, reports, and session replay. |

## Folder Structure

```plaintext
src/
├── app/                           # Next.js App Router directory
│   ├── dashboard/                 # Dashboard route group
│   │   ├── overview/              # Analytics with parallel routes
│   │   ├── product/               # Product CRUD pages (React Query)
│   │   ├── users/                 # Users table (React Query + nuqs)
│   │   ├── react-query/           # React Query demo page
│   │   ├── kanban/                # Task board page
│   │   ├── chat/                  # Messaging page
│   │   ├── ai-chat/               # AI chat streaming demo
│   │   ├── notifications/         # Notifications page
│   │   ├── settings/              # Settings pages
│   └── api/                       # API routes
│
├── components/                    # Shared components
│   ├── ui/                        # UI primitives (buttons, inputs, dialogs, etc.)
│   ├── layout/                    # Layout components (header, sidebar, etc.)
│   ├── themes/                    # Theme system (selector, mode toggle, config)
│   └── kbar/                      # Command+K interface
│
├── features/                      # Feature-based modules
│   ├── overview/                  # Dashboard analytics (charts, cards)
│   ├── products/                  # Product listing, form, tables (React Query)
│   ├── users/                     # User management table (React Query)
│   ├── react-query-demo/          # React Query demo (Pokemon API)
│   ├── kanban/                    # Drag-drop task board
│   ├── chat/                      # Messaging (conversations, bubbles, composer)
│   ├── ai-chat/                   # Scripted useChat streaming demo (shadcn chat UI)
│   ├── notifications/             # Notification center & store
│   ├── settings/                  # Settings forms (demo data)
│
├── lib/                           # Core utilities (query-client, searchparams, etc.)
├── hooks/                         # Custom hooks
├── config/                        # Navigation, infobar, data table config
├── constants/                     # Mock data
├── styles/                        # Global CSS & theme files
│   └── themes/                    # Individual theme CSS files
└── types/                         # TypeScript types
```

## Getting Started

> [!NOTE]
> This starter uses Next.js 16 (App Router) with React 19 and shadcn/ui. To run it locally:

Clone the repo:

```
git clone https://github.com/shefin-franklin/next-shadcn-dashboard-starter.git
```

- Use Node 22, Bun and Docker Compose.
- `bun install --frozen-lockfile`
- `npm --prefix server ci` for the separate TypeScript API on Node 24
- `docker compose up -d --wait` starts local MongoDB. Skip this if you configure your own MONGODB_URI in .env.local.
- `bun run dev`

##### Environment variables

See `env.example.txt` for the variables you need. They cover authentication and error tracking.

Before creating accounts, [configure Mailtrap](docs/deployment.md) in `.env.local` with `APP_ORIGIN=http://localhost:3000`, `MAIL_FROM`, `MAILTRAP_API_TOKEN` and a sandbox `MAILTRAP_INBOX_ID` for testing. Restart the API. Open http://localhost:3000 and use the six-digit code from the sandbox inbox to finish registration. Express listens on loopback port 4000. Next.js forwards /api requests to it. Run `bun run test:api` with the local Compose database for an isolated integration test including a mocked Mailtrap API. Also run `bun run typecheck`, `bun run lint` and `bun run build`.

[Preview the password reset email](docs/password-reset-preview.png), [preview the verification email](docs/verification-preview.png) and [configure Mailtrap](docs/deployment.md).

Each login owns its own product catalog, user directory, Kanban board, notification state, chat history and settings. Directory entries are contacts and have no sign-in rights. The overview metrics, AI responses and chat correspondents are examples. The original template cleanup script predates these integrations and can remove required code. Avoid using it on this fork.

> [!WARNING]
> After cloning or forking, be careful when pulling the latest changes. Updates can cause merge conflicts.

---

## Cleanup Script: Start Minimal in 60 Seconds

Most starters make you hand-delete demo pages and rip out dependencies. This one ships with a cleanup script that removes the optional features you don't need (folders, files, dependencies, docs, and env entries), leaving a minimal base to build on. Run `--list` to see what's removable:

```bash
bun run cleanup --interactive    # interactive mode
bun run cleanup --list           # see available features
bun run cleanup --dry-run chat   # preview before removing
bun run cleanup kanban chat      # remove specific features
```

Run `bun run cleanup --help` for all options (with npm, pass flags after `--`: `npm run cleanup -- --list`). The replacement files it writes live in `scripts/cleanup-templates/` as real, typechecked code. When you're done, delete `scripts/cleanup.js`, `scripts/cleanup-templates/`, and the `cleanup` entry in `package.json`.

## FAQ

**Is it production ready?**
Yes. Every feature is a complete, working implementation: authentication, CRUD flows, table search/filter/sort/pagination, and form validation with mutations all function end-to-end. It's a starting point for real applications, not a visual mockup.

**How is this different from other dashboard templates?**
Most dashboard templates are static demo boilerplates: screens that look finished but need rebuilding once you wire in real data. Here the tables, forms, auth, organizations, and billing all work end-to-end, the implementations follow official TanStack and Next.js patterns, and a cleanup script keeps the base minimal so you tweak it to your use case instead of deleting code.

**Is it free for commercial use?**
Yes. MIT-licensed and free for both personal and commercial projects: no paid tier, no license keys.

**How do I remove demo pages or features I don't need?**
Run `bun run cleanup --interactive` and pick what to strip, or `bun run cleanup --list` to see what can be removed.

**Does it support Next.js 16, React 19, and Tailwind CSS v4?**
Yes. The template is built on Next.js 16 (App Router), React 19, and Tailwind CSS v4, with shadcn/ui on Base UI primitives, and is actively maintained to track new releases.

**Can I use npm instead of Bun?**
Yes. Bun is preferred, but npm works too, and the repo even ships both Node.js and Bun Dockerfiles for deployment.

**Does it work with AI coding assistants?**
Yes. The repo ships AGENTS.md and CLAUDE.md with the project's conventions, plus a bundled Claude Code skill (`.claude/skills/kiranism-shadcn-dashboard`) that teaches agents how to add pages, tables, forms, and navigation the template way. Works with Claude Code, Cursor, and any tool that reads AGENTS.md.

**What data fetching pattern does it use?**
TanStack React Query with the official SSR pattern: `queryClient.query()` prefetch on the server, `HydrationBoundary` with `dehydrate` for hydration, and `useSuspenseQuery` on the client, plus nuqs for URL-synced search-param state. Mutations invalidate the cache on success.

**How do I deploy it?**
[Deploy the API to Render](server/README.md) or [host Next.js and Express together](docs/deployment.md).

## Deploy

[Deploy the API to Render](server/README.md) or [host Next.js and Express together](docs/deployment.md).

### Support

If this template saved you some time, a star is appreciated. You can also [buy me a coffee](https://buymeacoffee.com/kiranism) if you'd like.

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-support-yellow?style=flat-square&logo=buymeacoffee)](https://buymeacoffee.com/kiranism)

<!--

SEO keywords:

open source admin dashboard, nextjs admin dashboard, nextjs dashboard template,

shadcn ui dashboard, admin dashboard starter, next.js 16, typescript dashboard,

dashboard ui template, nextjs shadcn admin panel, react admin dashboard,

tailwind css admin dashboard, production ready admin dashboard template,

free react admin dashboard, nextjs 16 dashboard starter, working crud dashboard

-->


### Covers, account support and discovery

- On the API server, set `OPENAI_API_KEY` to enable **Generate 3 covers**. Optional `OPENAI_IMAGE_MODEL` defaults to `gpt-image-1-mini` and needs support for three landscape JPEG results. Each click sends the title, summary, tags and up to 1,800 characters of content to OpenAI and can incur charges. Editors have five batches per hour per API instance. Local covers work without a key. MongoDB holds the images separately from portfolio documents. Unselected choices expire after 24 hours. Only covers referenced by a published entry are public. Draft and review artwork requires an authorized dashboard session.
- In Authentication, owners and admins manage accounts. Managers can verify ordinary portfolio accounts, send password resets or warnings, and issue demo codes. Staff approval requires independent identity checks. It permits account messages but never proves mailbox ownership. Invitations require password setup and team permissions require a confirmed mailbox. Password reset links expire after 15 minutes. Configure Mailtrap as described above.
- **Create demo code** issues a single-use code valid for 15 minutes at `/auth/demo`. Demo edits affect only local sample data and disappear on reload. Demo visitors have no live dashboard session or paid image generation.
- On the frontend, set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS origin before building. Optional `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` take the verification meta tag content values. Verify the domain in Google Search Console and Bing Webmaster Tools and submit `/sitemap.xml`. Check `/robots.txt` and inspect a published URL after deployment. Keep duplicate staging domains private. During production API outages the home page shows the bundled profile and retries. Detail pages, share cards and sitemap generation require live data. Local development without API_ORIGIN can display bundled samples while the backend is offline. Crawlers determine indexing and ranking.
