import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AuthMiddleware } from '../middleware/auth';
import type { BookingRow, EventRow } from '../types';
import { assertCancellable } from '../utils/bookingRules';
import { badRequest, forbidden, notFound } from '../utils/httpError';
import { serializeBooking } from './serializers';

function loadBookingWithEvent(db: DatabaseSync, booking: BookingRow) {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(booking.event_id) as unknown as EventRow | undefined;
  return { booking, event };
}

/** GET /api/bookings/me and POST /api/bookings/:id/cancel */
export function createBookingRouter(db: DatabaseSync, auth: AuthMiddleware): Router {
  const router = Router();

  router.get('/me', auth.requireAuth, (req, res, next) => {
    try {
      const rows = db
        .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY booked_at DESC, id DESC')
        .all(req.user!.id) as unknown as BookingRow[];
      res.json(rows.map((row) => {
        const { event } = loadBookingWithEvent(db, row);
        return serializeBooking(row, event);
      }));
    } catch (err) { next(err); }
  });

  router.post('/:id/cancel', auth.requireAuth, (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) throw notFound('Booking not found');
      const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as unknown as BookingRow | undefined;
      if (!booking) throw notFound('Booking not found');
      if (booking.user_id !== req.user!.id) {
        throw forbidden('Only the user who made this booking can cancel it');
      }
      const { event } = loadBookingWithEvent(db, booking);
      if (!event) throw notFound('Event not found');
      try {
        assertCancellable(booking.status, event.date_time);
      } catch (err: any) {
        throw badRequest(err.message);
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(booking.id);
        db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?')
          .run(booking.tickets, booking.event_id);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch { /* no transaction active */ }
        throw err;
      }
      const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id) as unknown as BookingRow;
      const { event: freshEvent } = loadBookingWithEvent(db, updated);
      res.json(serializeBooking(updated, freshEvent));
    } catch (err) { next(err); }
  });

  return router;
}
