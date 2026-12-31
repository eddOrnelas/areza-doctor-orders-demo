'use strict';

import { api, showLoading, toast, formatMoney } from './api.js';
import { escapeHtml } from './util.js';

let recetaLines = [];
let selectedProduct = null;
let searchTimer = null;

function recalcTotal() {
  const total = recetaLines.reduce((s, l) => s + l.partnerPrice * l.quantity, 0);
  const el = document.getElementById('rx-total');
  const btn = document.getElementById('rx-submit');
  if (el) el.textContent = formatMoney(total);
  if (btn) btn.disabled = recetaLines.length === 0;
}

function paintLines() {
  const container = document.getElementById('rx-lines');
  if (!container) return;
  if (!recetaLines.length) {
    container.innerHTML = '<p class="empty-state">Add products from the catalog.</p>';
    recalcTotal();
    return;
  }
  container.innerHTML = recetaLines
    .map((l, i) => {
      return [
        '<div class="line-item">',
        '<div><strong>', escapeHtml(l.productName), '</strong><br/>',
        '<span class="hint">', escapeHtml(l.packagingLabel), ' · ', String(l.quantity), ' pkg.</span></div>',
        '<div>', formatMoney(l.partnerPrice * l.quantity), '</div>',
        '<button type="button" class="btn btn-danger" data-remove="', String(i), '">Remove</button>',
        '</div>',
      ].join('');
    })
    .join('');
  container.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-remove'));
      recetaLines.splice(idx, 1);
      paintLines();
    });
  });
  recalcTotal();
}

function showAddPanel(product) {
  selectedProduct = product;
  const panel = document.getElementById('rx-add-panel');
  const packSel = document.getElementById('rx-packaging');
  document.getElementById('rx-add-name').textContent = String(product.name || '');
  document.getElementById('rx-add-price').textContent =
    'Partner price: ' + formatMoney(Number(product.partnerPrice) || 0);
  const packs = Array.isArray(product.packaging) ? product.packaging : [];
  packSel.innerHTML = packs
    .map((pk) => '<option value="' + escapeHtml(pk.id) + '">' + escapeHtml(pk.label) + '</option>')
    .join('');
  panel.hidden = false;
}

function wireSearch() {
  const input = document.getElementById('rx-search');
  const results = document.getElementById('rx-results');
  input.addEventListener('input', () => {
    if (searchTimer) clearTimeout(searchTimer);
    const q = input.value.trim();
    if (q.length < 2) {
      results.hidden = true;
      return;
    }
    searchTimer = setTimeout(async () => {
      showLoading(true);
      try {
        const data = await api('/api/catalog/search?q=' + encodeURIComponent(q));
        const products = data.products || [];
        if (data.warning) toast(data.warning);
        if (!products.length) {
          results.innerHTML = '<p class="empty-state">No results</p>';
        } else {
          results.innerHTML = products
            .map((prod, idx) => {
              return [
                '<div class="search-hit" data-pick="', String(idx), '">',
                '<div><strong>', escapeHtml(prod.name), '</strong>',
                prod.sku ? '<br/><span class="hint">' + escapeHtml(prod.sku) + '</span>' : '',
                '</div><div>', formatMoney(prod.partnerPrice), '</div></div>',
              ].join('');
            })
            .join('');
          results.querySelectorAll('[data-pick]').forEach((hit) => {
            hit.addEventListener('click', () => {
              const idx = Number(hit.getAttribute('data-pick'));
              showAddPanel(products[idx]);
            });
          });
        }
        results.hidden = false;
      } catch (err) {
        toast(err.message);
      } finally {
        showLoading(false);
      }
    }, 280);
  });
}

