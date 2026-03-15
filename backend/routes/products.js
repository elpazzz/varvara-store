import { Router } from 'express';
import { db } from '../db/index.js';

const router = Router();

router.get('/', (req, res) => {
  try {
    const { category } = req.query;
    let rows;
    if (category) {
      rows = db
        .prepare('SELECT id, name, price_cents AS priceCents, image, category FROM products WHERE lower(category) = lower(?) ORDER BY id')
        .all(category);
    } else {
      rows = db
        .prepare('SELECT id, name, price_cents AS priceCents, image, category FROM products ORDER BY id')
        .all();
    }
    const products = rows.map((r) => ({
      id: r.id,
      name: r.name,
      price: Math.round(r.priceCents / 100),
      priceCents: r.priceCents,
      image: r.image || null,
      category: r.category || null
    }));
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const row = db
      .prepare('SELECT id, name, price_cents AS priceCents, image, category FROM products WHERE id = ?')
      .get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Product not found' });
    res.json({
      id: row.id,
      name: row.name,
      price: Math.round(row.priceCents / 100),
      priceCents: row.priceCents,
      image: row.image,
      category: row.category || null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

export default router;
