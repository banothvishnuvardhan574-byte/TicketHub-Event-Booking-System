import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AuthMiddleware } from '../middleware/auth';
import type { BookingRow, EventRow } from '../types';
import {
  assertBookable, computeTotalPrice, parseSeatAddition, parseTicketCount,
} from '../utils/bookingRules';
import { badRequest, conflict, notFound } from '../utils/httpError';
import {
  parseDateBoundary, parseEventDate, parseNonNegativeInt, parseNonNegativeNumber, pick, requireString,
} from '../utils/validation';
import { serializeBooking, serializeEvent } from './serializers';

// Field-name aliases accepted on input, so clients using date/price/seats
// naming variants all work. Responses include the canonical names plus aliases.
const CODE_KEYS = ['code', 'eventCode', 'event_code'];
const NAME_KEYS = ['name', 'title'];
const VENUE_KEYS = ['venue', 'location', 'place'];
const CATEGORY_KEYS = ['category', 'type'];
const DATE_KEYS = ['dateTime', 'date_time', 'date', 'datetime', 'eventDate', 'eventDateTime', 'startTime', 'startsAt'];
const PRICE_KEYS = ['price', 'ticketPrice', 'ticket_price'];
const SEATS_KEYS = ['seatsAvailable', 'seats_available', 'availableSeats', 'seats', 'capacity', 'totalSeats'];
const TICKET_KEYS = ['tickets', 'ticketCount', 'ticket_count', 'quantity', 'count', 'numTickets', 'numberOfTickets'];
const ADD_SEAT_KEYS = ['seats', 'additionalSeats', 'seatsToAdd', 'addSeats', 'count', 'quantity', 'numberOfSeats'];

interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

function parseEventInput(body: Record<string, any>, base?: EventRow): EventInput {
  const codeRaw = pick(body, CODE_KEYS);
  const nameRaw = pick(body, NAME_KEYS);
  const venueRaw = pick(body, VENUE_KEYS);
  const categoryRaw = pick(body, CATEGORY_KEYS);
  const dateRaw = pick(body, DATE_KEYS);
  const priceRaw = pick(body, PRICE_KEYS);
  const seatsRaw = pick(body, SEATS_KEYS);

  if (!base) {
    // Creation: every field is required.
    return {
      code: requireString(codeRaw, 'code'),
      name: requireString(nameRaw, 'name'),
      venue: requireString(venueRaw, 'venue'),
      category: requireString(categoryRaw, 'category'),
      dateTime: parseEventDate(dateRaw).toISOString(),
      price: parseNonNegativeNumber(priceRaw, 'price'),
      seatsAvailable: parseNonNegativeInt(seatsRaw, 'seatsAvailable'),
    };
  }
  // Update: provided fields win, omitted fields keep current values.
  return {
    code: codeRaw !== undefined ? requireString(codeRaw, 'code') : base.code,
    name: nameRaw !== undefined ? requireString(nameRaw, 'name') : base.name,
    venue: venueRaw !== undefined ? requireString(venueRaw, 'venue') : base.venue,
    category: categoryRaw !== undefined ? requireString(categoryRaw, 'category') : base.category,
    dateTime: dateRaw !== undefined ? parseEventDate(dateRaw).toISOString() : base.date_time,
    price: priceRaw !== undefined ? parseNonNegativeNumber(priceRaw, 'price') : base.price,
    seatsAvailable:
      seatsRaw !== undefined ? parseNonNegativeInt(seatsRaw, 'seatsAvailable') : base.seats_available,
  };
}

function findEvent(db: DatabaseSync, id: number): EventRow {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as unknown as EventRow | undefined;
  if (!event) throw notFound('Event not found');
  return event;
}

/** Build WHERE clause + params from search/list query parameters. */
function buildEventFilter(query: Record<string, any>): { clauses: string[]; params: any[] } {
  const clauses: string[] = [];
  const params: any[] = [];

  const name = pick(query, ['name', 'q', 'search', 'query', 'title']);
  if (name) { clauses.push('name LIKE ?'); params.push(`%${name}%`); }

  const venue = pick(query, ['venue', 'location', 'place']);
  if (venue) { clauses.push('venue LIKE ?'); params.push(`%${venue}%`); }

  const category = pick(query, ['category', 'type']);
  if (category) { clauses.push('LOWER(category) = LOWER(?)'); params.push(String(category)); }

  const dateFrom = pick(query, ['dateFrom', 'from', 'startDate', 'date_from', 'minDate']);
  if (dateFrom) {
    clauses.push('date_time >= ?');
    params.push(parseDateBoundary(String(dateFrom), false).toISOString());
  }
  const dateTo = pick(query, ['dateTo', 'to', 'endDate', 'date_to', 'maxDate']);
  if (dateTo) {
    clauses.push('date_time <= ?');
    params.push(parseDateBoundary(String(dateTo), true).toISOString());
  }

  const minPrice = pick(query, ['minPrice', 'priceMin', 'min_price']);
  if (minPrice !== undefined) {
    clauses.push('price >= ?');
    params.push(parseNonNegativeNumber(minPrice, 'minPrice'));
  }
  const maxPrice = pick(query, ['maxPrice', 'priceMax', 'max_price']);
  if (maxPrice !== undefined) {
    clauses.push('price <= ?');
    params.push(parseNonNegativeNumber(maxPrice, 'maxPrice'));
  }
  return { clauses, params };
}

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Event not found');
  return id;
}

