'use strict';

const loading = document.getElementById('loading');
const errorEl = document.getElementById('login-error');
const form = document.getElementById('login-form');

function setLoading(on) {
  loading.classList.toggle('visible', on);
}

async function checkExistingSession() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      window.location.href = '/app';
    }
  } catch {
    /* ignore */
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.hidden = true;
  setLoading(true);
  const fd = new FormData(form);
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: fd.get('username'),
        password: fd.get('password'),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      errorEl.textContent = data.error || 'No se pudo iniciar sesión';
      errorEl.hidden = false;
      return;
    }
    const target = data.user?.isAdmin ? '/admin' : '/app';
    window.location.href = target;
  } catch {
    errorEl.textContent = 'Error de red. Intente de nuevo.';
    errorEl.hidden = false;
  } finally {
    setLoading(false);
  }
});

checkExistingSession();