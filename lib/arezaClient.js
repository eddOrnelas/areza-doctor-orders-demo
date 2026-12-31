'use strict';

const DEFAULT_BASE =
  'https://areza-backend-sscgh.ondigitalocean.app/api/partner/v1';

/** @typedef {{ id: string, name: string, sku?: string, partnerPrice: number, currency?: string, packaging?: { id: string, label: string, unitsPerPack?: number }[], description?: string }} CatalogProduct */

const DEMO_CATALOG = [
  {
    id: 'demo-prod-001',
    sku: 'ARZ-VITD-2000',
    name: 'Vitamin D3 2000 IU',
    partnerPrice: 12.5,
    currency: 'USD',
    packaging: [
      { id: 'bottle-60', label: 'Bottle 60 capsules', unitsPerPack: 60 },
      { id: 'bottle-120', label: 'Bottle 120 capsules', unitsPerPack: 120 },
    ],
    description: 'Supplement — use as directed by a physician.',
  },
  {
    id: 'demo-prod-002',
    sku: 'ARZ-OMEGA-1000',
    name: 'Omega 3 1000 mg',
    partnerPrice: 18.0,
    currency: 'USD',
    packaging: [
      { id: 'bottle-30', label: 'Bottle 30 softgels', unitsPerPack: 30 },
      { id: 'bottle-90', label: 'Bottle 90 softgels', unitsPerPack: 90 },
    ],
    description: 'Essential fatty acids.',
  },
  {
    id: 'demo-prod-003',
    sku: 'ARZ-MULTI-PRE',
    name: 'Prenatal multivitamin',
    partnerPrice: 22.75,
    currency: 'USD',
    packaging: [{ id: 'bottle-90', label: 'Bottle 90 tablets', unitsPerPack: 90 }],
    description: 'Formulation for pregnancy and breastfeeding.',
  },
  {
    id: 'demo-prod-004',
    sku: 'ARZ-PROB-10',
    name: 'Probiotic 10 strains',
    partnerPrice: 27.4,
    currency: 'USD',
    packaging: [
      { id: 'box-30', label: 'Box 30 sachets', unitsPerPack: 30 },
      { id: 'box-60', label: 'Box 60 sachets', unitsPerPack: 60 },
    ],
    description: 'Digestive health.',
  },
  {
    id: 'demo-prod-005',
    sku: 'ARZ-MELA-3',
    name: 'Melatonin 3 mg',
    partnerPrice: 9.95,
    currency: 'USD',
    packaging: [{ id: 'bottle-60', label: 'Bottle 60 tablets', unitsPerPack: 60 }],
    description: 'Sleep cycle support.',
  },
];

function useDemoCatalog(apiKey) {
  if (!apiKey || apiKey === 'dummy' || apiKey.startsWith('dummy_') || apiKey === 'your_partner_api_key_from_areza') {
    return true;
  }
  return process.env.AREZA_DEMO_CATALOG === '1';
}

/**
 * @param {Record<string, unknown>} raw
 */
function normalizeCustomer(raw) {
  const id = String(raw.id ?? raw._id ?? raw.customerId ?? '');
  return {
    id,
    firstName: String(raw.firstName ?? raw.first_name ?? '').trim(),
    lastName: String(raw.lastName ?? raw.last_name ?? '').trim(),
    email: String(raw.email ?? '').trim(),
    phone: String(raw.phone ?? raw.phoneNumber ?? '').trim(),
    dateOfBirth: String(raw.dateOfBirth ?? raw.date_of_birth ?? '').trim(),
    notes: String(raw.notes ?? raw.clinicalNotes ?? '').trim(),
    createdAt:
      raw.createdAt != null
        ? String(raw.createdAt)
        : raw.created_at != null
          ? String(raw.created_at)
          : undefined,
  };
}

/**
 * @param {unknown} body
 * @returns {ReturnType<typeof normalizeCustomer>[]}
 */
