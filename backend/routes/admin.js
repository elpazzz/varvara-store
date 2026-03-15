import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { db } from '../db/index.js';

const router = Router();

const ADMIN_COOKIE = 'vs_admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || process.env.ADMIN_PASS;
const JWT_SECRET = process.env.ADMIN_JWT_SECRET || process.env.STRIPE_SECRET_KEY || 'change-me-in-env';

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
}

function requireAdmin(req, res, next) {
  const token = req.cookies?.[ADMIN_COOKIE];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = { id: decoded.sub };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid session' });
  }
}

router.post('/login', (req, res) => {
  if (!ADMIN_PASSWORD) {
    return res.status(503).json({ error: 'ADMIN_PASSWORD is not configured on the server' });
  }
  const { password } = req.body || {};
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  const token = signToken({ sub: 'admin' });
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 8 * 60 * 60 * 1000
  });
  res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE);
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ role: 'admin' });
});

router.get('/products', requireAdmin, (req, res) => {
  try {
    const rows = db
      .prepare('SELECT id, name, price_cents AS priceCents, image, category FROM products ORDER BY created_at DESC, id')
      .all();
    res.json(rows.map((r) => ({
      id: r.id,
      name: r.name,
      priceCents: r.priceCents,
      price: Math.round(r.priceCents / 100),
      image: r.image,
      category: r.category || null
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

router.post('/products', requireAdmin, (req, res) => {
  try {
    const { name, price, image, category } = req.body || {};
    if (!name || typeof name !== 'string' || name.length > 200) {
      return res.status(400).json({ error: 'Name is required and must be <= 200 characters' });
    }
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ error: 'Price must be a positive number' });
    }
    const priceCents = Math.round(numericPrice * 100);
    const imageUrl = image && typeof image === 'string' ? image.slice(0, 500) : null;
    const categoryValue = category && typeof category === 'string'
      ? category.trim().toLowerCase().slice(0, 100)
      : null;
    const id = randomUUID();
    db.prepare('INSERT INTO products (id, name, price_cents, image, category) VALUES (?, ?, ?, ?, ?)')
      .run(id, name, priceCents, imageUrl, categoryValue);
    res.status(201).json({ id, name, price: numericPrice, priceCents, image: imageUrl, category: categoryValue });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

router.patch('/products/:id', requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const existing = db
      .prepare('SELECT id, name, price_cents AS priceCents, image, category FROM products WHERE id = ?')
      .get(id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    let { name, price, image, category } = req.body || {};
    let updatedName = existing.name;
    let updatedPriceCents = existing.priceCents;
    let updatedImage = existing.image;
    let updatedCategory = existing.category || null;

    if (name !== undefined) {
      if (!name || typeof name !== 'string' || name.length > 200) {
        return res.status(400).json({ error: 'Name must be a non-empty string <= 200 characters' });
      }
      updatedName = name;
    }

    if (price !== undefined) {
      const numericPrice = Number(price);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        return res.status(400).json({ error: 'Price must be a positive number' });
      }
      updatedPriceCents = Math.round(numericPrice * 100);
    }

    if (image !== undefined) {
      if (image && typeof image === 'string') {
        updatedImage = image.slice(0, 500);
      } else if (!image) {
        updatedImage = null;
      }
    }

    if (category !== undefined) {
      if (category && typeof category === 'string') {
        updatedCategory = category.trim().toLowerCase().slice(0, 100);
      } else if (!category) {
        updatedCategory = null;
      }
    }

    db.prepare('UPDATE products SET name = ?, price_cents = ?, image = ?, category = ? WHERE id = ?')
      .run(updatedName, updatedPriceCents, updatedImage, updatedCategory, id);

    res.json({
      id,
      name: updatedName,
      priceCents: updatedPriceCents,
      price: Math.round(updatedPriceCents / 100),
      image: updatedImage,
      category: updatedCategory
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

router.delete('/products/:id', requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (!result.changes) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

export default router;

