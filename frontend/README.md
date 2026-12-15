# SAMI: Storefront & Admin (Next.js)

The customer-facing storefront and the admin back office for the SAMI platform.

See the [root README](../README.md) for the architecture, engineering notes and full setup.

## Quick start

```bash
cp .env.example .env.local   # point NEXT_PUBLIC_API_URL at the API, set JWT_SECRET
npm install
npm run dev                  # http://localhost:3000  (admin: /admin)
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm test` | Playwright end-to-end suite (starts the API and web server automatically) |
| `npm run test:ui` | Playwright interactive runner |

## Where things live

| Path | Contents |
|---|---|
| `middleware.ts` | Edge routing: locale inference, country rules, admin gate |
| `app/` | App Router pages; `app/admin/*` is the back office, `app/api/*` are route handlers |
| `context/` | Cart, auth, wishlist, currency and language providers |
| `i18n/` | Translation dictionaries (en, ru, ar, fr, uz, kk) |
| `lib/` | API client, currency math, analytics helpers, image utilities |
| `tests/` | Playwright specs |
