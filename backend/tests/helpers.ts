import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app';

export interface TestContext {
  app: ReturnType<typeof createApp>['app'];
  db: ReturnType<typeof createApp>['db'];
  cleanup: () => void;
  tmpDir: string;
}

export function makeTestContext(): TestContext {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-booking-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const { app, db } = createApp({ dbPath, jwtSecret: 'test-secret' });
  return {
    app,
    db,
    tmpDir,
    cleanup: () => {
      try { db.close(); } catch { /* already closed */ }
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* windows locks */ }
    },
  };
}

export function futureIso(daysFromNow = 7): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

export function pastIso(daysAgo = 1): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

let counter = 0;
export function uniqueEmail(prefix = 'user'): string {
  counter += 1;
  return `${prefix}${Date.now()}${counter}@example.com`;
}

export async function registerUser(
  app: TestContext['app'],
  overrides: Record<string, unknown> = {},
) {
  const payload = {
    name: 'Test User',
    email: uniqueEmail(),
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return { res, payload };
}

export async function registerAdmin(app: TestContext['app']) {
  const { res, payload } = await registerUser(app, { name: 'Admin', role: 'admin' });
  return { res, payload, token: res.body.token as string, user: res.body.user };
}

export function sampleEvent(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return {
    code: `EVT-${Date.now()}-${counter}`,
    name: 'Rock Night Live',
    venue: 'City Arena',
    category: 'concert',
    dateTime: futureIso(7),
    price: 100,
    seatsAvailable: 100,
    ...overrides,
  };
}

export async function createEvent(
  app: TestContext['app'],
  token: string,
  overrides: Record<string, unknown> = {},
) {
  const payload = sampleEvent(overrides);
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);
  return { res, payload };
}
