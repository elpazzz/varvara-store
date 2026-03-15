import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';

import { initDb } from './db/index.js';
import productsRoutes from './routes/products.js';
import checkoutRoutes from './routes/checkout.js';
import ordersRoutes from './routes/orders.js';
import webhookRoutes from './routes/webhook.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 5001;

// initialize database
initDb();

// security
app.use(
  helmet({
    contentSecurityPolicy: false
  })
);

// cors
app.use(cors({ origin: true, credentials: true }));

// cookies
app.use(cookieParser());

// Stripe webhook (raw body required)
app.use('/api/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);

// rate limit API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300
});
app.use('/api/', apiLimiter);

// JSON parser
app.use(express.json());

// routes
app.use('/api/products', productsRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/admin', adminRoutes);

// health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'varvara-store-api' });
});

// serve frontend from parent folder (pillow-store)
app.use(express.static(path.join(__dirname, '..')));

// global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// start server
app.listen(PORT, () => {
  console.log(`🚀 Varvara Store API running at http://localhost:${PORT}`);

  if (!process.env.STRIPE_SECRET_KEY) {
    console.warn('⚠️ STRIPE_SECRET_KEY not set — checkout will not work.');
  }
});