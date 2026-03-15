import { Router } from 'express';
import Stripe from 'stripe';
import { db } from '../db/index.js';

const router = Router();
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

router.post('/stripe', async (req, res) => {
  if (!stripe || !webhookSecret) {
    console.warn('Stripe or webhook secret not configured');
    return res.status(503).send('Webhook not configured');
  }

  const sig = req.headers['stripe-signature'];
  if (!sig) return res.status(400).send('Missing stripe-signature');

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send('Invalid signature');
  }

  if (event.type !== 'checkout.session.completed') {
    return res.json({ received: true });
  }

  const session = event.data.object;
  const sessionId = session.id;

  try {
    const existing = db.prepare('SELECT id FROM orders WHERE stripe_session_id = ?').get(sessionId);
    if (existing) {
      return res.json({ received: true });
    }

    const lineItems = await stripe.checkout.sessions.listLineItems(sessionId);
    const amountTotal = session.amount_total || 0;
    const email = session.customer_email || session.customer_details?.email || null;

    const orderResult = db.prepare(`
      INSERT INTO orders (stripe_session_id, email, amount_cents, status) VALUES (?, ?, ?, 'paid')
    `).run(sessionId, email, amountTotal);
    const orderId = orderResult.lastInsertRowid;

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, price_cents, quantity)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const item of lineItems.data) {
      const productName = item.description || 'Item';
      const quantity = item.quantity || 1;
      const priceCents = item.amount_total ? Math.round(item.amount_total / quantity) : 0;
      const productId = (item.price && item.price.id) ? item.price.id : 'stripe-' + item.id;
      insertItem.run(orderId, productId, productName, priceCents, quantity);
    }

    console.log('Order saved:', orderId, 'session:', sessionId);
    res.json({ received: true });
  } catch (err) {
    console.error('Webhook order save error:', err);
    res.status(500).send('Webhook handler failed');
  }
});

export default router;
