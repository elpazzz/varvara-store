import { db, initDb } from './index.js';

initDb();

const products = [
  { id: '1', name: 'Plush Bunny', category: 'amigurumi', price_cents: 3800, image: 'https://images.unsplash.com/photo-1587654780291-39c9594dc99f?w=600&q=80' },
  { id: '2', name: 'Crochet Tote Bag', category: 'bags', price_cents: 4500, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&q=80' },
  { id: '3', name: 'Bear & Bunny Set', category: 'amigurumi', price_cents: 7200, image: 'https://images.unsplash.com/photo-1610701596007-11502861dcfa?w=600&q=80' },
  { id: '4', name: 'Heart Pillow', category: 'pillows', price_cents: 4200, image: 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=600&q=80' }
];

const insert = db.prepare(`
  INSERT OR REPLACE INTO products (id, name, price_cents, image, category) VALUES (?, ?, ?, ?, ?)
`);

for (const p of products) {
  insert.run(p.id, p.name, p.price_cents, p.image, p.category);
}

console.log('Seeded', products.length, 'products');
