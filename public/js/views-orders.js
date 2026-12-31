'use strict';

import { api, showLoading, toast, formatMoney, statusBadge } from './api.js';
import { escapeHtml, formatDate } from './util.js';

export async function renderOrders(viewEl) {
  showLoading(true);
  try {
    const { orders } = await api('/api/orders');
    const rows = orders.length
      ? orders
          .map(
            (o) =>
              `<tr><td><a href="#order/${escapeHtml(o.id)}">${escapeHtml(o.id.slice(0, 12))}…</a></td>` +
              `<td>${escapeHtml(o.patientName)}</td>` +
              `<td>${formatMoney(o.partnerTotal)}</td>` +
              `<td>${statusBadge(o.status)}</td>` +
              `<td>${formatDate(o.createdAt)}</td></tr>`
          )
          .join('')
      : '';

    viewEl.innerHTML =
      '<div class="topbar"><h2>Historial de órdenes</h2>' +
      '<a class="btn btn-secondary" href="#prescription">Nueva receta</a></div>' +
      '<div class="card">' +
      (orders.length
        ? '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>ID</th><th>Paciente</th><th>Partner total</th><th>Estado</th><th>Creada</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div>'
        : '<p class="empty-state">No hay órdenes todavía.</p>') +
      '</div>';
  } finally {
    showLoading(false);
  }
}

export async function renderOrderDetail(viewEl, orderId) {
  if (!orderId) {
    viewEl.innerHTML = '<div class="card"><p>Orden no especificada.</p></div>';
    return;
  }
  showLoading(true);
  try {
    const { order } = await api(`/api/orders/${encodeURIComponent(orderId)}`);
    const lines = order.items
      .map(
        (l) =>
          `<tr><td>${escapeHtml(l.productName)}</td><td>${escapeHtml(l.packagingLabel)}</td>` +
          `<td>${l.quantity}</td><td>${formatMoney(l.partnerPrice)}</td>` +
          `<td>${formatMoney(l.partnerPrice * l.quantity)}</td></tr>`
      )
      .join('');

    const checkoutBtn = order.checkoutUrl
      ? `<a class="btn btn-primary" href="${escapeHtml(order.checkoutUrl)}" target="_blank" rel="noopener">Abrir pago Stripe</a>`
      : '';

    viewEl.innerHTML =
      '<div class="topbar"><h2>Orden</h2><a class="btn btn-secondary" href="#orders">Volver</a></div>' +
      '<div class="card">' +
      `<p><strong>Paciente:</strong> ${escapeHtml(order.patientName)}</p>` +
      `<p><strong>Estado:</strong> ${statusBadge(order.status)}</p>` +
      `<p><strong>Areza ID:</strong> ${escapeHtml(order.arezaOrderId || '—')}</p>` +
      `<p><strong>Notas:</strong> ${escapeHtml(order.diagnosisNotes || '—')}</p>` +
      '<div class="table-wrap" style="margin-top:1rem"><table class="data-table"><thead><tr>' +
      '<th>Producto</th><th>Presentación</th><th>Cant.</th><th>P. partner</th><th>Subtotal</th></tr></thead><tbody>' +
      lines +
      `</tbody></table></div><p style="text-align:right;font-size:1.2rem"><strong>Total: ${formatMoney(order.partnerTotal)}</strong></p>` +
      '<div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:1rem">' +
      checkoutBtn +
      `<button type="button" class="btn btn-secondary" id="refresh-order">Actualizar estado</button>` +
      '</div></div>';

    const refreshBtn = document.getElementById('refresh-order');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        showLoading(true);
        try {
          await api(`/api/orders/${encodeURIComponent(orderId)}/refresh`, { method: 'POST' });
          toast('Estado actualizado');
          renderOrderDetail(viewEl, orderId);
        } catch (err) {
          toast(err.message);
        } finally {
          showLoading(false);
        }
      });
    }
  } catch (err) {
    viewEl.innerHTML = `<div class="card"><p>${escapeHtml(err.message)}</p></div>`;
  } finally {
    showLoading(false);
  }
}