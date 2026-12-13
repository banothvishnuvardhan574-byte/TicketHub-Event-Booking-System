import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import {
  makeTestContext, registerUser, registerAdmin, createEvent,
  futureIso, pastIso, type TestContext,
} from '../helpers';

describe('Bookings API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;
  let otherToken: string;
  let eventId: number;

  beforeEach(async () => {
    ctx = makeTestContext();
    adminToken = (await registerAdmin(ctx.app)).token;
    userToken = (await registerUser(ctx.app)).res.body.token;
    otherToken = (await registerUser(ctx.app)).res.body.token;
    const { res } = await createEvent(ctx.app, adminToken, { price: 100, seatsAvailable: 100 });
    eventId = res.body.id;
  });
  afterEach(() => ctx.cleanup());

  const seatsOf = async (id: number) => {
    const res = await request(ctx.app).get(`/api/events/${id}`);
    return res.body.seatsAvailable ?? res.body.seats_available;
  };

  it('books tickets, decrements seats, and stores a full booking record', async () => {
    const res = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();
    expect(Number(res.body.eventId ?? res.body.event_id)).toBe(eventId);
    expect(res.body.tickets).toBe(2);
    expect(Number(res.body.totalPrice ?? res.body.total_price)).toBe(200);
    expect(res.body.bookedAt ?? res.body.booked_at ?? res.body.createdAt).toBeTruthy();
    expect(res.body.status).toBe('confirmed');
    expect(await seatsOf(eventId)).toBe(98);
  });

  it('rejects invalid ticket counts and does not change seats', async () => {
    for (const tickets of [0, -1, 1.5, 'abc', undefined]) {
      const res = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(tickets === undefined ? {} : { tickets });
      expect(res.status, `tickets=${String(tickets)}`).toBe(400);
    }
    expect(await seatsOf(eventId)).toBe(100);
  });

  it('rejects booking more tickets than seats available, seats unchanged', async () => {
    const res = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 101 });
    expect(res.status).toBe(400);
    expect(await seatsOf(eventId)).toBe(100);
  });

  it('rejects booking a sold-out event', async () => {
    const { res: ev } = await createEvent(ctx.app, adminToken, { seatsAvailable: 0 });
    const res = await request(ctx.app)
      .post(`/api/events/${ev.body.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(400);
  });

  it('rejects booking a past event, seats unchanged', async () => {
    const { res: ev } = await createEvent(ctx.app, adminToken, { dateTime: pastIso(1), seatsAvailable: 50 });
    const res = await request(ctx.app)
      .post(`/api/events/${ev.body.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body).toLowerCase()).toMatch(/past|started|already/);
  });

  it('requires authentication to book (401) and 404s for unknown events', async () => {
    const unauth = await request(ctx.app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });
    expect(unauth.status).toBe(401);
    const missing = await request(ctx.app)
      .post('/api/events/999999/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(missing.status).toBe(404);
  });

  it('snapshots total price at booking time even if the ticket price later changes', async () => {
    const booking = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(Number(booking.body.totalPrice ?? booking.body.total_price)).toBe(200);
    await request(ctx.app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 250 });
    const mine = await request(ctx.app)
      .get('/api/bookings/me').set('Authorization', `Bearer ${userToken}`);
    const list = Array.isArray(mine.body) ? mine.body : mine.body.bookings;
    expect(Number(list[0].totalPrice ?? list[0].total_price)).toBe(200);
  });

  it('admin can add seats; non-admin cannot; invalid values rejected with no change', async () => {
    const ok = await request(ctx.app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(ok.status).toBe(200);
    expect(ok.body.seatsAvailable ?? ok.body.seats_available).toBe(150);

    const forbidden = await request(ctx.app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(forbidden.status).toBe(403);

    for (const seats of [0, -5, 2.5]) {
      const bad = await request(ctx.app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats });
      expect(bad.status).toBe(400);
    }
    expect(await seatsOf(eventId)).toBe(150);
  });

  it("lists only the logged-in user's bookings at GET /api/bookings/me", async () => {
    await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const mine = await request(ctx.app)
      .get('/api/bookings/me').set('Authorization', `Bearer ${userToken}`);
    const other = await request(ctx.app)
      .get('/api/bookings/me').set('Authorization', `Bearer ${otherToken}`);
    const mineList = Array.isArray(mine.body) ? mine.body : mine.body.bookings;
    const otherList = Array.isArray(other.body) ? other.body : other.body.bookings;
    expect(mineList).toHaveLength(1);
    expect(otherList).toHaveLength(0);
  });

  it('cancels own booking before the event and returns tickets to seats', async () => {
    const booking = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(await seatsOf(eventId)).toBe(97);
    const cancel = await request(ctx.app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({});
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('cancelled');
    expect(await seatsOf(eventId)).toBe(100);
  });

  it('cannot cancel twice — seats are not restored twice', async () => {
    const booking = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    await request(ctx.app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`).send({});
    const again = await request(ctx.app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`).send({});
    expect(again.status).toBe(400);
    expect(await seatsOf(eventId)).toBe(100);
  });

  it("cannot cancel another user's booking (403), booking stays confirmed", async () => {
    const booking = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const res = await request(ctx.app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`).send({});
    expect(res.status).toBe(403);
    expect(await seatsOf(eventId)).toBe(99);
  });

  it('cannot cancel after the event has started', async () => {
    const booking = await request(ctx.app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    // Move the event into the past (admin edit) so cancellation is now too late.
    await request(ctx.app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dateTime: pastIso(1) });
    const res = await request(ctx.app)
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`).send({});
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body).toLowerCase()).toMatch(/started|already|past|before/);
  });

  it('404s when cancelling an unknown booking', async () => {
    const res = await request(ctx.app)
      .post('/api/bookings/999999/cancel')
      .set('Authorization', `Bearer ${userToken}`).send({});
    expect(res.status).toBe(404);
  });

  it('supports future-dated events via the sample helper contract', () => {
    expect(new Date(futureIso(1)).getTime()).toBeGreaterThan(Date.now());
  });
});
