import { Router } from 'express';
import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';
import type { AuthMiddleware } from '../middleware/auth';
import type { UserRow } from '../types';
import { badRequest, conflict, unauthorized } from '../utils/httpError';
import { requireString } from '../utils/validation';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(user: UserRow) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.created_at };
}

/** POST /api/auth/register and POST /api/auth/login */
export function createAuthRouter(db: DatabaseSync, auth: AuthMiddleware): Router {
  const router = Router();

  router.post('/register', (req, res, next) => {
    try {
      const body = req.body ?? {};
      const name = requireString(body.name, 'name');
      const email = requireString(body.email, 'email').toLowerCase();
      if (!EMAIL_RE.test(email)) throw badRequest(`'email' must be a valid email address`);
      const password = body.password;
      if (typeof password !== 'string' || password.length < 6) {
        throw badRequest(`'password' must be at least 6 characters long`);
      }
      // Role defaults to 'user'. Passing role:'admin' is supported so a demo /
      // first admin account can be bootstrapped (see README deployment notes).
      const roleRaw = body.role === undefined ? 'user' : String(body.role).toLowerCase();
      if (roleRaw !== 'user' && roleRaw !== 'admin') {
        throw badRequest(`'role' must be either 'user' or 'admin'`);
      }
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) throw conflict('A user with this email is already registered');
      const hash = bcrypt.hashSync(password, 10);
      const info = db
        .prepare('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(name, email, hash, roleRaw, new Date().toISOString());
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as UserRow;
      const token = auth.signToken(user);
      res.status(201).json({ token, accessToken: token, user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', (req, res, next) => {
    try {
      const body = req.body ?? {};
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) throw badRequest(`'email' and 'password' are required`);
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as unknown as UserRow | undefined;
      if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        throw unauthorized('Invalid email or password');
      }
      const token = auth.signToken(user);
      res.status(200).json({ token, accessToken: token, user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
