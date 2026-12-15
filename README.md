<div align="center">

# SAMI — International Fashion E‑Commerce Platform

**A production storefront and back-office for a women's fashion brand, shipping worldwide in 6 languages and 7 currencies.**

[![CI](https://github.com/rzayev7/sami-store/actions/workflows/ci.yml/badge.svg)](https://github.com/rzayev7/sami-store/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?logo=mongodb&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Playwright](https://img.shields.io/badge/Tested_with-Playwright-2EAD33?logo=playwright&logoColor=white)

**Live:** [wearsamiofficial.com](https://wearsamiofficial.com)

<br/>

<img src="docs/screenshots/home-desktop.jpg" alt="SAMI storefront homepage on desktop" width="72%"/>&nbsp;
<img src="docs/screenshots/home-mobile.jpg" alt="SAMI storefront homepage on mobile" width="21%"/>

<sub>Desktop and mobile storefront: localized hero with a live promo countdown, currency and language switchers.</sub>

</div>

---

## Overview

SAMI is a full-stack e-commerce system I designed, built and run in production for a real fashion brand. It covers the whole lifecycle of an online order: discovery, localized browsing, cart, checkout, card payment through a regional payment gateway, inventory, fulfilment, customer accounts, loyalty, and an admin dashboard for running the business day to day.

It is not a template or a tutorial project: it handles real customers, real payments and real stock, and most of the design decisions below came from problems that came up in production.

| | |
|---|---|
| **Scale of the codebase** | ~24k lines across a Next.js app and an Express API, 50+ REST endpoints, 8 data models |
| **Internationalization** | 6 locales (EN, RU, AR with RTL, FR, UZ, KK), 7 display currencies with live exchange rates |
| **Payments** | Card payments (Epoint gateway, signed requests and verified callbacks), bank transfer, Western Union, Zolotaya Korona |
| **Back office** | Product/stock management, orders, manual orders, coupons, customers, leads, analytics, store settings |
| **Quality** | ESLint (Next.js core-web-vitals + TypeScript rules), Playwright end-to-end suite, GitHub Actions CI |

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        U[Shopper]
        A[Admin]
    end

    subgraph Vercel["Vercel (Next.js 16, App Router)"]
        MW["Edge middleware<br/>locale inference · geo rules · admin gate"]
        SSR["Server components<br/>ISR · sitemap · SEO metadata"]
        RH["Route handlers<br/>AI product analysis · upload signing<br/>exchange rates · on-demand revalidation"]
    end

    subgraph Render["Render (Node.js)"]
        API["Express 5 REST API<br/>rate limiting · input sanitization · JWT auth"]
        SVC["Domain services<br/>orders · stock · loyalty · payments · notifications"]
    end

    DB[(MongoDB Atlas)]
    CDN[(Cloudinary<br/>images & video)]
    PAY[Epoint<br/>payment gateway]
    AI[Anthropic Claude<br/>vision API]
    MAIL[Resend email<br/>WhatsApp Cloud API]

    U --> MW --> SSR
    A --> MW
    SSR -->|REST| API
    RH --> AI
    RH --> CDN
    API --> SVC --> DB
    SVC <-->|signed request / callback| PAY
    SVC --> MAIL
    API --> CDN
```

The frontend and the API are deployed separately: the storefront on Vercel for edge routing and incremental static regeneration, the API on Render as a long-running Node service. They share a JWT secret so the Next.js route handlers can authorize admin-only actions (AI analysis, cache revalidation, uploads) without an extra round trip.

---

## Engineering highlights

### Order integrity: the server never trusts the client's prices
When an order is created, the API reloads every product from MongoDB and recomputes line prices (including active discounts), shipping and coupon discounts itself. Whatever price the browser sends is ignored. See [`orderController.js`](backend/src/controllers/orderController.js).

### Atomic, idempotent stock deduction
Stock is only deducted once payment is confirmed. Each line uses a conditional atomic update (`{ stock: { $gte: qty } }` + `$inc`), so two concurrent buyers can't oversell the last item. If any line fails, the lines already deducted are rolled back. A `stockDeductedAt` marker makes the operation idempotent, so a duplicate gateway callback can't deduct twice. See [`orderStockService.js`](backend/src/services/orderStockService.js).

### Payment gateway integration
The Epoint integration builds base64 payloads signed with the merchant key, verifies callbacks with a **constant-time** signature comparison (`crypto.timingSafeEqual`), maps the gateway's bank response codes to readable reasons, and supports refunds, payouts and saved-card charges. Every state change is appended to an order **timeline** that serves as an audit trail. See [`epointService.js`](backend/src/services/epointService.js) and [`epointSignature.js`](backend/src/utils/epointSignature.js).

### Edge middleware for international traffic
A single [`middleware.ts`](frontend/middleware.ts) handles, before any page renders:
- **Locale routing:** infers the best language from the visitor's country (Vercel geolocation, with Cloudflare/CloudFront header fallbacks) and `Accept-Language`, then remembers the choice in a cookie. Retired locale prefixes are redirected for SEO continuity.
- **Country-level access rules:** configurable through environment variables, with an IP-allowlist and token-cookie bypass, structured JSON logs, and a carve-out so customers returning from the payment gateway always reach their confirmation page.
- **Admin gating:** admin routes are kept out of localization and redirected to login without a token.

<p align="center">
  <img src="docs/screenshots/home-arabic-rtl.jpg" alt="Arabic locale with full right-to-left layout" width="80%"/><br/>
  <sub>Arabic locale: the whole layout mirrors to right-to-left, with translated copy and localized countdown labels.</sub>
</p>

### AI-assisted catalog management
Admins upload a product photo and a Next.js route handler sends it to Claude's vision API, which returns a structured draft (name, category, description, fabric and care, colors). The prompt restricts the output to the store's real categories and fabrics, and the response is parsed and validated before it reaches the form. See [`analyze-product/route.ts`](frontend/app/api/ai/analyze-product/route.ts).

### Security by default
- JWT auth for customers and admins, plus Google OAuth sign-in
- Per-route rate limits (login, signup, orders, coupon validation, lead capture)
- `express-mongo-sanitize` on every request body against NoSQL operator injection
- Explicit CORS allowlist (plus Vercel preview domains)
- Server-only secrets kept out of the client bundle; Cloudinary uploads are signed server-side

### Performance & SEO
- Incremental static regeneration with **on-demand revalidation** triggered from the admin panel when products change
- Dynamic `sitemap.xml` and `robots.txt`, per-page metadata and Open Graph images
- Cloudinary transformations for responsive images, plus lazy-loaded product-card video
- Playwright checks for cumulative layout shift and load behaviour

### Loyalty, coupons and growth tooling
An idempotent loyalty-points ledger (earned on paid orders, redeemable at checkout), expiring percentage coupons, lead capture with CSV export, short social-link tracking routes (`/l/instagram`), and conditional GA4 / Meta / TikTok pixels.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript + JavaScript, Tailwind CSS 4, lucide-react |
| Backend | Node.js 18+, Express 5, Mongoose 9, JWT, bcrypt, Multer |
| Data & media | MongoDB Atlas, Cloudinary (images + video) |
| Integrations | Epoint payments, Anthropic Claude (vision), Google OAuth, Resend email, WhatsApp Cloud API |
| Analytics | Google Analytics 4, Meta Pixel, TikTok Pixel |
| Testing & CI | Playwright end-to-end tests, ESLint, GitHub Actions |
| Hosting | Vercel (frontend), Render (API) |

---

## Project structure

```
sami-store/
├── backend/                     Express REST API
│   ├── server.js                App bootstrap: CORS, sanitization, rate limits, routes
│   ├── src/
│   │   ├── config/              DB, Cloudinary, admin bootstrap
│   │   ├── controllers/         Request handlers (orders, products, payments, customers…)
│   │   ├── middleware/          Admin/customer JWT auth, uploads, error handling
│   │   ├── models/              Mongoose schemas (Product, Order, Customer, Coupon…)
│   │   ├── routes/              Route definitions, one file per resource
│   │   ├── services/            Domain logic: stock, loyalty, Epoint, email, WhatsApp
│   │   └── utils/               Payment signatures, phone normalization
│   └── scripts/                 One-off maintenance and data-migration scripts
│
└── frontend/                    Next.js storefront + admin panel
    ├── app/                     App Router pages, layouts and API route handlers
    │   ├── admin/               Back office (dashboard, products, orders, analytics…)
    │   └── api/                 AI analysis, upload signing, revalidation, FX rates
    ├── components/              UI components (storefront + admin)
    ├── context/                 Cart, auth, wishlist, currency and language providers
    ├── i18n/                    Translation dictionaries (en, ru, ar, fr, uz, kk)
    ├── lib/                     API client, currency math, tracking, helpers
    ├── middleware.ts            Edge locale / geo / admin routing
    └── tests/                   Playwright end-to-end specs
```

---

## API overview

All routes are prefixed with `/api`. 🔒 = admin JWT required, 👤 = customer JWT required.

| Resource | Endpoints |
|---|---|
| Products | `GET /products`, `GET /products/:id`, 🔒 `POST`, `PUT`, `DELETE /products/:id`, 🔒 `PATCH /products/:id/stock/increment` |
| Orders | `POST /orders`, `GET /orders/:id`, 🔒 `GET /orders`, 🔒 `PUT /orders/:id`, 🔒 `POST /orders/admin/manual` |
| Payments | `POST /payments/epoint/init/:id`, `GET /payments/epoint/verify/:id`, `POST /payments/epoint/callback`, 🔒 refund / payout / charge-card |
| Customers | `POST /customers/signup`, `/login`, `/auth/google`, 👤 profile, addresses, wishlist, orders, loyalty points |
| Coupons | `GET /coupons/validate/:code`, 🔒 CRUD |
| Categories | `GET /categories`, 🔒 CRUD |
| Admin | `POST /admin/login`, 🔒 `GET /admin/dashboard-stats`, `/admin/analytics`, `/admin/customers` |
| Other | `GET/PUT /store-settings`, `POST /leads`, 🔒 `GET /leads/export.csv`, 🔒 `POST /upload` |

---

## Getting started

### Prerequisites
- Node.js **18+**
- A MongoDB connection string (local or Atlas)
- Optional: Cloudinary, Resend, Epoint and Anthropic credentials for the related features

### 1. Backend

```bash
cd backend
cp .env.example .env        # fill in MONGO_URI and JWT_SECRET at minimum
npm install
npm run dev                 # http://localhost:5000
```

Create the first admin account (the password is bcrypt-hashed on save; 12+ characters required):

```bash
npm run admin:create -- you@example.com "a-long-unique-password"
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env.local  # set NEXT_PUBLIC_API_URL=http://localhost:5000 and the same JWT_SECRET
npm install
npm run dev                 # http://localhost:3000
```

The storefront is at `http://localhost:3000` and the admin panel at `http://localhost:3000/admin`.

### Environment variables

Both apps ship a documented `.env.example`. The essentials:

| Variable | Where | Purpose |
|---|---|---|
| `MONGO_URI` | backend | MongoDB connection string |
| `JWT_SECRET` | both | Signs and verifies auth tokens (must match) |
| `NEXT_PUBLIC_API_URL` | frontend | Base URL of the Express API |
| `CLOUDINARY_*` | both | Media uploads and delivery |
| `EPOINT_PUBLIC_KEY` / `EPOINT_PRIVATE_KEY` | backend | Card payments |
| `RESEND_API_KEY` | backend | Transactional email |
| `ANTHROPIC_API_KEY` | frontend | AI product analysis in the admin panel |

---

## Testing

The end-to-end suite uses Playwright and covers the homepage, navigation, product listing and detail pages, search, cart, checkout, auth, error pages and performance (layout shift).

```bash
cd frontend
npx playwright install chromium   # first run only
npm test                          # starts API + web server automatically
npm run test:ui                   # interactive runner
```

Static checks:

```bash
cd frontend && npm run lint && npm run build
```

These also run on every push and pull request through [GitHub Actions](.github/workflows/ci.yml).

---

## Deployment

| Service | Platform | Notes |
|---|---|---|
| Frontend | **Vercel** | Edge middleware, ISR, preview deployments per branch (allowed by the API's CORS policy) |
| API | **Render** | `npm start`; health check at `GET /` |
| Database | **MongoDB Atlas** | |
| Media | **Cloudinary** | Signed uploads; responsive transformations on delivery |

---

## Author

Built and maintained by **[@rzayev7](https://github.com/rzayev7)**: architecture, backend, frontend, payments integration, infrastructure and production operations.
