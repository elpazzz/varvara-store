# Varvara Store — Handmade Crochet Goods

Full web store with Stripe payments, order storage, and billing.

## Quick start

1. **Backend (API + Stripe)**

   ```bash
   cd pillow-store/backend
   cp .env.example .env
   # Edit .env: set STRIPE_SECRET_KEY and optionally STRIPE_WEBHOOK_SECRET
   npm install
   npm run seed
   npm run dev
   ```

2. **Open the store**

   With the backend running, open **http://localhost:5000** in your browser. The backend serves the frontend and the API from the same origin, so no extra config is needed.

3. **Payments (Stripe)**

   - Get test keys: [Stripe Dashboard → API keys](https://dashboard.stripe.com/test/apikeys) (use **Test mode**).
   - Put `STRIPE_SECRET_KEY=sk_test_...` in `backend/.env`.
   - For **local webhooks** (so orders are saved when a payment completes):
     - Install [Stripe CLI](https://stripe.com/docs/stripe-cli) and run:
       ```bash
       stripe listen --forward-to localhost:5000/api/webhooks/stripe
       ```
     - Copy the printed webhook signing secret (e.g. `whsec_...`) into `backend/.env` as `STRIPE_WEBHOOK_SECRET`.
   - Without a webhook, checkout and payment work, but orders are only stored in Stripe; the app DB won’t have the order until you add the webhook (or use Stripe Dashboard → Webhooks in production).

## Project layout

**Frontend (served by backend from `pillow-store/`)**

- `index.html` — Home, shop, cart, categories, custom order CTA
- `success.html` — Thank-you page after payment (shows order summary if webhook saved it)
- `cancel.html` — Shown when user cancels Stripe Checkout
- `styles.css` — Layout and Varvara-style design
- `store.js` — Products (loaded from API), cart, checkout (redirects to Stripe)

**Backend (`pillow-store/backend/`)**

- `server.js` — Express app, CORS, serves frontend, mounts API and webhook
- `db/index.js` — SQLite schema (products, orders, order_items)
- `db/seed.js` — Seeds products (run `npm run seed`)
- `routes/products.js` — `GET /api/products`, `GET /api/products/:id`
- `routes/checkout.js` — `POST /api/checkout/create-checkout-session` (Stripe Checkout)
- `routes/webhook.js` — `POST /api/webhooks/stripe` (raw body; saves order on `checkout.session.completed`)
- `routes/orders.js` — `GET /api/orders/session/:sessionId`, `GET /api/orders/:orderId`

## Environment variables (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (default 5000) |
| `STRIPE_SECRET_KEY` | Yes for payments | Stripe secret key (e.g. `sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Yes for saving orders | Webhook signing secret (e.g. `whsec_...` from Stripe CLI or Dashboard) |

`STRIPE_PUBLISHABLE_KEY` is in `.env.example` for reference; the current frontend uses Stripe Checkout (hosted page), so the publishable key is not used in the frontend code. You can add it if you switch to Stripe Elements later.

## Billing flow

1. User adds items to cart (in browser).
2. **Checkout** → frontend sends cart to `POST /api/checkout/create-checkout-session` with `items`, `successUrl`, `cancelUrl`.
3. Backend creates a Stripe Checkout Session and returns `url`; frontend redirects to Stripe.
4. User pays on Stripe; Stripe redirects to `successUrl` with `?session_id=...`.
5. Stripe sends `checkout.session.completed` to `POST /api/webhooks/stripe`; backend saves the order (and line items) to SQLite.
6. Success page can load order by `session_id` via `GET /api/orders/session/:sessionId` and show a summary.

## Running frontend and backend separately

If you serve the frontend from another port (e.g. `npx serve .` on 3000) and the API on 5000, set the API base before loading `store.js`:

```html
<script>window.API_BASE = 'http://localhost:5000';</script>
<script src="store.js"></script>
```

Use the same origin in `successUrl`/`cancelUrl` (the backend builds them from the request; for redirects from Stripe you’ll want the frontend’s public URL in production).

## Customize

- **Products**: Use `admin.html` (see “Admin panel” below), or edit and re-run `backend/db/seed.js`.
- **Success/cancel URLs in production**: Ensure your backend uses the real store URL (e.g. `https://yourstore.com`) when building `successUrl` and `cancelUrl` (e.g. from a config or `FRONTEND_URL` env var).
- **Email**: Stripe Checkout can collect email; the webhook stores it on the order. Add a confirmation email (e.g. SendGrid, Resend) in the webhook handler if you want.

## Admin panel (add / edit products)

1. Set a strong password in `backend/.env`:

   ```ini
   ADMIN_PASSWORD=your_strong_password_here
   ADMIN_JWT_SECRET=some_random_long_secret
   ```

2. Restart the backend (`npm run dev`).
3. Open `http://localhost:5000/admin.html`, log in with the password, and you can:
   - See all products (name, price, image URL).
   - Edit existing products (change name/price/image, Save).
   - Delete a product.
   - Add a new product (bottom form).

Under the hood:

- Admin auth uses an HTTP-only cookie with a signed JWT (not readable from JS).
- Admin routes are under `/api/admin/*` and protected server-side.
- Inputs are validated on the backend (length, positive price, etc.).
