'use strict';

import { api, showLoading, formatMoney, statusBadge } from './api.js';
import { escapeHtml, formatDate } from './util.js';

export async function renderAdmin(viewEl) {
  showLoading(true);
  try {
    const data = await api('/api/admin/summary');
    const healthClass = data.health.ok ? 'health-ok' : 'health-bad';
    const rows = (data.recentOrders || [])
      .map(
        (o) =>
          `<tr><td>${escapeHtml(o.patientName)}</td><td>${formatMoney(o.partnerTotal)}</td>` +
          `<td>${statusBadge(o.status)}</td><td>${formatDate(o.createdAt)}</td></tr>`
      )
      .join('');

    viewEl.innerHTML =
      '<div class="topbar"><h2>Administración</h2></div>' +
      '<div class="stat-row">' +
      `<div class="stat"><strong>${data.counts.patients}</strong><span>Pacientes (local)</span></div>` +
      `<div class="stat"><strong>${data.counts.orders}</strong><span>Órdenes</span></div>` +
      '</div>' +
      '<div class="card" style="margin-top:1rem">' +
      '<h3 style="margin-top:0">Salud Partner API</h3>' +
      `<p class="${healthClass}">${escapeHtml(data.health.message)}</p>` +
      `<p class="hint">Modo: ${escapeHtml(data.health.mode)} · ${data.health.latencyMs} ms` +
      (data.health.status != null ? ` · HTTP ${data.health.status}` : '') +
      '</p>' +
      `<button type="button" class="btn btn-secondary" id="recheck-health">Verificar de nuevo</button>` +
      '</div>' +
      '<div class="card"><h3 style="margin-top:0">Órdenes recientes</h3>' +
      (rows
        ? '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Paciente</th><th>Total</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div>'
        : '<p class="empty-state">Sin órdenes.</p>') +
      '</div>' +
      '<div class="card"><h3 style="margin-top:0">Pacientes / clientes</h3>' +
      '<p class="hint">En producción, el HIS/EMR de la clínica es la fuente de verdad. Esta demo guarda pacientes en disco para ilustrar el mapeo <code>customer</code> en la Partner API.</p>' +
      '<a class="btn btn-secondary" href="#patients">Ver pacientes</a></div>';

    document.getElementById('recheck-health').addEventListener('click', () => renderAdmin(viewEl));
  } finally {
    showLoading(false);
  }
}