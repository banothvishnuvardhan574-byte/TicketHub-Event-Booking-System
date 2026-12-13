import { badRequest } from './httpError';

/** Return the first defined value among `keys` in `obj` (API alias support). */
export function pick(obj: Record<string, any>, keys: string[]): any {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
  }
  return undefined;
}

export function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw badRequest(`'${field}' is required`);
  }
  return value.trim();
}

export function parseNonNegativeNumber(value: unknown, field: string): number {
  const n = typeof value === 'string' ? Number(value) : (value as number);
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    throw badRequest(`'${field}' must be a number`);
  }
  if (n < 0) throw badRequest(`'${field}' must not be negative`);
  return n;
}

export function parseNonNegativeInt(value: unknown, field: string): number {
  const n = typeof value === 'string' ? Number(value) : (value as number);
  if (typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(n)) {
    throw badRequest(`'${field}' must be a whole number`);
  }
  if (n < 0) throw badRequest(`'${field}' must not be negative`);
  return n;
}

/** Parse a date boundary; date-only "to" values mean end-of-day. */
export function parseDateBoundary(value: string, endOfDay: boolean): Date {
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
  const parsed = new Date(isDateOnly && endOfDay ? `${value.trim()}T23:59:59.999Z` : value);
  if (Number.isNaN(parsed.getTime())) {
    throw badRequest(`Invalid date filter: '${value}'`);
  }
  return parsed;
}

export function parseEventDate(value: unknown): Date {
  if (typeof value !== 'string' || value.trim() === '') {
    throw badRequest(`'dateTime' is required`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw badRequest(`'dateTime' must be a valid date and time`);
  }
  return parsed;
}
