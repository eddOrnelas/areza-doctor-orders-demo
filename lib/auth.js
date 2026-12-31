'use strict';

function loadCredentials(env) {
  return {
    clinic: {
      username: (env.DEMO_CLINIC_USER || 'doctor@clinic.demo').toLowerCase(),
      password: env.DEMO_CLINIC_PASSWORD || 'doctor-demo',
    },
    admin: {
      username: (env.DEMO_ADMIN_USER || 'admin@clinic.demo').toLowerCase(),
      password: env.DEMO_ADMIN_PASSWORD || 'admin-demo',
    },
  };
}

/**
 * @param {import('express').Request} req
 */
function requireSession(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  return next();
}

/**
 * @param {import('express').Request} req
 */
function requireAdmin(req, res, next) {
  if (!req.session?.user?.isAdmin) {
    return res.status(403).json({ error: 'Se requiere acceso de administrador' });
  }
  return next();
}

/**
 * @param {{ username: string, password: string }} creds
 * @param {string} username
 * @param {string} password
 */
function verifyLogin(creds, username, password) {
  return (
    username.trim().toLowerCase() === creds.username &&
    password === creds.password
  );
}

module.exports = {
  loadCredentials,
  requireSession,
  requireAdmin,
  verifyLogin,
};