import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { DatabaseSync } from 'node:sqlite';
import type { UserRow } from '../types';
import { forbidden, unauthorized } from '../utils/httpError';

export interface AuthMiddleware {
  signToken: (user: { id: number; email: string; role: string }) => string;
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void;
}

/**
 * JWT bearer-token authentication.
 * `requireAuth` verifies the token and loads the current user row so role
 * changes/deleted users take effect immediately. `requireAdmin` additionally
 * requires the admin role.
 */
export function createAuthMiddleware(db: DatabaseSync, jwtSecret: string): AuthMiddleware {
  const signToken: AuthMiddleware['signToken'] = (user) =>
    jwt.sign(
      { id: user.id, userId: user.id, sub: String(user.id), email: user.email, role: user.role },
      jwtSecret,
      { expiresIn: '7d' as any },
    );

  const requireAuth: AuthMiddleware['requireAuth'] = (req, _res, next) => {
    try {
      const header = req.headers.authorization ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : header.trim();
      if (!token) throw unauthorized('Authentication token is required');
      let payload: any;
      try {
        payload = jwt.verify(token, jwtSecret);
      } catch {
        throw unauthorized('Invalid or expired authentication token');
      }
      const userId = Number(payload.id ?? payload.userId ?? payload.sub);
      if (!Number.isInteger(userId)) throw unauthorized('Invalid authentication token');
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow | undefined;
      if (!user) throw unauthorized('User no longer exists');
      req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAdmin: AuthMiddleware['requireAdmin'] = (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== 'admin') {
      return next(forbidden('Admin access required: only admins can perform this action'));
    }
    return next();
  };

  return { signToken, requireAuth, requireAdmin };
}
