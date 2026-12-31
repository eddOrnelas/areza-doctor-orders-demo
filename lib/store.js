'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_FILE = path.join(DATA_DIR, 'local-store.json');

const SEED_PATIENTS = [
  {
    id: 'pat-001',
    firstName: 'María',
    lastName: 'González',
    email: 'maria.gonzalez@example.com',
    phone: '+1 555-0101',
    dateOfBirth: '1985-03-14',
    notes: 'Alergia: penicilina',
    createdAt: '2026-01-08T10:00:00.000Z',
  },
  {
    id: 'pat-002',
    firstName: 'Carlos',
    lastName: 'Ruiz',
    email: 'carlos.ruiz@example.com',
    phone: '+1 555-0102',
    dateOfBirth: '1972-11-02',
    notes: '',
    createdAt: '2026-01-10T15:30:00.000Z',
  },
  {
    id: 'pat-003',
    firstName: 'Ana',
    lastName: 'Martínez',
    email: 'ana.martinez@example.com',
    phone: '+1 555-0103',
    dateOfBirth: '1990-07-22',
    notes: 'Embarazo — segundo trimestre',
    createdAt: '2026-01-12T09:15:00.000Z',
  },
];

/**
 * @typedef {typeof SEED_PATIENTS[number]} Patient
 * @typedef {{
 *   productId: string,
 *   productName: string,
 *   sku?: string,
 *   packagingId: string,
 *   packagingLabel: string,
 *   quantity: number,
 *   partnerPrice: number,
 * }} OrderLine
 * @typedef {{
 *   id: string,
 *   patientId: string,
 *   patientName: string,
 *   diagnosisNotes: string,
 *   items: OrderLine[],
 *   partnerTotal: number,
 *   status: string,
 *   arezaOrderId?: string | null,
 *   checkoutUrl?: string | null,
 *   createdAt: string,
 *   updatedAt: string,
 *   createdBy: string,
 * }} LocalOrder
 * @typedef {{
 *   patientId: string,
 *   diagnosisNotes: string,
 *   items: OrderLine[],
 *   customer: Record<string, string>,
 *   metadata?: Record<string, string>,
 * }} CreateOrderPayload
 */

/** @typedef {{ patients: Patient[], orders: LocalOrder[] }} StoreData */

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/** @returns {StoreData} */
function readStore() {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    const initial = { patients: [...SEED_PATIENTS], orders: [] };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(STORE_FILE, 'utf8');
  const parsed = JSON.parse(raw);
  return {
    patients: Array.isArray(parsed.patients) ? parsed.patients : [...SEED_PATIENTS],
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
  };
}

/** @param {StoreData} data */
function writeStore(data) {
  ensureDataDir();
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_FILE);
}

function newId(prefix) {
  if (crypto.randomUUID) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @param {Omit<Patient, 'id' | 'createdAt'> & { id?: string }} input
 */
function addPatient(input) {
  const store = readStore();
  const patient = {
    id: input.id || newId('pat'),
    firstName: String(input.firstName || '').trim(),
    lastName: String(input.lastName || '').trim(),
    email: String(input.email || '').trim(),
    phone: String(input.phone || '').trim(),
    dateOfBirth: String(input.dateOfBirth || '').trim(),
    notes: String(input.notes || '').trim(),
    createdAt: new Date().toISOString(),
  };
  if (!patient.firstName || !patient.lastName) {
    const err = new Error('Nombre y apellido son obligatorios');
    err.status = 400;
    throw err;
  }
  store.patients.unshift(patient);
  writeStore(store);
  return patient;
}

/** @param {string} id */
function getPatient(id) {
  return readStore().patients.find((p) => p.id === id) || null;
}

function listPatients() {
  return readStore().patients;
}

/**
 * @param {LocalOrder} order
 */
function saveOrder(order) {
  const store = readStore();
  const idx = store.orders.findIndex((o) => o.id === order.id);
  if (idx >= 0) store.orders[idx] = order;
  else store.orders.unshift(order);
  writeStore(store);
  return order;
}

function listOrders() {
  return readStore().orders;
}

/** @param {string} id */
function getOrder(id) {
  return readStore().orders.find((o) => o.id === id) || null;
}

/** @param {string} patientId */
function listOrdersForPatient(patientId) {
  return readStore().orders.filter((o) => o.patientId === patientId);
}

/**
 * @param {{ patientId: string, diagnosisNotes: string, items: OrderLine[], createdBy: string }} input
 */
function buildLocalOrder(input) {
  const patient = getPatient(input.patientId);
  if (!patient) {
    const err = new Error('Paciente no encontrado');
    err.status = 404;
    throw err;
  }
  if (!input.items.length) {
    const err = new Error('Agregue al menos un producto a la receta');
    err.status = 400;
    throw err;
  }
  const partnerTotal = input.items.reduce(
    (sum, line) => sum + line.partnerPrice * line.quantity,
    0
  );
  const now = new Date().toISOString();
  return /** @type {LocalOrder} */ ({
    id: newId('ord'),
    patientId: patient.id,
    patientName: `${patient.firstName} ${patient.lastName}`,
    diagnosisNotes: String(input.diagnosisNotes || '').trim(),
    items: input.items,
    partnerTotal: Math.round(partnerTotal * 100) / 100,
    status: 'draft',
    arezaOrderId: null,
    checkoutUrl: null,
    createdAt: now,
    updatedAt: now,
    createdBy: input.createdBy,
  });
}

/**
 * @param {Patient} patient
 */
function patientAsCustomer(patient) {
  return {
    firstName: patient.firstName,
    lastName: patient.lastName,
    email: patient.email,
    phone: patient.phone,
    dateOfBirth: patient.dateOfBirth,
  };
}

module.exports = {
  readStore,
  addPatient,
  getPatient,
  listPatients,
  saveOrder,
  listOrders,
  getOrder,
  listOrdersForPatient,
  buildLocalOrder,
  patientAsCustomer,
  SEED_PATIENTS,
};