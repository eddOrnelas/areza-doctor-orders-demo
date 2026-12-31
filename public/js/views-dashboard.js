'use strict';

import { api, showLoading, formatMoney, statusBadge } from './api.js';
import { escapeHtml, formatDate } from './util.js';

export async function renderDashboard(viewEl) {
  showLoading(true);
  try {
    const [{ patients }, { orders }] = await Promise.all([
      api('/api/patients'),
      api('/api/orders'),
    ]);
    const recent = orders.slice(0, 5);
    const rows = recent.length
      ? recent
          .map(
            (o) =>
              `<tr><td><a href="#order/${escapeHtml(o.id)}">${escapeHtml(o.patientName)}</a></td>` +
              `<td>${formatMoney(o.partnerTotal)}</td>` +
              `<td>${statusBadge(o.status)}</td>` +
              `<td>${formatDate(o.createdAt)}</td></tr>`
          )
          .join('')
      : '';

    viewEl.innerHTML =
      '<div class="topbar"><h2>Panel clínico</h2>' +
      '<a class="btn btn-primary" href="#prescription">+ Nueva receta</a></div>' +
      '<div class="stat-row">' +
      `<div class="stat"><strong>${patients.length}</strong><span>Pacientes</span></div>` +
      `<div class="stat"><strong>${orders.length}</strong><span>Órdenes</span></div>` +
      '</div>' +
      '<div class="card" style="margin-top:1rem"><h3 style="margin-top:0">Órdenes recientes</h3>' +
      (recent.length
        ? '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Paciente</th><th>Total partner</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div>'
        : '<p class="empty-state">Aún no hay órdenes. Cree una receta para enviar al socio Areza.</p>') +
      '</div>' +
      '<p class="hint price-note" style="margin-top:1rem">Importes = precio partner (sin margen en esta demo).</p>';
  } finally {
    showLoading(false);
  }
}