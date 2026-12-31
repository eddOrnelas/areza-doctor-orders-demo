# Areza Doctor Orders — public integration demo

Sample **clinic / doctor** app that shows how to send **prescription-style orders** (recetas) to [Areza](https://areza.digital) through the **Partner API**. This is **not** an e-commerce storefront: the clinic keeps its own patient list and UI; Areza fulfills product lines from the partner catalog.

- **Stack:** Node.js, Express, vanilla HTML/CSS/JS (no bundler)
- **Partner API key:** server-side only (`AREZA_PARTNER_API_KEY`)
- **Pricing shown:** `partnerPrice` only (no clinic margin in this demo)

## What it demonstrates

| Area | Behavior |
|------|----------|
| Clinic login | Env-based demo users (`DEMO_CLINIC_*`) |
| Patients | Partner API `GET/POST/PATCH /customers` (live key); local seed only with `dummy` key |
| New prescription | Diagnosis/notes, catalog search, packaging & qty, line totals |
| Submit order | `POST {AREZA_API_BASE_URL}/orders` with `customerId` (created patient) |
| Payments | Opens Stripe checkout URL when returned by Areza; `/checkout/return` handler |
| Order history | Local orders + status; refresh from `GET /orders/:id` when configured |
| Admin | `DEMO_ADMIN_*` — API health, patients/orders overview |

## Quick start

```bash
cp .env.example .env
# Set AREZA_PARTNER_API_KEY when you have a live key; use "dummy" for offline demo catalog.
npm install
npm start
```

Open `http://localhost:3847` — default clinic user from `.env.example`.

```bash
npm run smoke   # dummy API key; checks pages return 200
```

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `AREZA_PARTNER_API_KEY` | Yes | Bearer token for Partner API (never sent to the browser) |
| `AREZA_API_BASE_URL` | No | Default `https://areza-backend-sscgh.ondigitalocean.app/api/partner/v1` |
| `DEMO_CLINIC_USER` / `DEMO_CLINIC_PASSWORD` | Yes (demo) | Doctor/clinic login |
| `DEMO_ADMIN_USER` / `DEMO_ADMIN_PASSWORD` | Yes (demo) | Admin routes |
| `SESSION_SECRET` | Yes | Session signing secret |
| `PUBLIC_APP_URL` | No | Base URL for payment return links (set in production) |
| `PORT` | No | Default `3847` |

With `AREZA_PARTNER_API_KEY=dummy`, the app uses a **built-in demo catalog**, **local patient seed data** (not Partner API), and simulates order submission so you can explore the UX without live credentials.

### Partner API key scopes

Issue a server-side Partner API key with at least:

| Scope | Used for |
|-------|----------|
| `customers:read` | `GET /customers`, `GET /customers/:id` (patient list & detail in the demo UI) |
| `customers:write` | `POST /customers`, `PATCH /customers/:id` (add & edit patients) |

Catalog and order calls use the same bearer token; your Areza partner account must also allow catalog read and order create for prescriptions to submit successfully.

## Partner API integration (how this app calls Areza)

All Areza traffic goes through `lib/arezaClient.js` from the Express server.

### Authentication

```http
Authorization: Bearer <AREZA_PARTNER_API_KEY>
```

### Endpoints used

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/customers` | List patients (customers) |
| `POST` | `/customers` | Create patient |
| `PATCH` | `/customers/:id` | Update patient |
| `GET` | `/catalog/products?q=&limit=` | Product search; uses `partnerPrice` and packaging options |
| `POST` | `/orders` | Create order; body includes `customerId`, `items`, clinical notes |
| `GET` | `/orders` | List orders (optional; demo relies on local cache) |
| `GET` | `/orders/:id` | Status refresh |

### Example create payload (simplified)

```json
{
  "customerId": "<partner-customer-id>",
  "items": [
    {
      "productId": "…",
      "packagingId": "bottle-60",
      "quantity": 2,
      "sku": "ARZ-VITD-2000"
    }
  ],
  "notes": "Vitamina D — 1 cápsula/día",
  "metadata": {
    "returnUrl": "https://your-clinic-app.example/checkout/return"
  }
}
```

The API may respond with `checkoutUrl` (Stripe) for patient payment; this demo opens it in a new tab and handles return via `GET /checkout/return?orderId=…`.

Response field names are normalized in `arezaClient.js` (`partnerPrice`, `checkoutUrl`, `status`, etc.) so minor API evolution does not break the UI.

## How a clinic embeds this pattern

You do **not** embed this repo as an iframe product. Typical production shapes:

1. **Server-side BFF (recommended)** — Same as this demo: your EMR/HIS backend holds the Partner API key and exposes narrow routes (`/catalog/search`, `/orders`) to your authenticated staff UI.
2. **Background job** — For batch recetas, a worker creates orders and stores Areza order IDs in your DB.
3. **Deep link** — After `POST /orders`, redirect staff or the patient to `checkoutUrl` for payment.

Patients in production usually live in **your** system or in Partner API `customers`; orders reference them via `customerId`.

## Deploy on DigitalOcean App Platform

1. Create app from this repo; **Web Service**, run command `npm start`, HTTP port from `PORT` (set `3847` or use DO’s injected `PORT`).
2. Add **environment variables** from `.env.example` (mark `AREZA_PARTNER_API_KEY` and passwords as secrets).
3. Set `PUBLIC_APP_URL` to your app URL (e.g. `https://doctor-orders-demo-xxxxx.ondigitalocean.app`).
4. Enable **health check** on `/login` (always 200).

No build step is required. `package.json` `engines.node` ≥ 18.

## Project layout

```
server.js              Express app + JSON API + static files
lib/arezaClient.js     Partner API client + demo catalog fallback
lib/store.js           Local orders + patient seed (dummy mode only)
public/                Clinic UI (hash router)
scripts/smoke.js       CI-friendly smoke test
```

## License

MIT — see [LICENSE](LICENSE).