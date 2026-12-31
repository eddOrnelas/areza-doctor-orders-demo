'use strict';

import { api, showLoading, toast, formatMoney, statusBadge } from './api.js';
import { escapeHtml, formatDate } from './util.js';

function patientFormFields(p = {}, options = {}) {
  const { prefix = '', submitLabel = 'Save patient', idAttr = '' } = options;
  const pid = idAttr ? ` id="${escapeHtml(idAttr)}"` : '';
  return (
    `<form${pid} class="patient-form" data-form-prefix="${escapeHtml(prefix)}">` +
    '<div class="field"><label>First name</label>' +
    `<input name="firstName" required value="${escapeHtml(p.firstName || '')}" /></div>` +
    '<div class="field"><label>Last name</label>' +
    `<input name="lastName" required value="${escapeHtml(p.lastName || '')}" /></div>` +
    '<div class="field"><label>Email</label>' +
    `<input name="email" type="email" value="${escapeHtml(p.email || '')}" /></div>` +
    '<div class="field"><label>Phone</label>' +
    `<input name="phone" value="${escapeHtml(p.phone || '')}" /></div>` +
    '<div class="field"><label>Date of birth</label>' +
    `<input name="dateOfBirth" type="date" value="${escapeHtml(p.dateOfBirth || '')}" /></div>` +
    '<div class="field"><label>Clinical notes</label>' +
    `<textarea name="notes">${escapeHtml(p.notes || '')}</textarea></div>` +
    `<button class="btn btn-primary" type="submit">${escapeHtml(submitLabel)}</button></form>`
  );
}

async function submitPatientForm(form, method, path, viewEl) {
  const fd = new FormData(form);
  const body = Object.fromEntries(fd.entries());
  showLoading(true);
  try {
    await api(path, { method, body });
    toast(method === 'PATCH' ? 'Patient updated' : 'Patient saved');
    renderPatients(viewEl);
  } catch (err) {
    toast(err.message);
  } finally {
    showLoading(false);
  }
}

export async function renderPatients(viewEl) {
  showLoading(true);
  try {
    const { patients, source } = await api('/api/patients');
    const sourceLabel =
      source === 'local'
        ? 'Offline demo — local seed data'
        : 'Live — Partner API <code>GET /customers</code>';

    const rows = patients
      .map(
        (p) =>
          `<tr><td>${escapeHtml(p.firstName)} ${escapeHtml(p.lastName)}</td>` +
          `<td>${escapeHtml(p.email)}<br/><span class="hint">${escapeHtml(p.phone)}</span></td>` +
          `<td class="actions-cell">` +
          `<a href="#prescription?patient=${encodeURIComponent(p.id)}">Prescription</a> · ` +
          `<a href="#" data-edit-patient="${escapeHtml(p.id)}">Edit</a> · ` +
          `<a href="#" data-patient-history="${escapeHtml(p.id)}">Orders</a></td></tr>`
      )
      .join('');

    viewEl.innerHTML =
      '<div class="topbar"><h2>Patients</h2></div>' +
      `<p class="hint">${sourceLabel}</p>` +
      '<div class="grid-2">' +
      '<div class="card"><h3 style="margin-top:0">Directory</h3>' +
      (patients.length
        ? '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Name</th><th>Contact</th><th></th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div>'
        : '<p class="empty-state">No patients yet. Add one using the form.</p>') +
      '</div>' +
      '<div class="card"><h3 style="margin-top:0">Add patient</h3>' +
      patientFormFields({}, { idAttr: 'patient-form-add' }) +
      '</div></div>' +
      '<div id="patient-edit-panel" class="card" hidden></div>' +
      '<div id="patient-orders-panel" class="card" hidden></div>';

    const addForm = document.getElementById('patient-form-add');
    addForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      await submitPatientForm(addForm, 'POST', '/api/patients', viewEl);
    });

    viewEl.querySelectorAll('[data-edit-patient]').forEach((el) => {
      el.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const id = el.getAttribute('data-edit-patient');
        showLoading(true);
        try {
          const { patient } = await api(`/api/patients/${encodeURIComponent(id)}`);
          const panel = document.getElementById('patient-edit-panel');
          panel.hidden = false;
          panel.innerHTML =
            '<h3 style="margin-top:0">Edit patient</h3>' +
            patientFormFields(patient, { idAttr: 'patient-form-edit', submitLabel: 'Update patient' });
          document.getElementById('patient-orders-panel').hidden = true;
          const editForm = document.getElementById('patient-form-edit');
          editForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await submitPatientForm(
              editForm,
              'PATCH',
              `/api/patients/${encodeURIComponent(id)}`,
              viewEl
            );
          });
          panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (err) {
          toast(err.message);
        } finally {
          showLoading(false);
        }
      });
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
          document.getElementById('patient-edit-panel').hidden = true;
          panel.innerHTML =
            '<h3 style="margin-top:0">Order history</h3>' +
            (orders.length
              ? `<ul>${orders
                  .map(
                    (o) =>
                      `<li><a href="#order/${escapeHtml(o.id)}">${formatDate(o.createdAt)}</a> — ${formatMoney(o.partnerTotal)} ${statusBadge(o.status)}</li>`
                  )
                  .join('')}</ul>`
              : '<p class="empty-state">No orders for this patient.</p>');
        } finally {
          showLoading(false);
        }
      });
    });
  } finally {
    showLoading(false);
  }
}