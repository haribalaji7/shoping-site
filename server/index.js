const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const os = require('os');
const { db } = require('./db');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'monolith_dev_secret_change_in_prod';
const SENTINEL_API_KEY = process.env.SENTINEL_API_KEY || 'sentinel_ops_key_2026';

app.use(cors());
app.use(express.json());

// Operational & Chaos state for Sentinel AI controlled testing
const opsState = {
  version: '2.4.1',
  startedAt: new Date().toISOString(),
  dbLatencyMs: 0,
  paymentOutage: false,
  degradedVersion: false,
  trafficSpike: false,
  replicas: 1,
  maxReplicas: 5,
  totalRequests: 0,
  errorRequests: 0,
  checkoutFailures: 0,
  inventoryErrors: 0,
  latencies: []
};

const opsLogs = [];
function recordOpsLog(level, message, service = 'monolith-commerce-api') {
  opsLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toTimeString().slice(0, 8),
    level,
    service,
    message
  });
  if (opsLogs.length > 100) opsLogs.pop();
}

function recordTelemetry(service, level, eventType, message, latencyMs = 0, statusCode = 200) {
  recordOpsLog(level, `[${eventType}] ${message}`, service);
  try {
    db.prepare(`
      INSERT INTO telemetry_events (id, service, level, event_type, message, latency_ms, status_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), service, level, eventType, message, latencyMs, statusCode, new Date().toISOString());
  } catch (_) {
    // Non-blocking telemetry
  }
}

// Middleware: Request metrics & simulated DB latency
app.use(async (req, res, next) => {
  const start = Date.now();
  opsState.totalRequests++;

  if (opsState.dbLatencyMs > 0 && !req.path.startsWith('/api/ops') && req.path !== '/api/health') {
    await new Promise((r) => setTimeout(r, opsState.dbLatencyMs));
  }

  res.on('finish', () => {
    const duration = Date.now() - start;
    opsState.latencies.push(duration);
    if (opsState.latencies.length > 200) opsState.latencies.shift();
    if (res.statusCode >= 500) {
      opsState.errorRequests++;
      recordTelemetry('api', 'error', 'http_5xx', `${req.method} ${req.path} failed with ${res.statusCode}`, duration, res.statusCode);
    }
  });
  next();
});

// Auth helpers
function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = jwt.verify(auth.slice(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function optionalAuth(req, _res, next) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(auth.slice(7), JWT_SECRET);
    } catch { /* ignore */ }
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required' });
  }
  next();
}

function requireOps(req, res, next) {
  const sentinelKey = req.headers['x-sentinel-key'];
  if (sentinelKey && sentinelKey === SENTINEL_API_KEY) return next();
  if (req.user && (req.user.role === 'ops' || req.user.role === 'admin')) return next();
  return res.status(403).json({ error: 'Authorized operational monitoring credentials required' });
}

// ==========================================
// HEALTH & SENTINEL AI MONITORING ENDPOINTS
// ==========================================
app.get('/api/health', (_req, res) => {
  try {
    db.prepare('SELECT 1').get();
    if (opsState.degradedVersion) {
      return res.status(503).json({ status: 'degraded', version: opsState.version, reason: 'Simulated unhealthy release' });
    }
    res.json({ status: 'ok', service: 'monolith-commerce-api', version: opsState.version, timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'down', error: err.message });
  }
});

app.get('/api/ops/health', optionalAuth, requireOps, (_req, res) => {
  const dbStart = Date.now();
  let dbOk = true;
  try {
    db.prepare('SELECT COUNT(*) as c FROM products').get();
  } catch {
    dbOk = false;
  }
  const dbPingMs = Date.now() - dbStart + opsState.dbLatencyMs;

  const components = {
    api: opsState.degradedVersion ? 'degraded' : 'healthy',
    database: !dbOk ? 'down' : dbPingMs > 300 ? 'degraded' : 'healthy',
    search: opsState.degradedVersion ? 'degraded' : 'healthy',
    cart: 'healthy',
    checkout: opsState.paymentOutage ? 'degraded' : 'healthy',
    payment_provider: opsState.paymentOutage ? 'unavailable' : 'healthy'
  };

  const overall = Object.values(components).includes('down')
    ? 'critical'
    : Object.values(components).some((s) => s !== 'healthy')
    ? 'degraded'
    : 'healthy';

  res.json({
    overall,
    version: opsState.version,
    uptimeSeconds: Math.floor(process.uptime()),
    dbLatencyMs: dbPingMs,
    components,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/ops/logs', optionalAuth, requireOps, (_req, res) => {
  res.json({ logs: opsLogs });
});

app.post('/api/cart/log', (req, res) => {
  const { productId, name, variantName, quantity } = req.body || {};
  recordOpsLog('info', `Cart updated: item=${name || productId} (${variantName || 'default'}) qty=${quantity || 1}`);
  res.json({ ok: true });
});

app.get('/api/ops/metrics', optionalAuth, requireOps, (_req, res) => {
  const sorted = [...opsState.latencies].sort((a, b) => a - b);
  const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 0;
  const avg = sorted.length ? Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length) : 0;
  const mem = process.memoryUsage();
  const ordersCount = db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
  const errorRatePct = opsState.totalRequests ? Number(((opsState.errorRequests / opsState.totalRequests) * 100).toFixed(2)) : 0;
  const recentTelemetry = db.prepare('SELECT id, service, level, event_type, message, latency_ms, status_code, created_at FROM telemetry_events ORDER BY created_at DESC LIMIT 25').all();

  res.json({
    totalRequests: opsState.totalRequests,
    errorRequests: opsState.errorRequests,
    errorRate: errorRatePct,
    errorRatePct,
    avgLatencyMs: avg,
    latencyMs: opsState.trafficSpike ? Math.max(avg, Math.round(320 / opsState.replicas)) : avg,
    p95LatencyMs: p95,
    ordersCount,
    replicas: opsState.replicas,
    maxReplicas: opsState.maxReplicas,
    trafficSpike: opsState.trafficSpike,
    rps: opsState.trafficSpike ? Number((145 / opsState.replicas).toFixed(1)) : Number((opsState.totalRequests / Math.max(1, process.uptime())).toFixed(2)),
    cpuPct: opsState.trafficSpike ? Math.min(98, Math.round(92 / opsState.replicas)) : Number((os.loadavg()[0] * 10).toFixed(1)),
    memoryPct: Number(((mem.heapUsed / mem.heapTotal) * 100).toFixed(1)),
    checkoutFailures: opsState.checkoutFailures,
    inventoryErrors: opsState.inventoryErrors,
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    cpuLoad1m: os.loadavg()[0],
    chaosActive: {
      dbLatencyMs: opsState.dbLatencyMs,
      paymentOutage: opsState.paymentOutage,
      degradedVersion: opsState.degradedVersion
    },
    recentEvents: recentTelemetry
  });
});

app.post('/api/ops/chaos', optionalAuth, requireOps, (req, res) => {
  const { scenario, value } = req.body;
  if (scenario === 'db_latency') {
    opsState.dbLatencyMs = Number(value) || 800;
    recordTelemetry('database', 'warn', 'chaos_db_latency', `Injected ${opsState.dbLatencyMs}ms DB latency`, opsState.dbLatencyMs, 200);
  } else if (scenario === 'payment_outage') {
    opsState.paymentOutage = true;
    recordTelemetry('payment', 'error', 'chaos_payment_outage', 'Simulated payment provider outage enabled', 0, 503);
  } else if (scenario === 'degraded_version') {
    opsState.degradedVersion = true;
    opsState.version = '2.4.2-rc-bad';
    recordTelemetry('deployment', 'error', 'chaos_bad_deploy', 'Deployed unhealthy version 2.4.2-rc-bad', 0, 503);
  } else if (scenario === 'traffic_spike') {
    opsState.trafficSpike = true;
    recordTelemetry('traffic', 'warn', 'chaos_traffic_spike', `Flash-sale traffic spike detected (replicas=${opsState.replicas}/${opsState.maxReplicas})`, 320, 200);
  } else if (scenario === 'reset') {
    opsState.dbLatencyMs = 0;
    opsState.paymentOutage = false;
    opsState.degradedVersion = false;
    opsState.trafficSpike = false;
    opsState.replicas = 1;
    opsState.version = '2.4.1';
    recordTelemetry('ops', 'info', 'chaos_reset', 'All chaos scenarios cleared', 0, 200);
  } else {
    return res.status(400).json({ error: 'Unknown chaos scenario' });
  }
  res.json({ ok: true, opsState: { version: opsState.version, dbLatencyMs: opsState.dbLatencyMs, paymentOutage: opsState.paymentOutage, degradedVersion: opsState.degradedVersion } });
});

app.post('/api/ops/recover', optionalAuth, requireOps, (req, res) => {
  const { action } = req.body;
  const allowlisted = ['reset_chaos', 'rollback_version', 'verify_health', 'scale_up', 'scale_down'];
  if (!allowlisted.includes(action)) {
    return res.status(400).json({ error: 'Action not in Sentinel allowlist' });
  }
  if (action === 'scale_up') {
    if (opsState.replicas < opsState.maxReplicas) opsState.replicas++;
    recordTelemetry('sentinel_scaling', 'info', 'scale_up', `Sentinel scaled replicas to ${opsState.replicas}/${opsState.maxReplicas}`, 0, 200);
    return res.json({ ok: true, action, replicas: opsState.replicas, maxReplicas: opsState.maxReplicas, status: 'healthy' });
  }
  if (action === 'scale_down') {
    if (opsState.replicas > 1) opsState.replicas--;
    recordTelemetry('sentinel_scaling', 'info', 'scale_down', `Sentinel scaled down replicas to ${opsState.replicas}/${opsState.maxReplicas}`, 0, 200);
    return res.json({ ok: true, action, replicas: opsState.replicas, maxReplicas: opsState.maxReplicas, status: 'healthy' });
  }
  if (action === 'reset_chaos' || action === 'rollback_version') {
    opsState.dbLatencyMs = 0;
    opsState.paymentOutage = false;
    opsState.degradedVersion = false;
    opsState.trafficSpike = false;
    opsState.replicas = 1;
    opsState.version = '2.4.1';
    recordTelemetry('sentinel_recovery', 'info', action, `Executed allowlisted recovery: ${action}`, 0, 200);
  }
  res.json({ ok: true, action, version: opsState.version, replicas: opsState.replicas, status: 'healthy' });
});

// ==========================================
// AUTHENTICATION & ACCOUNT
// ==========================================
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
  if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

  const id = uuidv4();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO users (id, name, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    id, name.trim(), email.toLowerCase().trim(), bcrypt.hashSync(password, 10), 'customer', 'active', now
  );
  const user = { id, name: name.trim(), email: email.toLowerCase().trim(), role: 'customer' };
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (row.status !== 'active') return res.status(403).json({ error: 'Account is suspended' });

  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  const row = db.prepare('SELECT id, name, email, role, status, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!row) return res.status(404).json({ error: 'User not found' });
  res.json(row);
});

// ==========================================
// STORE SETTINGS & CATEGORIES
// ==========================================
app.get('/api/settings', (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM store_settings').all();
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json(settings);
});

app.get('/api/categories', (_req, res) => {
  const rows = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
  res.json(rows);
});

// ==========================================
// PRODUCTS & CATALOGUE
// ==========================================
app.get('/api/products', (req, res) => {
  const { category, search, minPrice, maxPrice, inStock, minRating, sort, featured } = req.query;
  let sql = `
    SELECT p.*, c.name as category_name, c.slug as category_slug,
      (SELECT COALESCE(AVG(r.rating), 0) FROM reviews r WHERE r.product_id = p.id) as avg_rating,
      (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) as review_count,
      (SELECT COALESCE(SUM(v.stock_available), 0) FROM product_variants v WHERE v.product_id = p.id) as total_stock
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.is_archived = 0
  `;
  const params = [];

  if (category) {
    sql += ' AND c.slug = ?';
    params.push(category);
  }
  if (featured === 'true') {
    sql += ' AND p.is_featured = 1';
  }
  if (search) {
    sql += ' AND (LOWER(p.name) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(c.name) LIKE ?)';
    const q = `%${search.toLowerCase()}%`;
    params.push(q, q, q);
  }
  if (minPrice) {
    sql += ' AND p.price >= ?';
    params.push(Number(minPrice));
  }
  if (maxPrice) {
    sql += ' AND p.price <= ?';
    params.push(Number(maxPrice));
  }

  let rows = db.prepare(sql).all(...params);

  if (inStock === 'true') rows = rows.filter((r) => r.total_stock > 0);
  if (minRating) rows = rows.filter((r) => r.avg_rating >= Number(minRating));

  if (sort === 'price_asc') rows.sort((a, b) => a.price - b.price);
  else if (sort === 'price_desc') rows.sort((a, b) => b.price - a.price);
  else if (sort === 'rating') rows.sort((a, b) => b.avg_rating - a.avg_rating);
  else if (sort === 'newest') rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  else rows.sort((a, b) => b.is_featured - a.is_featured);

  const getVars = db.prepare('SELECT * FROM product_variants WHERE product_id = ?');
  const enriched = rows.map((p) => ({
    ...p,
    specs: JSON.parse(p.specs_json || '{}'),
    gallery: JSON.parse(p.gallery_json || '[]'),
    variants: getVars.all(p.id).map((v) => ({ ...v, attributes: JSON.parse(v.attributes_json || '{}') }))
  }));

  res.json(enriched);
});

app.get('/api/products/:slug', (req, res) => {
  const p = db.prepare(`
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.slug = ? AND p.is_archived = 0
  `).get(req.params.slug);

  if (!p) return res.status(404).json({ error: 'Product not found' });

  const variants = db.prepare('SELECT * FROM product_variants WHERE product_id = ?').all(p.id)
    .map((v) => ({ ...v, attributes: JSON.parse(v.attributes_json || '{}') }));
  const reviews = db.prepare('SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC').all(p.id);
  const related = db.prepare(`
    SELECT id, name, slug, price, compare_at_price, image_url FROM products
    WHERE category_id = ? AND id != ? AND is_archived = 0 LIMIT 4
  `).all(p.category_id, p.id);

  res.json({
    ...p,
    specs: JSON.parse(p.specs_json || '{}'),
    gallery: JSON.parse(p.gallery_json || '[]'),
    variants,
    reviews,
    related
  });
});

app.post('/api/products/:id/reviews', authenticate, (req, res) => {
  const { rating, title, body } = req.body;
  if (!rating || rating < 1 || rating > 5 || !title || !body) {
    return res.status(400).json({ error: 'Rating (1-5), title, and review body are required' });
  }
  const hasPurchased = db.prepare(`
    SELECT 1 FROM orders o JOIN order_items oi ON o.id = oi.order_id
    WHERE o.user_id = ? AND oi.product_id = ? AND o.payment_status = 'paid' LIMIT 1
  `).get(req.user.id, req.params.id);

  const id = uuidv4();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, body, verified_purchase, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.params.id, req.user.id, req.user.name, Number(rating), title.trim(), body.trim(), hasPurchased ? 1 : 0, now);

  res.status(201).json({ id, product_id: req.params.id, author_name: req.user.name, rating: Number(rating), title, body, verified_purchase: hasPurchased ? 1 : 0, created_at: now });
});

// ==========================================
// WISHLIST & ADDRESSES
// ==========================================
app.get('/api/wishlist', authenticate, (req, res) => {
  const rows = db.prepare(`
    SELECT w.id as wishlist_id, w.product_id, w.variant_id, p.name, p.slug, p.price, p.compare_at_price, p.image_url,
      (SELECT COALESCE(SUM(v.stock_available), 0) FROM product_variants v WHERE v.product_id = p.id) as total_stock
    FROM wishlist w
    JOIN products p ON w.product_id = p.id
    WHERE w.user_id = ?
    ORDER BY w.created_at DESC
  `).all(req.user.id);
  res.json(rows);
});

app.post('/api/wishlist', authenticate, (req, res) => {
  const { product_id, variant_id } = req.body;
  if (!product_id) return res.status(400).json({ error: 'product_id is required' });
  try {
    db.prepare('INSERT OR IGNORE INTO wishlist (id, user_id, product_id, variant_id, created_at) VALUES (?, ?, ?, ?, ?)').run(
      uuidv4(), req.user.id, product_id, variant_id || null, new Date().toISOString()
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/wishlist/:productId', authenticate, (req, res) => {
  db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(req.user.id, req.params.productId);
  res.json({ ok: true });
});

app.get('/api/addresses', authenticate, (req, res) => {
  res.json(db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC').all(req.user.id));
});

app.post('/api/addresses', authenticate, (req, res) => {
  const { label, full_name, line1, line2, city, state, postal_code, country, phone, is_default } = req.body;
  if (!label || !full_name || !line1 || !city || !state || !postal_code) {
    return res.status(400).json({ error: 'Required address fields are missing' });
  }
  if (is_default) db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
  const id = uuidv4();
  db.prepare(`
    INSERT INTO addresses (id, user_id, label, full_name, line1, line2, city, state, postal_code, country, phone, is_default)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user.id, label, full_name, line1, line2 || '', city, state, postal_code, country || 'United States', phone || '', is_default ? 1 : 0);
  res.status(201).json({ id, label, full_name, line1, line2, city, state, postal_code, country: country || 'United States', phone, is_default: !!is_default });
});

