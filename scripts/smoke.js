'use strict';

const { spawn } = require('child_process');
const path = require('path');

const PORT = process.env.SMOKE_PORT || '39871';
const base = `http://127.0.0.1:${PORT}`;

const env = {
  ...process.env,
  PORT,
  AREZA_PARTNER_API_KEY: 'dummy',
  DEMO_CLINIC_USER: 'doctor@clinic.demo',
  DEMO_CLINIC_PASSWORD: 'doctor-demo',
  DEMO_ADMIN_USER: 'admin@clinic.demo',
  DEMO_ADMIN_PASSWORD: 'admin-demo',
  SESSION_SECRET: 'smoke-test-secret',
};

const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
});

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${base}/login`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await sleep(250);
  }
  throw new Error('Server did not start');
}

async function main() {
  let stderr = '';
  server.stderr.on('data', (d) => {
    stderr += d.toString();
  });

  await waitForServer();

  const pages = ['/', '/login', '/app', '/admin'];
  for (const page of pages) {
    const res = await fetch(base + page);
    if (!res.ok) {
      throw new Error(`${page} returned ${res.status}`);
    }
  }

  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: env.DEMO_CLINIC_USER,
      password: env.DEMO_CLINIC_PASSWORD,
    }),
  });
  if (!loginRes.ok) {
    throw new Error(`login failed: ${loginRes.status}`);
  }
  const cookie = loginRes.headers.get('set-cookie');
  if (!cookie) throw new Error('missing session cookie');

  const catalogRes = await fetch(`${base}/api/catalog/search?q=vit`, {
    headers: { Cookie: cookie.split(';')[0] },
  });
  if (!catalogRes.ok) throw new Error(`catalog ${catalogRes.status}`);
  const catalog = await catalogRes.json();
  if (!catalog.products?.length) throw new Error('expected demo catalog products');

  const patientsRes = await fetch(`${base}/api/patients`, {
    headers: { Cookie: cookie.split(';')[0] },
  });
  if (!patientsRes.ok) throw new Error(`patients ${patientsRes.status}`);
  const patientsJson = await patientsRes.json();
  if (!patientsJson.patients?.length) throw new Error('expected dummy-mode seed patients');

  console.log('smoke ok: pages 200, login, catalog, patients');
  server.kill('SIGTERM');
  process.exit(0);
}

main().catch((err) => {
  console.error('smoke failed:', err.message);
  if (stderr) console.error(stderr);
  server.kill('SIGTERM');
  process.exit(1);
});