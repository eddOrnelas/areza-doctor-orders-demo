'use strict';

import { api, showLoading, toast, formatMoney, statusBadge } from './api.js';
import { escapeHtml, formatDate } from './util.js';

export async function renderPatients(viewEl) {
  showLoading(true);
  try {
    const { patients } = await api('/api/patients');
    const rows = patients
      .map(
        (p) =>
          `<tr><td>${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)}</td>` +
          `<td>${escapeHtml(p.email)}<br/><span class="hint">${escapeHtml(p.phone)}</span></td>` +
          `<td><a href="#prescription?patient=${encodeURIComponent(p.id)}">Receta</a> · ` +
          `<a href="#" data-patient-history="${escapeHtml(p.id)}">Órdenes</a></td></tr>`
      )
      .join('');

    viewEl.innerHTML =
      '<div class="topbar"><h2>Pacientes</h2></div><div class="grid-2">' +
      '<div class="card"><h3 style="margin-top:0">Listado (demo local)</h3>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th>Nombre</th><th>Contacto</th><th></th></tr></thead><tbody>' +
      rows +
      '</tbody></table></div></div>' +
      '<div class="card"><h3 style="margin-top:0">Agregar paciente</h3>' +
      '<form id="patient-form">' +
      '<div class="field"><label>Nombre</label><input name="firstName" required /></div>' +
      '<div class="field"><label>Apellido</label><input name="lastName" required /></div>' +
      '<div class="field"><label>Correo</label><input name="email" type="email" /></div>' +
      '<div class="field"><label>Teléfono</label><input name="phone" /></div>' +
      '<div class="field"><label>Fecha de nacimiento</label><input name="dateOfBirth" type="date" /></div>' +
      '<div class="field"><label>Notas clínicas</label><textarea name="notes"></textarea></div>' +
      '<button class="btn btn-primary" type="submit">Guardar paciente</button></form></div></div>' +
      '<div id="patient-orders-panel" class="card" hidden></div>';

    document.getElementById('patient-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      showLoading(true);
      try {
        await api('/api/patients', {
          method: 'POST',
          body: Object.fromEntries(fd.entries()),
        });
        toast('Paciente guardado');
        renderPatients(viewEl);
      } catch (err) {
        toast(err.message);
      } finally {
        showLoading(false);
      }
    });

    viewEl.querySelectorAll('[data-patient-history]').forEach((el) => {
      el.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const id = el.getAttribute('data-patient-history');
        showLoading(true);
        try {
          const { orders } = await api(`/api/patients/${id}/orders`);
          const panel = document.getElementById('patient-orders-panel');
          panel.hidden = false;
          panel.innerHTML =
            '<h3 style="margin-top:0">Historial de órdenes</h3>' +
            (orders.length
              ? `<ul>${orders
                  .map(
                    (o) =>
                      `<li><a href="#order/${escapeHtml(o.id)}">${formatDate(o.createdAt)}</a> — ${formatMoney(o.partnerTotal)} ${statusBadge(o.status)}</li>`
                  )
                  .join('')}</ul>`
              : '<p class="empty-state">Sin órdenes para este paciente.</p>');
        } finally {
          showLoading(false);
        }
      });
    });
  } finally {
    showLoading(false);
  }
}