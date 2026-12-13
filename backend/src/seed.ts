import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';

const DAY = 24 * 60 * 60 * 1000;
const isoInDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();

/**
 * Seed demo accounts + sample future events, but only into an empty database.
 * Demo accounts (local development only):
 *   admin@demo.com / Admin123!
 *   user@demo.com  / User123!
 */
export function seedDemoData(db: DatabaseSync): boolean {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number };
  if (Number(count.c) > 0) return false;
  const now = new Date().toISOString();
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  const admin = insertUser.run('Demo Admin', 'admin@demo.com', bcrypt.hashSync('Admin123!', 10), 'admin', now);
  insertUser.run('Demo User', 'user@demo.com', bcrypt.hashSync('User123!', 10), 'user', now);

  const insertEvent = db.prepare(
    `INSERT INTO events (code, name, venue, category, date_time, price, seats_available, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const adminId = Number(admin.lastInsertRowid);
  const samples: Array<[string, string, string, string, string, number, number]> = [
    ['MUS-2026-001', 'Neon Pulse Live in Concert', 'City Arena', 'concert', isoInDays(12), 1499, 240],
    ['TEC-2026-014', 'FutureStack Developer Conference', 'Convention Center', 'conference', isoInDays(21), 4999, 500],
    ['SPT-2026-007', 'City Derby: Rovers vs United', 'Grand Stadium', 'sports', isoInDays(5), 799, 1200],
    ['THE-2026-003', 'A Midsummer Night\'s Dream', 'Riverside Theatre', 'theatre', isoInDays(9), 999, 180],
    ['MUS-2026-002', 'Indie Rooftop Sessions', 'Skyline Rooftop', 'concert', isoInDays(3), 599, 3],
    ['TEC-2026-021', 'AI & Product Design Workshop', 'Innovation Hub', 'conference', isoInDays(30), 2499, 80],
  ];
  for (const [code, name, venue, category, dateTime, price, seats] of samples) {
    insertEvent.run(code, name, venue, category, dateTime, price, seats, adminId, now);
  }
  return true;
}