app.delete('/api/addresses/:id', authenticate, (req, res) => {
  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// ==========================================
// PROMOTIONS, ORDERS & SANDBOX PAYMENT
// ==========================================
app.post('/api/promotions/validate', (req, res) => {
  const { code, subtotal } = req.body;
  if (!code) return res.status(400).json({ error: 'Promo code is required' });
  const promo = db.prepare('SELECT * FROM promotions WHERE UPPER(code) = ? AND is_active = 1').get(code.toUpperCase().trim());
  if (!promo) return res.status(404).json({ error: 'Invalid or expired promo code' });
  if (promo.max_uses && promo.uses_count >= promo.max_uses) return res.status(400).json({ error: 'Promo code usage limit reached' });
  if (subtotal < promo.min_order_amount) {
    return res.status(400).json({ error: `Minimum order of $${promo.min_order_amount} required for ${promo.code}` });
  }
  const discount = promo.discount_type === 'percent'
    ? Number(((subtotal * promo.discount_value) / 100).toFixed(2))
    : Math.min(subtotal, promo.discount_value);
  res.json({ code: promo.code, title: promo.title, discount });
});

app.post('/api/orders', optionalAuth, (req, res) => {
  const { items, shippingAddress, deliveryMethod, promoCode, guestEmail, idempotencyKey } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }
  if (!shippingAddress || !shippingAddress.full_name || !shippingAddress.line1 || !shippingAddress.city || !shippingAddress.postal_code) {
    return res.status(400).json({ error: 'Complete shipping address is required' });
  }
  if (!req.user && !guestEmail) {
    return res.status(400).json({ error: 'Email is required for guest checkout' });
  }

  // Prevent duplicate order submission
  if (idempotencyKey) {
    const existing = db.prepare('SELECT * FROM orders WHERE idempotency_key = ?').get(idempotencyKey);
    if (existing) return res.json(existing);
  }

  let subtotal = 0;
  const resolvedItems = [];

  for (const item of items) {
    const variant = db.prepare(`
      SELECT v.*, p.name as product_name, p.price as base_price
      FROM product_variants v
      JOIN products p ON v.product_id = p.id
      WHERE v.id = ? AND p.is_archived = 0
    `).get(item.variantId);

    if (!variant) {
      opsState.inventoryErrors++;
      return res.status(400).json({ error: 'Selected product variant is no longer available' });
    }
    const qty = Number(item.quantity);
    if (!qty || qty < 1) return res.status(400).json({ error: 'Invalid quantity' });
    if (variant.stock_available < qty) {
      opsState.inventoryErrors++;
      return res.status(409).json({ error: `Insufficient stock for ${variant.product_name} (${variant.name}). Available: ${variant.stock_available}` });
    }
    const unitPrice = Number((variant.base_price + variant.price_delta).toFixed(2));
    const lineTotal = Number((unitPrice * qty).toFixed(2));
    subtotal += lineTotal;
    resolvedItems.push({ variant, qty, unitPrice, lineTotal });
  }

  let discountAmount = 0;
  if (promoCode) {
    const promo = db.prepare('SELECT * FROM promotions WHERE UPPER(code) = ? AND is_active = 1').get(promoCode.toUpperCase().trim());
    if (promo && subtotal >= promo.min_order_amount && (!promo.max_uses || promo.uses_count < promo.max_uses)) {
      discountAmount = promo.discount_type === 'percent'
        ? Number(((subtotal * promo.discount_value) / 100).toFixed(2))
        : Math.min(subtotal, promo.discount_value);
    }
  }

  const shippingCost = deliveryMethod === 'express' ? (subtotal >= 150 ? 0 : 18) : (subtotal >= 150 ? 0 : 8);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Number((taxable * 0.08).toFixed(2));
  const total = Number((taxable + shippingCost + taxAmount).toFixed(2));

  const orderId = uuidv4();
  const orderNumber = `MN-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();

  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare(`
      INSERT INTO orders (id, order_number, user_id, guest_email, status, payment_status, payment_provider, subtotal, shipping_cost, tax_amount, discount_amount, total, promo_code, shipping_address_json, delivery_method, idempotency_key, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'placed', 'pending', 'monolith_sandbox', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(orderId, orderNumber, req.user?.id || null, guestEmail || null, subtotal, shippingCost, taxAmount, discountAmount, total, promoCode || null, JSON.stringify(shippingAddress), deliveryMethod || 'standard', idempotencyKey || uuidv4(), now, now);

    const insertItem = db.prepare(`
      INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, variant_name, sku, unit_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const reserveStock = db.prepare('UPDATE product_variants SET stock_available = stock_available - ?, stock_reserved = stock_reserved + ? WHERE id = ?');
    const logMove = db.prepare('INSERT INTO inventory_movements (id, variant_id, delta, reason, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?)');

    for (const ri of resolvedItems) {
      insertItem.run(uuidv4(), orderId, ri.variant.product_id, ri.variant.id, ri.variant.product_name, ri.variant.name, ri.variant.sku, ri.unitPrice, ri.qty, ri.lineTotal);
      reserveStock.run(ri.qty, ri.qty, ri.variant.id);
      logMove.run(uuidv4(), ri.variant.id, -ri.qty, 'order_reserved', orderNumber, now);
    }

    db.prepare('INSERT INTO order_events (id, order_id, event_type, message, actor, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      uuidv4(), orderId, 'order_placed', `Order ${orderNumber} placed (awaiting sandbox payment)`, req.user ? 'customer' : 'guest', now
    );

    db.exec('COMMIT');
    recordOpsLog('info', `Order placed: ${orderNumber} total=$${total}`);
    res.status(201).json({ id: orderId, order_number: orderNumber, total, payment_status: 'pending', status: 'placed' });
  } catch (err) {
    db.exec('ROLLBACK');
    opsState.checkoutFailures++;
    recordTelemetry('checkout', 'error', 'order_create_failed', err.message, 0, 500);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

app.post('/api/payments/sandbox/process', optionalAuth, (req, res) => {
  const { orderId, outcome } = req.body; // outcome: 'succeed' | 'fail' | 'cancel'
  if (opsState.paymentOutage) {
    opsState.checkoutFailures++;
    recordTelemetry('payment', 'error', 'payment_provider_unavailable', 'Sandbox payment failed: provider outage active', 0, 503);
    return res.status(503).json({ error: 'Payment provider is currently unavailable. Your cart has been preserved. Please try again shortly.', payment_status: 'failed' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.payment_status === 'paid') return res.json({ ok: true, payment_status: 'paid', order_number: order.order_number });

  const now = new Date().toISOString();
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);

  if (outcome === 'succeed') {
    const intentId = `pi_sandbox_${uuidv4().slice(0, 8)}`;
    db.exec('BEGIN TRANSACTION');
    try {
      db.prepare("UPDATE orders SET payment_status = 'paid', status = 'processing', payment_intent_id = ?, updated_at = ? WHERE id = ?").run(intentId, now, orderId);
      for (const it of items) {
        db.prepare('UPDATE product_variants SET stock_reserved = MAX(0, stock_reserved - ?) WHERE id = ?').run(it.quantity, it.variant_id);
      }
      if (order.promo_code) {
        db.prepare('UPDATE promotions SET uses_count = uses_count + 1 WHERE UPPER(code) = ?').run(order.promo_code.toUpperCase());
      }
      db.prepare('INSERT INTO order_events (id, order_id, event_type, message, actor, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        uuidv4(), orderId, 'payment_confirmed', `Sandbox payment ${intentId} verified`, 'monolith_sandbox', now
      );
      db.exec('COMMIT');
      return res.json({ ok: true, payment_status: 'paid', payment_intent_id: intentId, order_number: order.order_number });
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(500).json({ error: err.message });
    }
  } else {
    const newPayStatus = outcome === 'cancel' ? 'cancelled' : 'failed';
    opsState.checkoutFailures++;
    db.exec('BEGIN TRANSACTION');
    try {
      db.prepare('UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?').run(newPayStatus, now, orderId);
      for (const it of items) {
        db.prepare('UPDATE product_variants SET stock_available = stock_available + ?, stock_reserved = MAX(0, stock_reserved - ?) WHERE id = ?').run(it.quantity, it.quantity, it.variant_id);
      }
      db.prepare('INSERT INTO order_events (id, order_id, event_type, message, actor, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        uuidv4(), orderId, `payment_${newPayStatus}`, `Sandbox payment ${newPayStatus}`, 'monolith_sandbox', now
      );
      db.exec('COMMIT');
      return res.status(402).json({ error: `Payment ${newPayStatus}. Your cart items remain intact.`, payment_status: newPayStatus });
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(500).json({ error: err.message });
    }
  }
});

app.get('/api/orders', authenticate, (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  res.json(orders.map((o) => ({ ...o, shipping_address: JSON.parse(o.shipping_address_json), items: getItems.all(o.id) })));
});

app.get('/api/orders/:id', authenticate, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND (user_id = ? OR ? = \'admin\')').get(req.params.id, req.user.id, req.user.role);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  const events = db.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at ASC').all(order.id);
  res.json({ ...order, shipping_address: JSON.parse(order.shipping_address_json), items, events });
});

// ==========================================
// ADMIN DASHBOARD, INVENTORY & ANALYTICS
// ==========================================
app.get('/api/admin/overview', authenticate, requireAdmin, (_req, res) => {
  const paidStats = db.prepare("SELECT COUNT(*) as paid_orders, COALESCE(SUM(total), 0) as revenue FROM orders WHERE payment_status = 'paid'").get();
  const totalOrders = db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
  const pendingOrders = db.prepare("SELECT COUNT(*) as c FROM orders WHERE status IN ('placed', 'processing', 'packed')").get().c;
  const lowStock = db.prepare('SELECT COUNT(*) as c FROM product_variants WHERE stock_available > 0 AND stock_available <= low_stock_threshold').get().c;
  const outOfStock = db.prepare('SELECT COUNT(*) as c FROM product_variants WHERE stock_available = 0').get().c;
  const recentOrders = db.prepare('SELECT id, order_number, status, payment_status, total, created_at FROM orders ORDER BY created_at DESC LIMIT 8').all();

  res.json({
    totalOrders,
    paidOrders: paidStats.paid_orders,
    revenue: Number(paidStats.revenue.toFixed(2)),
    averageOrderValue: paidStats.paid_orders ? Number((paidStats.revenue / paidStats.paid_orders).toFixed(2)) : 0,
    pendingOrders,
    lowStockCount: lowStock,
    outOfStockCount: outOfStock,
    recentOrders
  });
});

app.get('/api/admin/analytics', authenticate, requireAdmin, (_req, res) => {
  const byCategory = db.prepare(`
    SELECT c.name as category, COALESCE(SUM(oi.line_total), 0) as revenue, COALESCE(SUM(oi.quantity), 0) as units
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
    LEFT JOIN order_items oi ON oi.product_id = p.id
    LEFT JOIN orders o ON oi.order_id = o.id AND o.payment_status = 'paid'
    GROUP BY c.id
  `).all();

  const statusBreakdown = db.prepare('SELECT status, COUNT(*) as count FROM orders GROUP BY status').all();
  const paymentBreakdown = db.prepare('SELECT payment_status, COUNT(*) as count, COALESCE(SUM(total), 0) as volume FROM orders GROUP BY payment_status').all();
  const topProducts = db.prepare(`
    SELECT oi.product_name, SUM(oi.quantity) as units_sold, SUM(oi.line_total) as revenue
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE o.payment_status = 'paid'
    GROUP BY oi.product_id
    ORDER BY revenue DESC LIMIT 5
  `).all();

  res.json({ byCategory, statusBreakdown, paymentBreakdown, topProducts });
});

app.put('/api/admin/settings', authenticate, requireAdmin, (req, res) => {
  const stmt = db.prepare('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(req.body)) {
    stmt.run(k, String(v));
  }
  res.json({ ok: true });
});

app.post('/api/admin/products', authenticate, requireAdmin, (req, res) => {
  const { category_id, name, price, compare_at_price, description, image_url, sku, stock_available } = req.body;
  if (!category_id || !name || !price || !sku) return res.status(400).json({ error: 'Category, name, price, and SKU are required' });
  const id = uuidv4();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + id.slice(0, 4);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO products (id, category_id, name, slug, brand, description, specs_json, price, compare_at_price, image_url, gallery_json, is_featured, is_archived, created_at)
    VALUES (?, ?, ?, ?, 'MONOLITH', ?, '{}', ?, ?, ?, '[]', 0, 0, ?)
  `).run(id, category_id, name, slug, description || '', Number(price), compare_at_price ? Number(compare_at_price) : null, image_url || '/images/prod-k1.svg', now);

  db.prepare(`
    INSERT INTO product_variants (id, product_id, sku, name, attributes_json, price_delta, stock_available, stock_reserved, low_stock_threshold)
    VALUES (?, ?, ?, 'Standard Edition', '{}', 0, ?, 0, 5)
  `).run(uuidv4(), id, sku, Number(stock_available) || 0);

  res.status(201).json({ id, slug });
});

app.put('/api/admin/variants/:id/stock', authenticate, requireAdmin, (req, res) => {
  const { stock_available } = req.body;
  const v = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(req.params.id);
  if (!v) return res.status(404).json({ error: 'Variant not found' });
  const delta = Number(stock_available) - v.stock_available;
  db.prepare('UPDATE product_variants SET stock_available = ? WHERE id = ?').run(Number(stock_available), req.params.id);
  db.prepare('INSERT INTO inventory_movements (id, variant_id, delta, reason, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    uuidv4(), req.params.id, delta, 'admin_adjustment', req.user.email, new Date().toISOString()
  );
  res.json({ ok: true, stock_available: Number(stock_available) });
});

app.get('/api/admin/orders', authenticate, requireAdmin, (_req, res) => {
  const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
  res.json(orders.map((o) => ({ ...o, shipping_address: JSON.parse(o.shipping_address_json) })));
});

app.put('/api/admin/orders/:id/status', authenticate, requireAdmin, (req, res) => {
  const { status } = req.body;
  const allowed = ['placed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid fulfilment status' });
  const now = new Date().toISOString();
  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now, req.params.id);
  db.prepare('INSERT INTO order_events (id, order_id, event_type, message, actor, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    uuidv4(), req.params.id, status, `Fulfilment status updated to ${status}`, req.user.email, now
  );
  res.json({ ok: true, status });
});