export async function renderPrescription(viewEl) {
  const hashParts = window.location.hash.split('?');
  const params = new URLSearchParams(hashParts[1] || '');
  const preselect = params.get('patient') || '';

  showLoading(true);
  let patients = [];
  try {
    ({ patients } = await api('/api/patients'));
  } finally {
    showLoading(false);
  }

  recetaLines = [];
  selectedProduct = null;

  const options = patients
    .map((p) => {
      const sel = p.id === preselect ? ' selected' : '';
      return '<option value="' + escapeHtml(p.id) + '"' + sel + '>' +
        escapeHtml(p.firstName) + ' ' + escapeHtml(p.lastName) + '</option>';
    })
    .join('');

  viewEl.innerHTML = [
    '<div class="topbar"><h2>New prescription / order</h2></div>',
    '<p class="hint">On submit, the server sends <code>customerId</code> on POST /orders (Partner API).</p>',
    '<div class="card">',
    '<div class="grid-2">',
    '<div class="field"><label>Patient</label>',
    '<select id="rx-patient"><option value="">— Select —</option>', options, '</select></div>',
    '<div class="field"><label>Diagnosis / instructions</label>',
    '<textarea id="rx-notes" placeholder="Reason, dosage, duration…"></textarea></div></div>',
    '<div class="field"><label>Search product (Areza catalog)</label>',
    '<input id="rx-search" type="search" placeholder="Name or SKU" autocomplete="off" />',
    '<div id="rx-results" class="search-results" hidden></div></div>',
    '<div id="rx-add-panel" class="card" style="background:var(--primary-soft);margin-top:1rem" hidden>',
    '<strong id="rx-add-name"></strong><p class="hint" id="rx-add-price"></p>',
    '<div class="grid-2">',
    '<div class="field"><label>Packaging</label><select id="rx-packaging"></select></div>',
    '<div class="field"><label>Quantity (packages)</label><input id="rx-qty" type="number" min="1" value="1" /></div>',
    '</div><button type="button" class="btn btn-secondary" id="rx-add-btn">Add to prescription</button></div>',
    '<div class="receta-lines"><h3>Prescription lines</h3><div id="rx-lines"></div>',
    '<div class="totals"><dl><dt>Partner price total</dt><dd id="rx-total">$0.00</dd></dl></div>',
    '<button type="button" class="btn btn-primary" id="rx-submit" disabled>Send order to Areza</button>',
    '</div></div>',
  ].join('');

  paintLines();
  wireSearch();

  document.getElementById('rx-add-btn').addEventListener('click', () => {
    if (!selectedProduct) return;
    const packSel = document.getElementById('rx-packaging');
    const qty = Math.max(1, Number(document.getElementById('rx-qty').value) || 1);
    const packId = packSel.value;
    const packLabel = packSel.options[packSel.selectedIndex]?.text || 'Packaging';
    recetaLines.push({
      productId: String(selectedProduct.id),
      productName: String(selectedProduct.name),
      sku: selectedProduct.sku ? String(selectedProduct.sku) : undefined,
      packagingId: packId,
      packagingLabel: packLabel,
      quantity: qty,
      partnerPrice: Number(selectedProduct.partnerPrice) || 0,
    });
    document.getElementById('rx-add-panel').hidden = true;
    selectedProduct = null;
    paintLines();
    toast('Product added');
  });

  document.getElementById('rx-submit').addEventListener('click', async () => {
    const patientId = document.getElementById('rx-patient').value;
    if (!patientId) {
      toast('Select a patient');
      return;
    }
    const diagnosisNotes = document.getElementById('rx-notes').value;
    showLoading(true);
    try {
      const data = await api('/api/orders', {
        method: 'POST',
        body: { patientId, diagnosisNotes, items: recetaLines },
      });
      toast('Order sent');
      if (data.checkoutUrl) {
        window.open(data.checkoutUrl, '_blank', 'noopener');
      }
      window.location.hash = 'order/' + data.order.id;
    } catch (err) {
      toast(err.message);
      if (err.data?.order) {
        window.location.hash = 'order/' + err.data.order.id;
      }
    } finally {
      showLoading(false);
    }
  });
}