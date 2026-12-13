/**
 * Pure booking business rules.
 *
 * These functions contain no I/O so they can be unit-tested in isolation
 * (see tests/unit/booking-rules.test.ts). Routes translate thrown Errors
 * into HTTP 400 responses and must not mutate seats when a rule fails.
 */

interface BookableEvent {
  seatsAvailable?: number;
  seats_available?: number;
  dateTime?: string;
  date_time?: string;
  date?: string;
}

function eventDate(event: BookableEvent): Date {
  const raw = event.dateTime ?? event.date_time ?? event.date;
  const parsed = raw ? new Date(raw) : new Date(NaN);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('This event has an invalid date and time');
  }
  return parsed;
}

function seatsOf(event: BookableEvent): number {
  return event.seatsAvailable ?? event.seats_available ?? 0;
}

/**
 * Parse a ticket count from a request body value.
 * Must be a whole number of at least 1.
 */
export function parseTicketCount(value: unknown): number {
  if (value === undefined || value === null || value === '') {
    throw new Error('Number of tickets is required and must be at least 1');
  }
  const n = typeof value === 'string' ? Number(value) : (value as number);
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    throw new Error('Number of tickets must be a whole number of at least 1');
  }
  if (!Number.isInteger(n)) {
    throw new Error('Number of tickets must be a whole number of at least 1');
  }
  if (n < 1) {
    throw new Error('Number of tickets must be at least 1');
  }
  return n;
}

/** Parse an "add seats" amount. Must be a positive whole number. */
export function parseSeatAddition(value: unknown): number {
  if (value === undefined || value === null || value === '') {
    throw new Error('Number of seats to add is required');
  }
  const n = typeof value === 'string' ? Number(value) : (value as number);
  if (typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error('Number of seats to add must be a whole number');
  }
  if (n < 1) {
    throw new Error('Number of seats to add must be at least 1');
  }
  return n;
}

/** Total price frozen at booking time: ticket price x tickets (2dp). */
export function computeTotalPrice(ticketPrice: number, tickets: number): number {
  return Math.round(ticketPrice * tickets * 100) / 100;
}

/**
 * Throw unless `tickets` can be booked for `event` at time `now`:
 * the event must not have started yet and enough seats must remain.
 */
export function assertBookable(event: BookableEvent, tickets: number, now: Date = new Date()): void {
  const startsAt = eventDate(event);
  if (startsAt.getTime() <= now.getTime()) {
    throw new Error('This event has already started and can no longer be booked');
  }
  const seats = seatsOf(event);
  if (seats <= 0) {
    throw new Error('This event is sold out: no seats available');
  }
  if (tickets > seats) {
    throw new Error(`Not enough seats available: only ${seats} seat(s) remain`);
  }
}

/**
 * Throw unless a booking in `status` for an event at `eventDateTime`
 * may still be cancelled at `now`: it must be confirmed and the
 * event must not have started yet.
 */
export function assertCancellable(
  status: string,
  eventDateTime: string | Date,
  now: Date = new Date(),
): void {
  if (status === 'cancelled') {
    throw new Error('This booking is already cancelled and cannot be cancelled again');
  }
  if (status !== 'confirmed') {
    throw new Error(`A booking with status '${status}' cannot be cancelled`);
  }
  const startsAt = eventDateTime instanceof Date ? eventDateTime : new Date(eventDateTime);
  if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() <= now.getTime()) {
    throw new Error('This booking cannot be cancelled because the event has already started');
  }
}
