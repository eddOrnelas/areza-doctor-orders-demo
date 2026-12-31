'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');

const { createArezaClient, useDemoCatalog } = require('./lib/arezaClient');
const store = require('./lib/store');
const auth = require('./lib/auth');

const partnerApiKey = process.env.AREZA_PARTNER_API_KEY || 'dummy';
const demoMode = useDemoCatalog(partnerApiKey);
store.setUseLocalPatients(demoMode);

const PORT = Number(process.env.PORT) || 3847;
const PUBLIC_APP_URL = (process.env.PUBLIC_APP_URL || `http://localhost:${PORT}`).replace(
  /\/$/,
  ''
);

const credentials = auth.loadCredentials(process.env);
const areza = createArezaClient({
  apiKey: partnerApiKey,
  baseUrl: process.env.AREZA_API_BASE_URL,
});

/**
 * @param {import('./lib/store.js').Patient} p
 */
function patientFromCustomer(p) {
  return p;
}

async function listPatientsForApp() {
  if (demoMode) {
    return { patients: store.listPatients(), source: 'local' };
  }
  const result = await areza.listCustomers({ limit: 200 });
  return { patients: result.customers, source: result.source };
}

/**
 * @param {string} id
 */
async function getPatientForApp(id) {
  if (demoMode) {
    const patient = store.getPatient(id);
    return patient ? { patient, source: 'local' } : null;
  }
  const result = await areza.getCustomer(id);
  return { patient: result.customer, source: result.source };
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(
  session({
    name: 'areza_doctor_demo',
    secret: process.env.SESSION_SECRET || 'dev-only-session-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000,
    },
  })
);

app.use(express.static(path.join(__dirname, 'public'), { index: false }));

// ——— Auth ———
app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username || '');
  const password = String(req.body?.password || '');

  if (auth.verifyLogin(credentials.admin, username, password)) {
    req.session.user = { username: credentials.admin.username, role: 'admin', isAdmin: true };
    return res.json({ ok: true, user: req.session.user });
  }
  if (auth.verifyLogin(credentials.clinic, username, password)) {
    req.session.user = {
      username: credentials.clinic.username,
      role: 'clinic',
      isAdmin: false,
    };
    return res.json({ ok: true, user: req.session.user });
  }
  return res.status(401).json({ error: 'Incorrect username or password' });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session?.user) return res.status(401).json({ error: 'Not authenticated' });
  return res.json({ user: req.session.user });
});