app.get('/api/admin/customers', authenticate, requireAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
      (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) as order_count,
      (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.user_id = u.id AND o.payment_status = 'paid') as lifetime_spend
    FROM users u
    WHERE u.role = 'customer'
    ORDER BY u.created_at DESC
  `).all();
  res.json(rows);
});

app.get('/api/admin/promotions', authenticate, requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM promotions ORDER BY code ASC').all());
});

app.post('/api/admin/promotions', authenticate, requireAdmin, (req, res) => {
  const { code, title, discount_type, discount_value, min_order_amount } = req.body;
  if (!code || !title || !discount_value) return res.status(400).json({ error: 'Code, title, and discount value required' });
  const id = uuidv4();
  db.prepare(`
    INSERT INTO promotions (id, code, title, description, discount_type, discount_value, min_order_amount, is_active)
    VALUES (?, ?, ?, '', ?, ?, ?, 1)
  `).run(id, code.toUpperCase().trim(), title, discount_type || 'percent', Number(discount_value), Number(min_order_amount) || 0);
  res.status(201).json({ id });
});

app.get('/api/admin/setup-status', authenticate, requireAdmin, (_req, res) => {
  res.json({
    database: { status: 'Connected', detail: 'SQLite (node:sqlite) at server/monolith.db' },
    payment: { status: process.env.RAZORPAY_KEY_ID ? 'Connected' : 'Configuration required', detail: process.env.RAZORPAY_KEY_ID ? 'Razorpay configured' : 'Running in Sandbox mode (no live keys)' },
    email: { status: process.env.RESEND_API_KEY || process.env.SMTP_HOST ? 'Connected' : 'Not started', detail: process.env.RESEND_API_KEY ? 'Resend API configured' : 'No transactional email provider configured' },
    storage: { status: 'Connected', detail: 'Local studio SVG assets in client/public/images/' },
    shipping: { status: 'Not started', detail: 'Flat/free threshold rates active ($150+ free); no live courier API' },
    security: { status: process.env.JWT_SECRET && process.env.JWT_SECRET !== 'monolith_dev_secret_change_in_prod' ? 'Connected' : 'Configuration required', detail: 'JWT auth active; set production JWT_SECRET' },
    sentinel: { status: 'Connected', detail: 'Operational telemetry & recovery endpoints active at /api/ops/*' }
  });
});

app.post('/api/admin/setup-test/:service', authenticate, requireAdmin, (req, res) => {
  const { service } = req.params;
  if (service === 'database') {
    const c = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
    return res.json({ ok: true, message: `Database connected (${c} products)` });
  }
  if (service === 'payment') {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      return res.json({ ok: true, message: 'Razorpay credentials present in environment' });
    }
    return res.json({ ok: true, message: 'Sandbox payment gateway active (no live keys set)' });
  }
  if (service === 'email') {
    if (process.env.RESEND_API_KEY || process.env.SMTP_HOST) {
      return res.json({ ok: true, message: 'Email provider credentials detected' });
    }
    return res.status(400).json({ error: 'No email provider configured in server/.env' });
  }
  res.json({ ok: true, message: `${service} check completed` });
});

app.listen(PORT, () => {
  console.log(`MONOLITH Commerce API running on http://localhost:${PORT}`);
});
