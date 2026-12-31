'use strict';

import { api, showLoading } from './api.js';
import { renderDashboard } from './views-dashboard.js';
import { renderPatients } from './views-patients.js';
import { renderPrescription } from './views-prescription.js';
import { renderOrders, renderOrderDetail } from './views-orders.js';
import { renderAdmin } from './views-admin.js';

let currentUser = null;
const viewEl = document.getElementById('view');

function parseRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [name, param] = hash.split('/');
  return { name, param };
}

function setActiveNav(name) {
  const base = name === 'order' ? 'orders' : name;
  document.querySelectorAll('#nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === base);
  });
}

async function ensureAuth() {
  showLoading(true);
  try {
    const { user } = await api('/api/auth/me');
    currentUser = user;
    document.getElementById('user-label').textContent = user.username;
    document.getElementById('nav-admin').hidden = !user.isAdmin;
    if (window.location.pathname === '/admin' && !user.isAdmin) {
      window.location.hash = 'dashboard';
    }
    if (window.location.pathname === '/admin' && user.isAdmin && !window.location.hash) {
      window.location.hash = 'admin';
    }
  } finally {
    showLoading(false);
  }
}

async function render() {
  const { name, param } = parseRoute();
  if (name === 'admin' && !currentUser?.isAdmin) {
    viewEl.innerHTML = '<div class="card"><p>Access restricted.</p></div>';
    return;
  }
  setActiveNav(name);
  if (name === 'dashboard') return renderDashboard(viewEl);
  if (name === 'patients') return renderPatients(viewEl);
  if (name === 'prescription') return renderPrescription(viewEl);
  if (name === 'orders') return renderOrders(viewEl);
  if (name === 'order') return renderOrderDetail(viewEl, param);
  if (name === 'admin') return renderAdmin(viewEl);
  return renderDashboard(viewEl);
}

document.getElementById('logout-btn').addEventListener('click', async () => {
  showLoading(true);
  await api('/api/auth/logout', { method: 'POST' });
  window.location.href = '/login';
});

window.addEventListener('hashchange', () => render());

function setupMobileNav() {
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('nav-toggle');
  if (!sidebar || !toggle) return;

  const setOpen = (open) => {
    sidebar.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  toggle.addEventListener('click', () => {
    setOpen(!sidebar.classList.contains('nav-open'));
  });

  document.getElementById('nav')?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      if (window.matchMedia('(max-width: 900px)').matches) {
        setOpen(false);
      }
    });
  });

  window.matchMedia('(max-width: 900px)').addEventListener('change', (e) => {
    if (!e.matches) setOpen(false);
  });
}

setupMobileNav();

(async function init() {
  try {
    await ensureAuth();
    if (!window.location.hash) {
      window.location.hash = window.location.pathname === '/admin' ? 'admin' : 'dashboard';
    }
    await render();
  } catch {
    window.location.href = '/login';
  }
})();