// ——— Patients (Partner API customers, local seed in demo mode) ———
app.get('/api/patients', auth.requireSession, async (_req, res) => {
  try {
    const { patients, source } = await listPatientsForApp();
    res.json({ patients, source });
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.post('/api/patients', auth.requireSession, async (req, res) => {
  try {
    const body = req.body || {};
    if (demoMode) {
      const patient = store.addPatient(body);
      return res.status(201).json({ patient, source: 'local' });
    }
    const created = await areza.createCustomer(body);
    return res.status(201).json({ patient: patientFromCustomer(created.customer), source: created.source });
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.patch('/api/patients/:id', auth.requireSession, async (req, res) => {
  try {
    const id = req.params.id;
    const body = req.body || {};
    if (demoMode) {
      const patient = store.updatePatient(id, body);
      return res.json({ patient, source: 'local' });
    }
    const updated = await areza.updateCustomer(id, body);
    return res.json({ patient: patientFromCustomer(updated.customer), source: updated.source });
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.get('/api/patients/:id', auth.requireSession, async (req, res) => {
  try {
    const found = await getPatientForApp(req.params.id);
    if (!found) return res.status(404).json({ error: 'Patient not found' });
    return res.json({ patient: found.patient, source: found.source });
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.get('/api/patients/:id/orders', auth.requireSession, async (req, res) => {
  try {
    const found = await getPatientForApp(req.params.id);
    if (!found) return res.status(404).json({ error: 'Patient not found' });
    return res.json({ orders: store.listOrdersForPatient(found.patient.id) });
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ——— Catalog ———
app.get('/api/catalog/search', auth.requireSession, async (req, res) => {
  try {
    const q = String(req.query.q || '');
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    const result = await areza.searchCatalog({ q, limit });
    res.json(result);
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ——— Orders ———
app.get('/api/orders', auth.requireSession, (_req, res) => {
  res.json({ orders: store.listOrders() });
});

app.get('/api/orders/:id', auth.requireSession, (req, res) => {
  const order = store.getOrder(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  return res.json({ order });
});

app.post('/api/orders', auth.requireSession, async (req, res) => {
  try {
    const body = req.body || {};
    const patientId = String(body.patientId || '');
    const diagnosisNotes = String(body.diagnosisNotes || '');
    const items = Array.isArray(body.items) ? body.items : [];

    const normalizedItems = items.map((line) => ({
      productId: String(line.productId),
      productName: String(line.productName || ''),
      sku: line.sku ? String(line.sku) : undefined,
      packagingId: String(line.packagingId || 'default'),
      packagingLabel: String(line.packagingLabel || 'Standard packaging'),
      quantity: Math.max(1, Number(line.quantity) || 1),
      partnerPrice: Number(line.partnerPrice) || 0,
    }));

    const found = await getPatientForApp(patientId);
    if (!found) {
      return res.status(404).json({ error: 'Patient not found' });
    }
    const patient = found.patient;

    const localOrder = store.buildLocalOrder({
      patientId,
      patient,
      diagnosisNotes,
      items: normalizedItems,
      createdBy: req.session.user.username,
    });

    const payload = {
      patientId,
      customerId: patient.id,
      diagnosisNotes,
      items: normalizedItems,
      metadata: {
        returnUrl: `${PUBLIC_APP_URL}/checkout/return`,
      },
    };

    if (demoMode) {
      payload.customer = {
        ...store.patientAsCustomer(patient),
        notes: diagnosisNotes,
      };
    }

    try {
      const created = await areza.createOrder(payload, localOrder);
      localOrder.status = localOrder.status === 'draft' ? 'submitted' : localOrder.status;
      localOrder.updatedAt = new Date().toISOString();
      store.saveOrder(localOrder);
      return res.status(201).json({
        order: localOrder,
        areza: { source: created.source },
        checkoutUrl: localOrder.checkoutUrl,
      });
    } catch (apiErr) {
      localOrder.status = 'api_error';
      localOrder.updatedAt = new Date().toISOString();
      store.saveOrder(localOrder);
      const err = /** @type {Error & { status?: number, body?: unknown }} */ (apiErr);
      return res.status(err.status || 502).json({
        error: err.message,
        order: localOrder,
        details: err.body,
      });
    }
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.post('/api/orders/:id/refresh', auth.requireSession, async (req, res) => {
  const order = store.getOrder(req.params.id);
  if (!order?.arezaOrderId) {
    return res.status(400).json({ error: 'Order has no Areza ID' });
  }
  try {
    const remote = await areza.getOrder(order.arezaOrderId);
    if (remote.order && typeof remote.order === 'object') {
      const o = /** @type {Record<string, unknown>} */ (remote.order);
      if (o.status != null) order.status = String(o.status);
      if (o.checkoutUrl != null) order.checkoutUrl = String(o.checkoutUrl);
      order.updatedAt = new Date().toISOString();
      store.saveOrder(order);
    }
    return res.json({ order, remote });
  } catch (e) {
    const err = /** @type {Error & { status?: number }} */ (e);
    return res.status(err.status || 500).json({ error: err.message });
  }
});

// Stripe / checkout return (browser redirect from Areza payment link)
app.get('/checkout/return', auth.requireSession, (req, res) => {
  const orderId = String(req.query.orderId || req.query.order || '');
  if (orderId) {
    const order = store.getOrder(orderId);
    if (order) {
      order.status = 'payment_returned';
      order.updatedAt = new Date().toISOString();
      store.saveOrder(order);
    }
  }
  res.redirect(`/app#order/${encodeURIComponent(orderId || '')}`);
});

// ——— Admin ———
app.get('/api/admin/summary', auth.requireSession, auth.requireAdmin, async (_req, res) => {
  const orders = store.listOrders();
  let patientCount = 0;
  try {
    const { patients } = await listPatientsForApp();
    patientCount = patients.length;
  } catch {
    patientCount = demoMode ? store.listPatients().length : 0;
  }
  const health = await areza.healthCheck();
  res.json({
    counts: {
      patients: patientCount,
      orders: orders.length,
    },
    patientsSource: demoMode ? 'local' : 'partner-api',
    health,
    recentOrders: orders.slice(0, 15),
  });
});

app.get('/api/admin/health', auth.requireSession, auth.requireAdmin, async (_req, res) => {
  const health = await areza.healthCheck();
  res.json(health);
});

// SPA shell routes
const sendApp = (_req, res) => res.sendFile(path.join(__dirname, 'public', 'app.html'));
const sendLogin = (_req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html'));

app.get('/', sendLogin);
app.get('/login', sendLogin);
app.get('/app', sendApp);
app.get('/admin', sendApp);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Areza Doctor Orders demo listening on http://localhost:${PORT}`);
});