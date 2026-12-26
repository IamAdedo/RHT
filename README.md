# RIVA HNTR Technologies

A premium, hybrid Next.js web platform for **RIVA HNTR Technologies**, a laptop retail & services business based in **Ilorin, Kwara State, Nigeria**. It combines **e-commerce** (new and used laptops, computer accessories, and solar equipment), **lead generation** for solar installations and laptop repairs, a **universal public tracking hub**, and a **role-based access control (RBAC) admin suite** — all on a comprehensive SEO foundation.

The codebase is a **pnpm + Turborepo monorepo** backed by **Neon Postgres** (via Drizzle ORM) and **Better Auth**, and it deploys to both **Vercel** and **Netlify** sharing the same database.

![RIVA HNTR Technologies homepage](docs/homepage.png)

---

## Repository layout

```
.
├── apps/
│   └── web/                        # The Next.js 16 application
│       ├── app/
│       │   ├── (storefront)/       # Public storefront (shared layout)
│       │   │   ├── shop/           # Catalog + [slug] product detail pages
│       │   │   ├── repairs/        # Repair intake form
│       │   │   ├── solar/          # Solar load calculator & lead form
│       │   │   ├── solar-check/    # Solar quote checker (carry, battery, panels)
│       │   │   ├── trade-in/       # Trade-in desk (device valuation)
│       │   │   └── track/          # Universal tracking hub
│       │   ├── account/           # Protected customer area (orders, bookings,
│       │   │                      #   addresses, settings) · noindex
│       │   ├── admin/             # RBAC admin suite (sales, inventory, categories,
│       │   │                      #   repairs, solar, trade-ins, reviews, users)
│       │   ├── api/
│       │   │   ├── auth/[...all]/  # Better Auth endpoint (sign-up/in, OAuth,
│       │   │   │                  #   session, sign-out, password, profile)
│       │   │   ├── products/      # Catalog CRUD (staff writes)
│       │   │   ├── orders/        # Staff order list + status updates
│       │   │   ├── repairs/       # Public intake + staff updates
│       │   │   ├── solar/         # Public leads + staff updates
│       │   │   ├── addresses/     # Customer address book (session-scoped)
│       │   │   ├── trade-in/      # Trade-in valuations (public intake + staff)
│       │   │   ├── checkout/      # Order creation + Monnify transfer setup
│       │   │   ├── track/         # Timeline lookup
│       │   │   └── webhooks/      # Paystack + Monnify payment webhooks
│       │   ├── auth/signout/      # POST sign-out
│       │   ├── login/ signup/     # Auth pages
│       │   ├── hntr/              # Staff entrance (/hntr); admin needs it
│       │   ├── cart/ checkout/    # Cart summary & gateway-switching checkout
│       │   ├── robots.ts          # → /robots.txt
│       │   ├── sitemap.ts         # → /sitemap.xml
│       │   ├── manifest.ts        # → /manifest.webmanifest
│       │   ├── opengraph-image.tsx# Generated 1200×630 OG image (next/og)
│       │   └── layout.tsx · page.tsx · globals.css
│       ├── components/            # Header, Footer, ProductCard, ConditionBadge,
│       │                          #   InspectionChecklist, WhatsAppWidget, JsonLd
│       ├── lib/
│       │   ├── auth.ts            # Better Auth server instance
│       │   ├── auth-client.ts     # Better Auth browser client
│       │   ├── session.ts         # Server session helpers + staff guards
│       │   ├── api.ts             # Route-handler error helper
│       │   ├── serializers.ts     # DB rows → UI JSON shape
│       │   ├── siteConfig.ts      # SEO single source of truth: NAP, departments, JSON-LD
│       │   ├── products.ts        # Static catalog used by sitemap + PDP metadata
│       │   ├── format.ts          # Naira / date formatting + status badge helpers
│       │   ├── paymentProcessor.ts# Order fulfillment: verify, audit, atomic stock decrement
│       │   └── store/cartStore.ts # Zustand cart + guest-info store
│       ├── proxy.ts               # Next 16 middleware: gates /account on session cookie
│       └── next.config.ts · tsconfig.json · package.json · …
├── packages/
│   └── db/                        # @riva/db
│       ├── src/
│       │   ├── schema.ts          # Drizzle schema: Better Auth + domain tables/enums
│       │   ├── client.ts          # Lazy Neon HTTP client + Drizzle instance
│       │   ├── seed.ts            # Demo catalog seed
│       │   └── index.ts
│       ├── migrations/            # Generated SQL migrations (drizzle-kit)
│       └── drizzle.config.ts
├── docs/
│   └── homepage.png               # Homepage screenshot shown above
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

`apps/web` is the only deployable app; `packages/db` is shared library code (schema, client, migrations).

## Features

- **Product catalog & PDP** — Browse the catalog with advanced filtering by condition, category, specs, and price. The storefront is split into two **departments** — **Computers & Accessories** and **Solar & Accessories** — selectable via tabs on `/shop` and deep-linkable with `?dept=computers` / `?dept=solar`. Product pages show condition badges (New, UK Used Grade A/B, Second-hand), inspection checklists, and battery-health bars.
- **Search-engine optimized** — Per-route titles/descriptions, canonical URLs, Open Graph + Twitter cards, a generated Open Graph image, `robots.txt`, `sitemap.xml`, a PWA manifest, and JSON-LD structured data (Organization, LocalBusiness, WebSite search action, Product, BreadcrumbList, Service). See [SEO](#seo).
- **Hybrid checkout engine** — Payment gateway switches automatically by order total:
  - **Paystack** (card / USSD popup) for orders **≤ ₦500,000**
  - **Monnify** (virtual account bank transfer) for high-ticket orders **> ₦500,000**
- **Idempotent payment webhooks** — Signature-verified Paystack and Monnify webhook endpoints update order status, write to the audit log, and decrement product stock with a single conditional UPDATE (race-safe).
- **Universal tracking hub** — Public lookup by tracking/ticket number + phone, rendering a visual step-by-step timeline for orders, repairs, and solar projects.
- **Customer accounts** — Email/password **and Google** sign-in (Better Auth, cookie sessions). A protected `/account` area shows the customer's orders, repair & solar bookings, a saved address book, and profile/password settings. Orders, repairs, and solar leads placed while signed in are linked to the account so history populates automatically — guest flows still work unchanged. See [Authentication](#authentication).
- **Repair intake** — Generates repair tickets and records fault details.
- **Solar load calculator** — Appliance-based demand calculator that captures solar installation leads.
- **Contextual WhatsApp widget** — Floating widget that pre-fills a message based on the current page (shop, track, solar, repairs).
- **Email notifications** — one Google SMTP mailer (`lib/email.ts`) for all outbound mail: abandoned-cart reminders (Vercel Cron) and payment receipts with the pickup PIN. Cart state is mirrored to Neon for signed-in shoppers and cleared when the order is placed.
- **RBAC admin suite** — Role-gated `/admin/*` console for: sales dashboard & telemetry, inventory manager (full CRUD with review gates), categories, repair Kanban, solar pipeline, trade-in desk, user/role management, and change reviews. Super admins hold every privilege; store managers' new listings, price changes and deletions wait for super-admin approval.

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | [pnpm](https://pnpm.io) workspaces + [Turborepo](https://turbo.build) |
| Framework | [Next.js 16](https://nextjs.org) (App Router, no `src/` dir) |
| Language | TypeScript |
| UI / Styling | React 19, Tailwind CSS v4, custom glassmorphism theme |
| Icons | `lucide-react` |
| State | `zustand` (persistent cart store) |
| Database | [Neon](https://neon.tech) Postgres |
| ORM / Migrations | [Drizzle ORM](https://orm.drizzle.team) + `drizzle-kit` |
| Auth | [Better Auth](https://www.better-auth.com) — email/password + Google OAuth, cookie sessions, Drizzle adapter |
| Payments | Paystack + Monnify |
| Deployment | Vercel **and** Netlify (both pointing at the same Neon database) |
| SEO | Next.js Metadata API, `robots.ts` / `sitemap.ts` / `manifest.ts`, `next/og` OG image, JSON-LD structured data |

## Getting Started

### Prerequisites

- Node.js 18+
- [pnpm](https://pnpm.io/installation) (`corepack enable pnpm`)
- A [Neon](https://neon.tech) project / database
- Paystack and Monnify accounts (test keys are fine for development)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Create **`apps/web/.env.local`** (runtime) and **`packages/db/.env`** (migrations/seed), each with your Neon connection string:

```bash
# Neon Postgres (same database for both files)
DATABASE_URL=postgresql://user:password@ep-xxx.region.aws.neon.tech/neondb?sslmode=require

# Better Auth (web only) — generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
BETTER_AUTH_SECRET=your-random-32-byte-hex-secret
BETTER_AUTH_URL=http://localhost:3000

# Google OAuth (optional; the Google buttons stay disabled without these)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Paystack
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=your-paystack-public-key
PAYSTACK_SECRET_KEY=your-paystack-secret-key

# Monnify
MONNIFY_API_KEY=your-monnify-api-key
MONNIFY_SECRET_KEY=your-monnify-secret-key
MONNIFY_BASE_URL=https://sandbox.monnify.com
MONNIFY_CONTRACT_CODE=your-monnify-contract-code

# WhatsApp widget (falls back to +2348000000000 if unset)
NEXT_PUBLIC_WHATSAPP_NUMBER=+234XXXXXXXXXX

# Email over Google SMTP (app password, not the account password)
SMTP_USER=your-shop@gmail.com
SMTP_PASS=your-google-app-password
SMTP_FROM="RIVA HNTR <your-shop@gmail.com>"

# Protects scheduled jobs (/api/cron/*); Vercel Cron sends it as a Bearer token
CRON_SECRET=

# SEO / site identity (all public; safe to expose)
NEXT_PUBLIC_SITE_URL=https://rivahntr.com                 # canonical origin for metadata, sitemap, OG
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=                     # Google Search Console token (optional)
NEXT_PUBLIC_CONTACT_PHONE=+234XXXXXXXXXX                  # displayed NAP phone (defaults if unset)
NEXT_PUBLIC_CONTACT_EMAIL=hello@rivahntr.com             # displayed NAP email (defaults if unset)
NEXT_PUBLIC_SOCIAL_FACEBOOK=https://facebook.com/rivahntr
NEXT_PUBLIC_SOCIAL_INSTAGRAM=https://instagram.com/rivahntr
NEXT_PUBLIC_SOCIAL_TWITTER=https://twitter.com/rivahntr
NEXT_PUBLIC_TWITTER_HANDLE=@rivahntr
```

> `DATABASE_URL`, `BETTER_AUTH_SECRET`, `PAYSTACK_SECRET_KEY`, and the Monnify secrets are server-only. The `NEXT_PUBLIC_*` variables are intentionally public.

> **Local SEO note:** business name, address, phone, and geo-coordinates (the "NAP" signals) live in [apps/web/lib/siteConfig.ts](apps/web/lib/siteConfig.ts) and drive both the footer and the structured data. Keep them consistent.

### 3. Set up the database

The schema lives in `packages/db/src/schema.ts` (Better Auth tables + the app's domain tables). Apply it to your Neon database and seed the demo catalog:

```bash
pnpm db:push     # create/update tables in Neon (drizzle-kit push)
pnpm db:seed     # insert the demo product catalog (idempotent)
```

To enable **Google sign-in**, create OAuth credentials in Google Cloud and register the callback URL `https://<your-domain>/api/auth/callback/google` (plus `http://localhost:3000/api/auth/callback/google` for local dev), then set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Email/password works with no extra configuration.

### 4. Run the development server

```bash
pnpm dev        # turbo → next dev for apps/web
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start the dev server (Turbo) |
| `pnpm build` | Production build (Turbo) |
| `pnpm lint` | Run ESLint across the workspace |
| `pnpm db:generate` | Generate a new Drizzle SQL migration from the schema |
| `pnpm db:push` | Push the schema to Neon |
| `pnpm db:seed` | Seed the demo catalog |
| `pnpm db:studio` | Open Drizzle Studio |

## Data Model

Defined once in [packages/db/src/schema.ts](packages/db/src/schema.ts) (with generated SQL in `packages/db/migrations`):

- **`user`** — Better Auth accounts (name, email, role, phone number). Replaces the old `profiles` table.
- **`session` / `account` / `verification`** — Better Auth session, credentials/OAuth account, and verification tables.
- **`products`** — catalog with `product_condition` and stock quantity.
- **`orders`** — orders with `order_status` lifecycle and tracking numbers.
- **`repair_tickets`** — repairs with `repair_status` lifecycle.
- **`solar_projects`** — solar leads/projects with `solar_status` lifecycle.
- **`addresses`** — customer address book, scoped to the owning customer.
- **`trade_in_quotes`** — device valuations submitted from the trade-in desk.
- **`product_change_requests`** — review queue for store-manager catalog writes (create / price update / delete), approved or rejected by a super admin.
- **`status_audit_logs`** — append-only audit trail for status transitions.

**Roles (`user_role`):** `super_admin`, `sales_manager`, `repair_tech`, `solar_manager`, `customer`.

`orders`, `repair_tickets`, and `solar_projects` each carry a nullable `customer_id` FK to `user`. It's stamped automatically when the record is created by a signed-in user (guest records leave it null), which is what populates the `/account` history.

**Authorization:** Neon has no Supabase-style RLS policies, so access control lives in the API route handlers: public endpoints only allow guest intake and catalog reads, customer endpoints scope every query to the session user, and staff endpoints require a staff role via `requireStaff()` in [apps/web/lib/session.ts](apps/web/lib/session.ts).

## Authentication

Customer authentication uses **Better Auth** with cookie-based sessions and the Drizzle adapter over Neon.

**Routes**

| Route | Purpose |
|---|---|
| `/login` | Email/password + "Continue with Google" sign-in |
| `/signup` | Create account (full name, phone, email, password) + Google |
| `/hntr` | Staff entrance — the admin console only opens after entering here |
| `/api/auth/[...all]` | Better Auth endpoint (sign-up/in, OAuth callback, session, sign-out) |
| `/account` | Overview — activity summary across orders/repairs/solar |
| `/account/orders` | The customer's orders, each deep-linking into `/track` |
| `/account/bookings` | The customer's repair tickets and solar projects |
| `/account/addresses` | Address book — add / edit / delete / set-default |
| `/account/settings` | Update profile (name, phone) and change password |
| `/auth/signout` | `POST` sign-out (used by the account shell's form) |

**How it works**

- **Server** — [apps/web/lib/auth.ts](apps/web/lib/auth.ts) configures Better Auth (`emailAndPassword`, optional Google provider, `role`/`phoneNumber` extra user fields, `nextCookies()`). Read the session with `auth.api.getSession({ headers: await headers() })` (wrapped by `lib/session.ts`).
- **Browser** — [apps/web/lib/auth-client.ts](apps/web/lib/auth-client.ts) exports `authClient` (`better-auth/react`) with inferred user fields; `authClient.useSession()` powers the header.
- **`proxy.ts`** — In **Next.js 16 the middleware file was renamed to `proxy`**: this project uses `proxy.ts` exporting `proxy` (not `middleware.ts`). It does an optimistic `getSessionCookie()` check and redirects unauthenticated visits to `/account/*` to `/login?redirect=…`; the account layout and API routes re-validate the session against the database.
- **Account linking** — when a signed-in user places an order/repair/solar request, its `customer_id` is stamped so it appears under `/account`. Guest flows continue to work with `customer_id` left null.
- **Staff access** — staff sign in through the dedicated `/hntr` entrance. Signing in through the normal `/login` page keeps you in customer mode even with a staff role. The first staff account is promoted from the CLI:
  `pnpm db:promote you@example.com super_admin` (roles: `super_admin`, `sales_manager`, `repair_tech`, `solar_manager`, `customer`).

## SEO

The site ships a comprehensive, best-practice SEO foundation aimed at maximum organic ranking and rich-result eligibility. Everything is driven from [apps/web/lib/siteConfig.ts](apps/web/lib/siteConfig.ts) so identity/NAP data stays consistent.

**What's implemented**

- **Per-route metadata** — Each public route has unique `<title>`, description, canonical URL, and Open Graph / Twitter tags. Because the interactive pages are Client Components (which cannot export `metadata`), metadata is delivered from server `layout.tsx` wrappers around each `page.tsx`:
  - `app/layout.tsx` — root defaults, title template `%s | RIVA HNTR Technologies`, `metadataBase`, robots directives, `viewport` export.
  - `app/(storefront)/shop/layout.tsx`, `shop/[slug]/layout.tsx` (dynamic `generateMetadata` per product), `solar/layout.tsx`, `repairs/layout.tsx`, `track/layout.tsx`.
- **Structured data (JSON-LD)** via [apps/web/components/JsonLd.tsx](apps/web/components/JsonLd.tsx):
  - Site-wide: `Organization`, `LocalBusiness`/`Store`, `WebSite` (with `SearchAction`) — rendered in the root layout.
  - `Product` + `BreadcrumbList` on product detail pages; `Service` on the solar and repairs pages.
- **Crawler & discovery files**: `app/robots.ts` → `/robots.txt` (allows public routes, disallows `/admin`, `/api/`, `/cart`, `/checkout`, and the private `/account`, `/login`, `/signup`, `/auth/` routes; points to the sitemap), `app/sitemap.ts` → `/sitemap.xml` (static routes + one entry per product, with images), `app/manifest.ts` → `/manifest.webmanifest`.
- **Social image**: `app/opengraph-image.tsx` generates a branded 1200×630 image with `next/og`; the Twitter card reuses it via `metadata.twitter.images`.

**Maintaining SEO**

- New public route → add a `layout.tsx` beside its `page.tsx` exporting `metadata`, and add the route to `app/sitemap.ts`.
- New product → because the sitemap and PDP metadata read from [apps/web/lib/products.ts](apps/web/lib/products.ts), keep that catalog current (or wire it to the live Neon catalog).
- Business details (name, address, phone, geo, socials) → edit [apps/web/lib/siteConfig.ts](apps/web/lib/siteConfig.ts) only; the footer, metadata, and JSON-LD all consume it.
- Set `NEXT_PUBLIC_SITE_URL` in production so canonicals, OG URLs, and the sitemap use the real origin, and add `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` to verify in Google Search Console.

## Deployment

The app deploys to **both Vercel and Netlify**, both using the **same Neon database** (shared data, shared Better Auth users/sessions).

1. Set every environment variable from [Configure environment variables](#2-configure-environment-variables) in each host's dashboard. `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` must be that host's own URL.
2. Both platforms build from the repo root (pnpm workspace + Turbo); the deployable app is `apps/web`.
3. Point payment-gateway webhooks at one canonical host:
   - `https://<your-domain>/api/webhooks/paystack`
   - `https://<your-domain>/api/webhooks/monnify`

   and switch `MONNIFY_BASE_URL` and your keys from sandbox to live.

Schema changes are applied with `pnpm db:push` against the shared `DATABASE_URL`; both deployments see them immediately.

## Maintaining this README

Keep this README in sync with the codebase: **whenever a feature, route, environment variable, script, or data model changes, update the corresponding section here in the same change.**
