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
      '<div class="topbar"><h2>Administration</h2></div>' +
      '<div class="stat-row">' +
      `<div class="stat"><strong>${data.counts.patients}</strong><span>Patients (${escapeHtml(data.patientsSource === 'local' ? 'local demo' : 'Partner API')})</span></div>` +
      `<div class="stat"><strong>${data.counts.orders}</strong><span>Orders</span></div>` +
      '</div>' +
      '<div class="card" style="margin-top:1rem">' +
      '<h3 style="margin-top:0">Partner API health</h3>' +
      `<p class="${healthClass}">${escapeHtml(data.health.message)}</p>` +
      `<p class="hint">Mode: ${escapeHtml(data.health.mode)} · ${data.health.latencyMs} ms` +
      (data.health.status != null ? ` · HTTP ${data.health.status}` : '') +
      '</p>' +
      `<button type="button" class="btn btn-secondary" id="recheck-health">Check again</button>` +
      '</div>' +
      '<div class="card"><h3 style="margin-top:0">Recent orders</h3>' +
      (rows
        ? '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Patient</th><th>Total</th><th>Status</th><th>Date</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div>'
        : '<p class="empty-state">No orders.</p>') +
      '</div>' +
      '<div class="card"><h3 style="margin-top:0">Patients / customers</h3>' +
      '<p class="hint">With a live API key, patients are <code>GET/POST/PATCH /customers</code> (scopes <code>customers:read</code>, <code>customers:write</code>). Orders reference <code>customerId</code>. Dummy key uses local seed data only.</p>' +
      '<a class="btn btn-secondary" href="#patients">View patients</a></div>';

    document.getElementById('recheck-health').addEventListener('click', () => renderAdmin(viewEl));
  } finally {
    showLoading(false);
  }
}