export function createEventRouter(db: DatabaseSync, auth: AuthMiddleware): Router {
  const router = Router();

  // IMPORTANT: /search must be registered before /:id.
  router.get('/search', (req, res, next) => {
    try {
      const { clauses, params } = buildEventFilter(req.query as Record<string, any>);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db.prepare(`SELECT * FROM events ${where} ORDER BY date_time ASC`).all(...params) as unknown as EventRow[];
      res.json(rows.map(serializeEvent));
    } catch (err) { next(err); }
  });

  // Upcoming events only, unless ?all=true / ?includePast=true / ?upcoming=false.
  router.get('/', (req, res, next) => {
    try {
      const { clauses, params } = buildEventFilter(req.query as Record<string, any>);
      const includePast =
        pick(req.query as Record<string, any>, ['all', 'includePast']) === 'true' ||
        pick(req.query as Record<string, any>, ['upcoming']) === 'false';
      if (!includePast) {
        clauses.push('date_time >= ?');
        params.push(new Date().toISOString());
      }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db.prepare(`SELECT * FROM events ${where} ORDER BY date_time ASC`).all(...params) as unknown as EventRow[];
      res.json(rows.map(serializeEvent));
    } catch (err) { next(err); }
  });

  router.get('/:id', (req, res, next) => {
    try {
      res.json(serializeEvent(findEvent(db, parseId(req.params.id))));
    } catch (err) { next(err); }
  });

  router.post('/', auth.requireAuth, auth.requireAdmin, (req, res, next) => {
    try {
      const input = parseEventInput(req.body ?? {});
      const dup = db.prepare('SELECT id FROM events WHERE code = ?').get(input.code);
      if (dup) throw conflict(`Event code '${input.code}' already exists`);
      const info = db
        .prepare(
          `INSERT INTO events (code, name, venue, category, date_time, price, seats_available, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(input.code, input.name, input.venue, input.category, input.dateTime, input.price,
          input.seatsAvailable, req.user!.id, new Date().toISOString());
      res.status(201).json(serializeEvent(findEvent(db, Number(info.lastInsertRowid))));
    } catch (err) { next(err); }
  });

  router.put('/:id', auth.requireAuth, auth.requireAdmin, (req, res, next) => {
    try {
      const existing = findEvent(db, parseId(req.params.id));
      const input = parseEventInput(req.body ?? {}, existing);
      const dup = db.prepare('SELECT id FROM events WHERE code = ? AND id != ?').get(input.code, existing.id);
      if (dup) throw conflict(`Event code '${input.code}' already exists`);
      db.prepare(
        `UPDATE events SET code=?, name=?, venue=?, category=?, date_time=?, price=?, seats_available=? WHERE id=?`,
      ).run(input.code, input.name, input.venue, input.category, input.dateTime, input.price,
        input.seatsAvailable, existing.id);
      res.json(serializeEvent(findEvent(db, existing.id)));
    } catch (err) { next(err); }
  });

  router.delete('/:id', auth.requireAuth, auth.requireAdmin, (req, res, next) => {
    try {
      const existing = findEvent(db, parseId(req.params.id));
      db.prepare('DELETE FROM events WHERE id = ?').run(existing.id);
      res.json({ message: 'Event deleted successfully', id: existing.id });
    } catch (err) { next(err); }
  });

  // POST /api/events/:id/book — seats decrement + booking insert atomically.
  router.post('/:id/book', auth.requireAuth, (req, res, next) => {
    try {
      const eventId = parseId(req.params.id);
      const event = findEvent(db, eventId);
      let tickets: number;
      try {
        tickets = parseTicketCount(pick(req.body ?? {}, TICKET_KEYS));
        assertBookable(event, tickets);
      } catch (err: any) {
        throw badRequest(err.message);
      }
      const totalPrice = computeTotalPrice(event.price, tickets);
      const bookedAt = new Date().toISOString();
      let bookingId = 0;
      db.exec('BEGIN IMMEDIATE');
      try {
        const fresh = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as unknown as EventRow;
        // Re-validate inside the transaction against the freshest seat count.
        assertBookable(fresh, tickets);
        const updated = db.prepare(
          'UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?',
        ).run(tickets, eventId, tickets);
        if (Number(updated.changes) === 0) throw badRequest('Not enough seats available');
        const info = db
          .prepare('INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status) VALUES (?, ?, ?, ?, ?, ?)')
          .run(req.user!.id, eventId, tickets, totalPrice, bookedAt, 'confirmed');
        bookingId = Number(info.lastInsertRowid);
        db.exec('COMMIT');
      } catch (err: any) {
        try { db.exec('ROLLBACK'); } catch { /* no transaction active */ }
        throw badRequest(err.message ?? 'Booking failed');
      }
      const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as unknown as BookingRow;
      res.status(201).json(serializeBooking(booking, findEvent(db, eventId)));
    } catch (err) { next(err); }
  });

  // POST /api/events/:id/add-seats — admin only.
  router.post('/:id/add-seats', auth.requireAuth, auth.requireAdmin, (req, res, next) => {
    try {
      const event = findEvent(db, parseId(req.params.id));
      let seats: number;
      try {
        seats = parseSeatAddition(pick(req.body ?? {}, ADD_SEAT_KEYS));
      } catch (err: any) {
        throw badRequest(err.message);
      }
      db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, event.id);
      res.json(serializeEvent(findEvent(db, event.id)));
    } catch (err) { next(err); }
  });

  return router;
}
