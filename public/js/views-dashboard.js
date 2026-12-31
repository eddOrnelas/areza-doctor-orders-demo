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
      '<div class="topbar"><h2>Clinic dashboard</h2>' +
      '<a class="btn btn-primary" href="#prescription">+ New prescription</a></div>' +
      '<div class="stat-row">' +
      `<div class="stat"><strong>${patients.length}</strong><span>Patients</span></div>` +
      `<div class="stat"><strong>${orders.length}</strong><span>Orders</span></div>` +
      '</div>' +
      '<div class="card" style="margin-top:1rem"><h3 style="margin-top:0">Recent orders</h3>' +
      (recent.length
        ? '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Patient</th><th>Partner total</th><th>Status</th><th>Date</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div>'
        : '<p class="empty-state">No orders yet. Create a prescription to send to Areza.</p>') +
      '</div>' +
      '<p class="hint price-note" style="margin-top:1rem">Amounts are partner price (no markup in this demo).</p>';
  } finally {
    showLoading(false);
  }
}