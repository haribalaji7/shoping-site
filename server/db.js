const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const dbPath = path.join(__dirname, 'monolith.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS addresses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    label TEXT NOT NULL,
    full_name TEXT NOT NULL,
    line1 TEXT NOT NULL,
    line2 TEXT,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'United States',
    phone TEXT,
    is_default INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    image_url TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    brand TEXT NOT NULL DEFAULT 'MONOLITH',
    description TEXT NOT NULL,
    specs_json TEXT NOT NULL DEFAULT '{}',
    price REAL NOT NULL,
    compare_at_price REAL,
    image_url TEXT NOT NULL,
    gallery_json TEXT NOT NULL DEFAULT '[]',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS product_variants (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    sku TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    attributes_json TEXT NOT NULL DEFAULT '{}',
    price_delta REAL NOT NULL DEFAULT 0,
    stock_available INTEGER NOT NULL DEFAULT 0,
    stock_reserved INTEGER NOT NULL DEFAULT 0,
    low_stock_threshold INTEGER NOT NULL DEFAULT 5,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    verified_purchase INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS wishlist (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    variant_id TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, product_id, variant_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS promotions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    discount_type TEXT NOT NULL,
    discount_value REAL NOT NULL,
    min_order_amount REAL NOT NULL DEFAULT 0,
    max_uses INTEGER,
    uses_count INTEGER NOT NULL DEFAULT 0,
    starts_at TEXT,
    ends_at TEXT,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT UNIQUE NOT NULL,
    user_id TEXT,
    guest_email TEXT,
    status TEXT NOT NULL DEFAULT 'placed',
    payment_status TEXT NOT NULL DEFAULT 'pending',
    payment_provider TEXT NOT NULL DEFAULT 'monolith_sandbox',
    payment_intent_id TEXT,
    subtotal REAL NOT NULL,
    shipping_cost REAL NOT NULL DEFAULT 0,
    tax_amount REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL,
    promo_code TEXT,
    shipping_address_json TEXT NOT NULL,
    delivery_method TEXT NOT NULL,
    idempotency_key TEXT UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    variant_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    variant_name TEXT NOT NULL,
    sku TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    line_total REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS order_events (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    message TEXT NOT NULL,
    actor TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS inventory_movements (
    id TEXT PRIMARY KEY,
    variant_id TEXT NOT NULL,
    delta INTEGER NOT NULL,
    reason TEXT NOT NULL,
    reference_id TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS store_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS telemetry_events (
    id TEXT PRIMARY KEY,
    service TEXT NOT NULL,
    level TEXT NOT NULL,
    event_type TEXT NOT NULL,
    message TEXT NOT NULL,
    latency_ms REAL,
    status_code INTEGER,
    created_at TEXT NOT NULL
  );
`);

function seed() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) return;

  const now = new Date().toISOString();
  const adminId = uuidv4();
  const customerId = uuidv4();
  const opsId = uuidv4();

  const insertUser = db.prepare(
    'INSERT INTO users (id, name, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  insertUser.run(adminId, 'Elena Vance', 'admin@monolithgoods.com', bcrypt.hashSync('Admin@2026!', 10), 'admin', 'active', now);
  insertUser.run(customerId, 'Marcus Chen', 'marcus@example.com', bcrypt.hashSync('Customer@2026!', 10), 'customer', 'active', now);
  insertUser.run(opsId, 'Sentinel Observer', 'ops@monolithgoods.com', bcrypt.hashSync('SentinelOps@2026!', 10), 'ops', 'active', now);

  db.prepare(`
    INSERT INTO addresses (id, user_id, label, full_name, line1, line2, city, state, postal_code, country, phone, is_default)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), customerId, 'Studio', 'Marcus Chen', '420 Brannan St', 'Suite 3B', 'San Francisco', 'CA', '94107', 'United States', '+1 415 555 0192', 1);

  const settings = [
    ['announcement_bar', 'Complimentary Express Shipping on orders over $150 — Use code MONO15 for 15% off your first hardware order'],
    ['announcement_enabled', 'true'],
    ['guest_checkout_enabled', 'true'],
    ['sandbox_payment_mode', 'true']
  ];
  const insertSetting = db.prepare('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of settings) insertSetting.run(k, v);

  const categories = [
    { id: 'cat-keyboards', name: 'Mechanical Keyboards', slug: 'mechanical-keyboards', description: 'CNC-machined aluminum keyboards engineered for tactile precision.', image_url: '/images/cat-keyboards.svg', sort_order: 1 },
    { id: 'cat-audio', name: 'Studio Audio', slug: 'studio-audio', description: 'Reference-grade desktop DACs, monitors, and planar headphones.', image_url: '/images/cat-audio.svg', sort_order: 2 },
    { id: 'cat-lighting', name: 'Desk Lighting', slug: 'desk-lighting', description: 'High-CRI architectural task lamps and asymmetric monitor bars.', image_url: '/images/cat-lighting.svg', sort_order: 3 },
    { id: 'cat-carry', name: 'Everyday Carry', slug: 'everyday-carry', description: 'Anodized titanium and ballistic nylon essentials for transit.', image_url: '/images/cat-carry.svg', sort_order: 4 }
  ];
  const insertCat = db.prepare('INSERT INTO categories (id, name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)');
  for (const c of categories) insertCat.run(c.id, c.name, c.slug, c.description, c.image_url, c.sort_order);

  const products = [
    {
      id: 'prod-k1',
      category_id: 'cat-keyboards',
      name: 'MONOLITH K1 75% Gasket Keyboard',
      slug: 'monolith-k1-75-keyboard',
      brand: 'MONOLITH',
      description: 'Milled from a solid block of 6063 aerospace aluminum, the K1 features a dual-silicone gasket mount, hot-swappable PCB, QMK/VIA firmware, and a rotary anodized brass encoder.',
      specs: { Layout: '75% (84 Keys)', Chassis: 'CNC 6063 Aluminum', Connectivity: 'USB-C / Bluetooth 5.3 / 2.4GHz', Battery: '4000 mAh', Weight: '1,680 g' },
      price: 289.00,
      compare_at_price: 329.00,
      image_url: '/images/prod-k1.svg',
      gallery: ['/images/prod-k1.svg', '/images/prod-k1-alt.svg'],
      is_featured: 1,
      variants: [
        { sku: 'MN-K1-OBS-LIN', name: 'Obsidian Black / Linear', attrs: { Finish: 'Obsidian Black', Switch: 'Monolith Linear' }, delta: 0, stock: 24 },
        { sku: 'MN-K1-OBS-TAC', name: 'Obsidian Black / Tactile', attrs: { Finish: 'Obsidian Black', Switch: 'Monolith Tactile' }, delta: 0, stock: 14 },
        { sku: 'MN-K1-TIT-LIN', name: 'Raw Titanium / Linear', attrs: { Finish: 'Raw Titanium', Switch: 'Monolith Linear' }, delta: 20, stock: 6 }
      ]
    },
    {
      id: 'prod-k2',
      category_id: 'cat-keyboards',
      name: 'MONOLITH Numpad & Macro Deck',
      slug: 'monolith-numpad-macro-deck',
      brand: 'MONOLITH',
      description: 'Companion 21-key programmable numpad with dual knurled encoders and magnetic pogo-pin dock.',
      specs: { Keys: '21 + 2 Encoders', Chassis: 'Bead-blasted Aluminum', Firmware: 'QMK / VIA', Weight: '540 g' },
      price: 119.00,
      compare_at_price: null,
      image_url: '/images/prod-k2.svg',
      gallery: ['/images/prod-k2.svg'],
      is_featured: 0,
      variants: [
        { sku: 'MN-NP-OBS', name: 'Obsidian Black', attrs: { Finish: 'Obsidian Black' }, delta: 0, stock: 18 },
        { sku: 'MN-NP-SLV', name: 'Anodized Silver', attrs: { Finish: 'Anodized Silver' }, delta: 0, stock: 3 }
      ]
    },
    {
      id: 'prod-a1',
      category_id: 'cat-audio',
      name: 'AURA-1 Desktop DAC & Headphone Amp',
      slug: 'aura-1-desktop-dac-amp',
      brand: 'MONOLITH',
      description: 'Balanced Class-A headphone amplifier paired with a dual-mono ESS Sabre DAC. Delivers vanishingly low distortion and effortless headroom for planar magnetic headphones.',
      specs: { DAC: 'Dual ES9039Q2M', Output: '4.4mm Balanced + 6.35mm SE', Power: '3200mW @ 32Ω', SNR: '132 dB' },
      price: 449.00,
      compare_at_price: null,
      image_url: '/images/prod-a1.svg',
      gallery: ['/images/prod-a1.svg'],
      is_featured: 1,
      variants: [
        { sku: 'MN-A1-BLK', name: 'Stealth Charcoal', attrs: { Finish: 'Stealth Charcoal' }, delta: 0, stock: 11 },
        { sku: 'MN-A1-BRZ', name: 'Dark Bronze', attrs: { Finish: 'Dark Bronze' }, delta: 30, stock: 0 }
      ]
    },
    {
      id: 'prod-a2',
      category_id: 'cat-audio',
      name: 'PULSE-M Studio Reference Monitors (Pair)',
      slug: 'pulse-m-studio-monitors',
      brand: 'MONOLITH',
      description: 'Compact 4-inch Kevlar-cone nearfield monitors with AMT ribbon tweeters and DSP room-correction.',
      specs: { Drivers: '4" Kevlar + AMT Ribbon', Amplification: '120W Class-D Bi-Amp', Inputs: 'TRS, RCA, USB-C' },
      price: 599.00,
      compare_at_price: 649.00,
      image_url: '/images/prod-a2.svg',
      gallery: ['/images/prod-a2.svg'],
      is_featured: 1,
      variants: [
        { sku: 'MN-PM-BLK', name: 'Matte Black Pair', attrs: { Finish: 'Matte Black' }, delta: 0, stock: 9 }
      ]
    },
    {
      id: 'prod-l1',
      category_id: 'cat-lighting',
      name: 'LUMEN-X Asymmetric Monitor Light Bar',
      slug: 'lumen-x-monitor-light-bar',
      brand: 'MONOLITH',
      description: 'Zero-glare asymmetric optics illuminate your desk surface without reflecting on your display. Includes wireless weighted puck dimmer.',
      specs: { CRI: 'Ra > 97', ColorTemp: '2700K – 6500K', Brightness: '900 Lux', Mount: 'Weighted Counterbalance' },
      price: 149.00,
      compare_at_price: null,
      image_url: '/images/prod-l1.svg',
      gallery: ['/images/prod-l1.svg'],
      is_featured: 1,
      variants: [
        { sku: 'MN-LX-BLK', name: 'Space Black', attrs: { Finish: 'Space Black' }, delta: 0, stock: 32 }
      ]
    },
    {
      id: 'prod-l2',
      category_id: 'cat-lighting',
      name: 'ARC-01 Architectural Task Lamp',
      slug: 'arc-01-architectural-task-lamp',
      brand: 'MONOLITH',
      description: 'Counterbalanced dual-arm desk lamp machined from solid aluminum with touch-capacitive dimming.',
      specs: { CRI: 'Ra > 95', Reach: '720 mm', Base: 'Machined Steel 2.1 kg' },
      price: 269.00,
      compare_at_price: 299.00,
      image_url: '/images/prod-l2.svg',
      gallery: ['/images/prod-l2.svg'],
      is_featured: 0,
      variants: [
        { sku: 'MN-ARC-BLK', name: 'Matte Obsidian', attrs: { Finish: 'Matte Obsidian' }, delta: 0, stock: 7 }
      ]
    },
    {
      id: 'prod-c1',
      category_id: 'cat-carry',
      name: 'TRANSIT-20 Ballistic Tech Backpack',
      slug: 'transit-20-tech-backpack',
      brand: 'MONOLITH',
      description: '20L weatherproof commuter pack crafted from 1680D Cordura ballistic nylon with suspended 16" laptop vault and Fidlock magnetic hardware.',
      specs: { Capacity: '20 Liters', Shell: '1680D Ballistic Nylon', Zippers: 'YKK AquaGuard', Weight: '1.15 kg' },
      price: 219.00,
      compare_at_price: null,
      image_url: '/images/prod-c1.svg',
      gallery: ['/images/prod-c1.svg'],
      is_featured: 1,
      variants: [
        { sku: 'MN-TR20-BLK', name: 'Pitch Black', attrs: { Color: 'Pitch Black' }, delta: 0, stock: 15 },
        { sku: 'MN-TR20-SLT', name: 'Slate Grey', attrs: { Color: 'Slate Grey' }, delta: 0, stock: 4 }
      ]
    },
    {
      id: 'prod-c2',
      category_id: 'cat-carry',
      name: 'TI-02 Grade-5 Titanium Pen',
      slug: 'ti-02-titanium-pen',
      brand: 'MONOLITH',
      description: 'Precision-turned Grade-5 Ti-6Al-4V bolt-action pen with ceramic-bearing mechanism.',
      specs: { Material: 'Grade-5 Titanium', Refill: 'Schmidt P900 / Parker G2', Weight: '34 g' },
      price: 89.00,
      compare_at_price: null,
      image_url: '/images/prod-c2.svg',
      gallery: ['/images/prod-c2.svg'],
      is_featured: 0,
      variants: [
        { sku: 'MN-TI02-RAW', name: 'Stonewashed Titanium', attrs: { Finish: 'Stonewashed' }, delta: 0, stock: 28 },
        { sku: 'MN-TI02-DLC', name: 'DLC Matte Black', attrs: { Finish: 'DLC Black' }, delta: 15, stock: 12 }
      ]
    }
  ];

  const insertProd = db.prepare(`
    INSERT INTO products (id, category_id, name, slug, brand, description, specs_json, price, compare_at_price, image_url, gallery_json, is_featured, is_archived, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);
  const insertVar = db.prepare(`
    INSERT INTO product_variants (id, product_id, sku, name, attributes_json, price_delta, stock_available, stock_reserved, low_stock_threshold)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, 5)
  `);

  for (const p of products) {
    insertProd.run(p.id, p.category_id, p.name, p.slug, p.brand, p.description, JSON.stringify(p.specs), p.price, p.compare_at_price, p.image_url, JSON.stringify(p.gallery), p.is_featured, now);
    for (const v of p.variants) {
      insertVar.run(uuidv4(), p.id, v.sku, v.name, JSON.stringify(v.attrs), v.delta, v.stock);
    }
  }

  // Genuine-style initial reviews from verified customer Marcus Chen
  db.prepare(`
    INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, body, verified_purchase, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), 'prod-k1', customerId, 'Marcus Chen', 5, 'Machined like a precision instrument', 'Zero flex on the gasket mount, and the brass rotary encoder has crisp detents. Easily the cleanest 75% board on my desk.', 1, now);

  db.prepare(`
    INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, body, verified_purchase, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), 'prod-l1', customerId, 'Marcus Chen', 5, 'Zero screen glare', 'Illuminates the entire desk mat evenly without washing out my OLED monitor.', 1, now);

  // Promotions
  db.prepare(`
    INSERT INTO promotions (id, code, title, description, discount_type, discount_value, min_order_amount, max_uses, uses_count, starts_at, ends_at, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), 'MONO15', 'Welcome 15% Off', '15% off orders over $100', 'percent', 15, 100, 500, 12, '2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z', 1);

  db.prepare(`
    INSERT INTO promotions (id, code, title, description, discount_type, discount_value, min_order_amount, max_uses, uses_count, starts_at, ends_at, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), 'STUDIO25', '$25 Off Studio Gear', '$25 off orders over $250', 'fixed', 25, 250, 200, 4, '2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z', 1);

  // Seed one completed historical order for Marcus Chen
  const sampleOrderId = uuidv4();
  db.prepare(`
    INSERT INTO orders (id, order_number, user_id, guest_email, status, payment_status, payment_provider, payment_intent_id, subtotal, shipping_cost, tax_amount, discount_amount, total, promo_code, shipping_address_json, delivery_method, idempotency_key, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sampleOrderId,
    'MN-2026-1001',
    customerId,
    null,
    'delivered',
    'paid',
    'monolith_sandbox',
    'pi_sandbox_1001',
    289.00,
    0,
    23.12,
    0,
    312.12,
    null,
    JSON.stringify({ full_name: 'Marcus Chen', line1: '420 Brannan St', line2: 'Suite 3B', city: 'San Francisco', state: 'CA', postal_code: '94107', country: 'United States' }),
    'express',
    'seed-order-1001',
    '2026-11-20T10:00:00.000Z',
    '2026-11-24T15:30:00.000Z'
  );

  const k1Var = db.prepare("SELECT id, sku, name FROM product_variants WHERE sku = 'MN-K1-OBS-LIN'").get();
  if (k1Var) {
    db.prepare(`
      INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, variant_name, sku, unit_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), sampleOrderId, 'prod-k1', k1Var.id, 'MONOLITH K1 75% Gasket Keyboard', k1Var.name, k1Var.sku, 289.00, 1, 289.00);
  }

  const events = [
    ['order_placed', 'Order MN-2026-1001 placed by customer', 'customer', '2026-11-20T10:00:00.000Z'],
    ['payment_confirmed', 'Sandbox payment pi_sandbox_1001 verified', 'monolith_sandbox', '2026-11-20T10:00:05.000Z'],
    ['processing', 'Order queued for fulfilment', 'system', '2026-11-20T11:00:00.000Z'],
    ['packed', 'Packed at SF Distribution Hub', 'admin', '2026-11-21T09:15:00.000Z'],
    ['shipped', 'Handed to carrier (Express Air)', 'admin', '2026-11-21T16:40:00.000Z'],
    ['delivered', 'Delivered to recipient', 'carrier', '2026-11-24T15:30:00.000Z']
  ];
  const insertEvt = db.prepare('INSERT INTO order_events (id, order_id, event_type, message, actor, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  for (const [et, msg, act, ts] of events) {
    insertEvt.run(uuidv4(), sampleOrderId, et, msg, act, ts);
  }
}

seed();

module.exports = { db };
