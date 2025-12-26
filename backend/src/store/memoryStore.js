import { randomUUID } from 'crypto';

const validations = new Map();
const audits = new Map();
const escalations = new Map();

export function saveValidation(record) {
  const id = record.id ?? randomUUID();
  const payload = { ...record, id, createdAt: new Date().toISOString() };
  validations.set(id, payload);
  return payload;
}

export function getValidation(id) {
  return validations.get(id) ?? null;
}

export function saveAudit(record) {
  const id = record.id ?? randomUUID();
  const payload = { ...record, id, createdAt: new Date().toISOString() };
  audits.set(id, payload);
  return payload;
}

export function saveEscalation(record) {
  const id = record.id ?? randomUUID();
  const payload = { ...record, id, createdAt: new Date().toISOString() };
  escalations.set(id, payload);
  return payload;
}