function extractCustomers(body) {
  if (Array.isArray(body)) {
    return body.map((item) =>
      normalizeCustomer(/** @type {Record<string, unknown>} */ (item))
    );
  }
  if (body && typeof body === 'object') {
    const obj = /** @type {Record<string, unknown>} */ (body);
    const list =
      obj.customers ??
      obj.items ??
      obj.data ??
      (obj.data && typeof obj.data === 'object'
        ? /** @type {Record<string, unknown>} */ (obj.data).customers
        : undefined);
    if (Array.isArray(list)) {
      return list.map((item) =>
        normalizeCustomer(/** @type {Record<string, unknown>} */ (item))
      );
    }
    if (obj.customer && typeof obj.customer === 'object') {
      return [normalizeCustomer(/** @type {Record<string, unknown>} */ (obj.customer))];
    }
    if (obj.id != null || obj.customerId != null) {
      return [normalizeCustomer(obj)];
    }
  }
  return [];
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function toNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

/**
 * @param {Record<string, unknown>} raw
 * @returns {CatalogProduct}
 */
function normalizeProduct(raw) {
  const id = String(raw.id ?? raw._id ?? raw.productId ?? raw.sku ?? '');
  const packaging = Array.isArray(raw.packaging)
    ? raw.packaging.map((p) => {
        const pack = /** @type {Record<string, unknown>} */ (p);
        return {
          id: String(pack.id ?? pack.packagingId ?? pack.sku ?? pack.label ?? 'default'),
          label: String(pack.label ?? pack.name ?? 'Standard packaging'),
          unitsPerPack: pack.unitsPerPack != null ? toNumber(pack.unitsPerPack) : undefined,
        };
      })
    : undefined;

  return {
    id,
    sku: raw.sku != null ? String(raw.sku) : undefined,
    name: String(raw.name ?? raw.title ?? raw.productName ?? 'Product'),
    partnerPrice: toNumber(
      raw.partnerPrice ?? raw.partner_price ?? raw.price ?? raw.unitPrice
    ),
    currency: raw.currency != null ? String(raw.currency) : 'USD',
    packaging:
      packaging && packaging.length > 0
        ? packaging
        : [{ id: 'default', label: 'Standard packaging' }],
    description: raw.description != null ? String(raw.description) : undefined,
  };
}

/**
 * @param {unknown} body
 * @returns {CatalogProduct[]}
 */
function extractProducts(body) {
  if (Array.isArray(body)) {
    return body.map((item) => normalizeProduct(/** @type {Record<string, unknown>} */ (item)));
  }
  if (body && typeof body === 'object') {
    const obj = /** @type {Record<string, unknown>} */ (body);
    const list =
      obj.products ??
      obj.items ??
      obj.data ??
      (obj.data && typeof obj.data === 'object'
        ? /** @type {Record<string, unknown>} */ (obj.data).products
        : undefined);
    if (Array.isArray(list)) {
      return list.map((item) =>
        normalizeProduct(/** @type {Record<string, unknown>} */ (item))
      );
    }
  }
  return [];
}

/**
 * @param {import('./store.js').LocalOrder} order
 * @param {unknown} body
 */
function mergeOrderFromApi(order, body) {
  if (!body || typeof body !== 'object') return order;
  const obj = /** @type {Record<string, unknown>} */ (body);
  const data =
    obj.order && typeof obj.order === 'object'
      ? /** @type {Record<string, unknown>} */ (obj.order)
      : obj.data && typeof obj.data === 'object'
        ? /** @type {Record<string, unknown>} */ (obj.data)
        : obj;

  const id = data.id ?? data.orderId ?? data._id;
  if (id != null) order.arezaOrderId = String(id);
  const status = data.status ?? data.orderStatus;
  if (status != null) order.status = String(status);
  const total = data.total ?? data.partnerTotal ?? data.amountTotal;
  if (total != null) order.partnerTotal = toNumber(total);
  const checkout =
    data.checkoutUrl ??
    data.checkout_url ??
    data.paymentUrl ??
    data.stripeCheckoutUrl ??
    (data.stripe && typeof data.stripe === 'object'
      ? /** @type {Record<string, unknown>} */ (data.stripe).checkoutUrl
      : undefined);
  if (checkout != null) order.checkoutUrl = String(checkout);
  return order;
}

function createArezaClient(config) {
  const baseUrl = (config.baseUrl || DEFAULT_BASE).replace(/\/$/, '');
  const apiKey = config.apiKey || '';

  /**
   * @param {string} path
   * @param {{ method?: string, query?: Record<string, string | number | undefined>, body?: unknown }} [opts]
   */
  async function request(path, opts = {}) {
    const url = new URL(`${baseUrl}${path.startsWith('/') ? path : `/${path}`}`);
    if (opts.query) {
      for (const [k, v] of Object.entries(opts.query)) {
        if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
      }
    }

    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const init = {
      method: opts.method || 'GET',
      headers,
    };
    if (opts.body !== undefined) {
      init.body = JSON.stringify(opts.body);
    }

    const res = await fetch(url.toString(), init);
    const text = await res.text();
    /** @type {unknown} */
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = { raw: text };
      }
    }

    const errObj =
      json && typeof json === 'object'
        ? /** @type {Record<string, unknown>} */ (json)
        : {};
    const message =
      (errObj.error && String(errObj.error)) ||
      (errObj.msg && String(errObj.msg)) ||
      (errObj.message && String(errObj.message)) ||
      res.statusText;

    return {
      ok: res.ok,
      status: res.status,
      json,
      message,
    };
  }

  return {
    /**
     * @param {{ q?: string, limit?: number }} params
     */
    async searchCatalog(params = {}) {
      const q = (params.q || '').trim().toLowerCase();
      const limit = params.limit ?? 20;

      if (useDemoCatalog(apiKey)) {
        const filtered = DEMO_CATALOG.filter((p) => {
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            (p.sku && p.sku.toLowerCase().includes(q)) ||
            p.id.toLowerCase().includes(q)
          );
        }).slice(0, limit);
        return { source: 'demo', products: filtered };
      }

      const res = await request('/catalog/products', {
        query: { q: params.q, limit, search: params.q },
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          return {
            source: 'demo-fallback',
            products: DEMO_CATALOG.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(
              0,
              limit
            ),
            warning: res.message,
          };
        }
        const err = new Error(res.message || 'Catalog request failed');
        err.status = res.status;
        throw err;
      }

      return {
        source: 'api',
        products: extractProducts(res.json).slice(0, limit),
      };
    },

    /**
     * @param {{ q?: string, limit?: number }} [params]
     */
    async listCustomers(params = {}) {
      const limit = params.limit ?? 100;

      if (useDemoCatalog(apiKey)) {
        return { source: 'demo', customers: [] };
      }

      const res = await request('/customers', {
        query: { limit, q: params.q, search: params.q },
      });
      if (!res.ok) {
        const err = new Error(res.message || 'Customers list failed');
        err.status = res.status;
        throw err;
      }
      return { source: 'api', customers: extractCustomers(res.json).slice(0, limit) };
    },

    /**
     * @param {string} customerId
     */
    async getCustomer(customerId) {
      if (useDemoCatalog(apiKey)) {
        return { source: 'demo', customer: null };
      }
      const res = await request(`/customers/${encodeURIComponent(customerId)}`);
      if (!res.ok) {
        const err = new Error(res.message || 'Customer fetch failed');
        err.status = res.status;
        throw err;
      }
      const list = extractCustomers(res.json);
      const customer = list[0] || null;
      if (!customer?.id) {
        const err = new Error('Customer not found');
        err.status = 404;
        throw err;
      }
      return { source: 'api', customer };
    },

    /**
     * @param {Record<string, unknown>} input
     */
    async createCustomer(input) {
      const body = {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        dateOfBirth: input.dateOfBirth,
        notes: input.notes,
      };

      if (useDemoCatalog(apiKey)) {
        const err = new Error('Customers API is not used in demo mode');
        err.status = 400;
        throw err;
      }

      const res = await request('/customers', { method: 'POST', body });
      if (!res.ok) {
        const err = new Error(res.message || 'Customer create failed');
        err.status = res.status;
        err.body = res.json;
        throw err;
      }
      const list = extractCustomers(res.json);
      const customer = list[0];
      if (!customer?.id) {
        const err = new Error('Invalid customer response from Partner API');
        err.status = 502;
        throw err;
      }
      return { source: 'api', customer };
    },

    /**
     * @param {string} customerId
     * @param {Record<string, unknown>} patch
     */
    async updateCustomer(customerId, patch) {
      const body = { ...patch };

      if (useDemoCatalog(apiKey)) {
        const err = new Error('Customers API is not used in demo mode');
        err.status = 400;
        throw err;
      }

      const res = await request(`/customers/${encodeURIComponent(customerId)}`, {
        method: 'PATCH',
        body,
      });
      if (!res.ok) {
        const err = new Error(res.message || 'Customer update failed');
        err.status = res.status;
        err.body = res.json;
        throw err;
      }
      const list = extractCustomers(res.json);
      const customer = list[0];
      if (!customer?.id) {
        const err = new Error('Invalid customer response from Partner API');
        err.status = 502;
        throw err;
      }
      return { source: 'api', customer };
    },

    async listOrders() {
      if (useDemoCatalog(apiKey)) {
        return { source: 'demo', orders: [] };
      }
      const res = await request('/orders');
      if (!res.ok) {
        const err = new Error(res.message || 'Orders list failed');
        err.status = res.status;
        throw err;
      }
      const obj = res.json && typeof res.json === 'object' ? res.json : {};
      const list =
        /** @type {unknown[]} */ (
          /** @type {Record<string, unknown>} */ (obj).orders ??
            /** @type {Record<string, unknown>} */ (obj).data ??
            []
        ) || [];
      return { source: 'api', orders: list };
    },

    /**
     * @param {string} orderId
     */
    async getOrder(orderId) {
      if (useDemoCatalog(apiKey)) {
        return { source: 'demo', order: null };
      }
      const res = await request(`/orders/${encodeURIComponent(orderId)}`);
      if (!res.ok) {
        const err = new Error(res.message || 'Order fetch failed');
        err.status = res.status;
        throw err;
      }
      const obj = res.json && typeof res.json === 'object' ? res.json : {};
      const order =
        /** @type {Record<string, unknown>} */ (obj).order ?? obj;
      return { source: 'api', order };
    },

    /**
     * Create partner order; patient is sent as `customer`.
     * @param {import('./store.js').CreateOrderPayload} payload
     * @param {import('./store.js').LocalOrder} localShell
     */
    async createOrder(payload, localShell) {
      const items = payload.items.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
        packagingId: line.packagingId,
        sku: line.sku,
      }));

      const body = {
        customerId: payload.customerId || payload.patientId,
        items,
        notes: payload.diagnosisNotes,
        clinicalNotes: payload.diagnosisNotes,
        metadata: {
          demoPatientId: payload.patientId,
          source: 'areza-doctor-orders-demo',
          ...payload.metadata,
        },
      };

      if (useDemoCatalog(apiKey)) {
        body.customer = payload.customer;
        const partnerTotal = payload.items.reduce(
          (sum, line) => sum + line.partnerPrice * line.quantity,
          0
        );
        localShell.arezaOrderId = `demo-${localShell.id}`;
        localShell.status = 'pending_payment';
        localShell.partnerTotal = Math.round(partnerTotal * 100) / 100;
        localShell.checkoutUrl = null;
        return { source: 'demo', order: localShell };
      }

      const res = await request('/orders', { method: 'POST', body });
      if (!res.ok) {
        const err = new Error(res.message || 'Order create failed');
        err.status = res.status;
        err.body = res.json;
        throw err;
      }
      mergeOrderFromApi(localShell, res.json);
      return { source: 'api', order: localShell, raw: res.json };
    },

    async healthCheck() {
      const started = Date.now();
      if (useDemoCatalog(apiKey)) {
        return {
          ok: true,
          mode: 'demo-catalog',
          latencyMs: Date.now() - started,
          message: 'Using demo catalog (no live API key configured).',
        };
      }
      try {
        const res = await request('/catalog/products', { query: { limit: 1 } });
        return {
          ok: res.ok,
          mode: 'live',
          status: res.status,
          latencyMs: Date.now() - started,
          message: res.ok ? 'Partner API reachable' : res.message,
        };
      } catch (e) {
        return {
          ok: false,
          mode: 'live',
          latencyMs: Date.now() - started,
          message: e instanceof Error ? e.message : 'Health check failed',
        };
      }
    },
  };
}

module.exports = {
  createArezaClient,
  DEMO_CATALOG,
  useDemoCatalog,
};