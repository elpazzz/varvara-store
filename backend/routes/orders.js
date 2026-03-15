import { Router } from 'express';
import { db } from '../db/index.js';

const router = Router();

router.get('/session/:sessionId', (req, res) => {
  try {
    const sessionId = req.params.sessionId;
    const order = db.prepare(`
      SELECT id, stripe_session_id AS stripeSessionId, email, amount_cents AS amountCents, status, created_at AS createdAt
      FROM orders WHERE stripe_session_id = ?
    `).get(sessionId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const items = db.prepare(`
      SELECT product_id AS productId, product_name AS productName, price_cents AS priceCents, quantity
      FROM order_items WHERE order_id = ?
    `).all(order.id);
    res.json({ ...order, items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

router.get('/:orderId', (req, res) => {
  try {
    const id = parseInt(req.params.orderId, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid order ID' });
    const order = db.prepare(`
      SELECT id, stripe_session_id AS stripeSessionId, email, amount_cents AS amountCents, status, created_at AS createdAt
      FROM orders WHERE id = ?
    `).get(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const items = db.prepare(`
      SELECT product_id AS productId, product_name AS productName, price_cents AS priceCents, quantity
      FROM order_items WHERE order_id = ?
    `).all(id);
    res.json({ ...order, amountCents: order.amountCents, items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

export default router;
