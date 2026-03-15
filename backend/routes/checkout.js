import { Router } from 'express';
import Stripe from 'stripe';
import { db } from '../db/index.js';

const router = Router();
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

router.post('/create-checkout-session', async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Stripe is not configured. Set STRIPE_SECRET_KEY in .env' });
  }

  const { items, successUrl, cancelUrl } = req.body;
  if (!Array.isArray(items) || items.length === 0 || !successUrl || !cancelUrl) {
    return res.status(400).json({ error: 'items, successUrl, and cancelUrl are required' });
  }

  try {
    const productRows = db.prepare('SELECT id, name, price_cents, image FROM products').all();
    const productMap = Object.fromEntries(productRows.map((p) => [p.id, p]));

    const lineItems = [];
    for (const { id: productId, qty } of items) {
      const product = productMap[productId];
      if (!product || qty < 1) continue;
      lineItems.push({
        price_data: {
          currency: 'usd',
          unit_amount: product.price_cents,
          product_data: {
            name: product.name,
            images: product.image ? [product.image] : undefined
          }
        },
        quantity: qty
      });
    }

    if (lineItems.length === 0) {
      return res.status(400).json({ error: 'No valid items in cart' });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: true
    });

    res.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error('Checkout session error:', err);
    res.status(500).json({ error: err.message || 'Failed to create checkout session' });
  }
});

export default router;
