import type { BookingRow, EventRow } from '../types';

/**
 * Row -> API response shaping, shared by the event and booking routers.
 * Extracted from eventRoutes.ts during the TDD refactor step so booking
 * routes no longer import from a sibling router. Responses include the
 * canonical field names plus common aliases (date/dateTime/date_time, ...).
 */
export function serializeEvent(row: EventRow) {
  return {
    id: row.id,
    code: row.code,
    eventCode: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    date: row.date_time,
    dateTime: row.date_time,
    date_time: row.date_time,
    price: row.price,
    ticketPrice: row.price,
    ticket_price: row.price,
    seatsAvailable: row.seats_available,
    seats_available: row.seats_available,
    seats: row.seats_available,
    createdBy: row.created_by,
    createdAt: row.created_at,
    created_at: row.created_at,
  };
}

export function serializeBooking(row: BookingRow, event: EventRow | undefined) {
  return {
    id: row.id,
    userId: row.user_id,
    user_id: row.user_id,
    eventId: row.event_id,
    event_id: row.event_id,
    tickets: row.tickets,
    ticketCount: row.tickets,
    totalPrice: row.total_price,
    total_price: row.total_price,
    bookedAt: row.booked_at,
    booked_at: row.booked_at,
    createdAt: row.booked_at,
    status: row.status,
    event: event ? serializeEvent(event) : null,
    eventName: event?.name ?? null,
    eventDateTime: event?.date_time ?? null,
    venue: event?.venue ?? null,
  };
}
