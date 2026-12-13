import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import {
  makeTestContext, registerUser, registerAdmin, createEvent, sampleEvent,
  futureIso, pastIso, type TestContext,
} from '../helpers';

describe('Events API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = makeTestContext();
    adminToken = (await registerAdmin(ctx.app)).token;
    userToken = (await registerUser(ctx.app)).res.body.token;
  });
  afterEach(() => ctx.cleanup());

  it('allows an admin to create an event (201) with all required fields', async () => {
    const { res } = await createEvent(ctx.app, adminToken);
    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();
    expect(res.body.code).toBeTruthy();
    expect(res.body.name).toBe('Rock Night Live');
    expect(res.body.venue).toBe('City Arena');
    expect(res.body.category).toBe('concert');
    expect(res.body.price).toBe(100);
    expect(res.body.seatsAvailable).toBe(100);
    // Aliases present for API consumers using different naming conventions
    expect(res.body.dateTime || res.body.date || res.body.date_time).toBeTruthy();
  });

  it('rejects event creation by a non-admin user (403)', async () => {
    const { res } = await createEvent(ctx.app, userToken);
    expect(res.status).toBe(403);
  });

  it('rejects unauthenticated event creation (401)', async () => {
    const res = await request(ctx.app).post('/api/events').send(sampleEvent());
    expect(res.status).toBe(401);
  });

  it('rejects a duplicate event code with a clear error (409)', async () => {
    const payload = sampleEvent({ code: 'UNIQUE-1' });
    const first = await request(ctx.app)
      .post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(payload);
    expect(first.status).toBe(201);
    const dup = await request(ctx.app)
      .post('/api/events').set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent({ code: 'UNIQUE-1', name: 'Another Show' }));
    expect(dup.status).toBe(409);
    expect(JSON.stringify(dup.body).toLowerCase()).toMatch(/already exists|duplicate/);
  });

  it('rejects invalid event payloads (400)', async () => {
    const badPrice = await createEvent(ctx.app, adminToken, { price: -5 });
    expect(badPrice.res.status).toBe(400);
    const badSeats = await createEvent(ctx.app, adminToken, { seatsAvailable: -1 });
    expect(badSeats.res.status).toBe(400);
    const missing = await request(ctx.app)
      .post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Only Name' });
    expect(missing.status).toBe(400);
    const badDate = await createEvent(ctx.app, adminToken, { dateTime: 'not-a-date' });
    expect(badDate.res.status).toBe(400);
  });

  it('lists upcoming events publicly, sorted soonest first', async () => {
    await createEvent(ctx.app, adminToken, { name: 'Later Show', dateTime: futureIso(20) });
    await createEvent(ctx.app, adminToken, { name: 'Soon Show', dateTime: futureIso(2) });
    await createEvent(ctx.app, adminToken, { name: 'Past Show', dateTime: pastIso(2) });
    const res = await request(ctx.app).get('/api/events');
    expect(res.status).toBe(200);
    const list = Array.isArray(res.body) ? res.body : res.body.events;
    const names = list.map((e: any) => e.name);
    expect(names).toContain('Soon Show');
    expect(names).toContain('Later Show');
    expect(names).not.toContain('Past Show');
    expect(names.indexOf('Soon Show')).toBeLessThan(names.indexOf('Later Show'));
  });

  it('gets a single event by id and 404s for unknown ids', async () => {
    const { res } = await createEvent(ctx.app, adminToken);
    const got = await request(ctx.app).get(`/api/events/${res.body.id}`);
    expect(got.status).toBe(200);
    expect(got.body.id).toBe(res.body.id);
    const missing = await request(ctx.app).get('/api/events/999999');
    expect(missing.status).toBe(404);
  });

  it('allows an admin to update an event', async () => {
    const { res } = await createEvent(ctx.app, adminToken);
    const updated = await request(ctx.app)
      .put(`/api/events/${res.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Rock Night Reloaded', price: 150 });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe('Rock Night Reloaded');
    expect(updated.body.price).toBe(150);
  });

  it('rejects updating an event code to one that already exists (409)', async () => {
    const a = await createEvent(ctx.app, adminToken, { code: 'CODE-A' });
    const b = await createEvent(ctx.app, adminToken, { code: 'CODE-B' });
    const res = await request(ctx.app)
      .put(`/api/events/${b.res.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'CODE-A' });
    expect(res.status).toBe(409);
  });

  it('rejects event update by a non-admin (403)', async () => {
    const { res } = await createEvent(ctx.app, adminToken);
    const upd = await request(ctx.app)
      .put(`/api/events/${res.body.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hijacked' });
    expect(upd.status).toBe(403);
  });

  it('allows an admin to delete an event, then it is gone', async () => {
    const { res } = await createEvent(ctx.app, adminToken);
    const del = await request(ctx.app)
      .delete(`/api/events/${res.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect([200, 204]).toContain(del.status);
    const got = await request(ctx.app).get(`/api/events/${res.body.id}`);
    expect(got.status).toBe(404);
  });

  it('rejects event deletion by a non-admin (403)', async () => {
    const { res } = await createEvent(ctx.app, adminToken);
    const del = await request(ctx.app)
      .delete(`/api/events/${res.body.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(del.status).toBe(403);
  });
});

describe('Event search API', () => {
  let ctx: TestContext;
  let adminToken: string;

  beforeEach(async () => {
    ctx = makeTestContext();
    adminToken = (await registerAdmin(ctx.app)).token;
    await createEvent(ctx.app, adminToken, {
      name: 'Jazz Evening', venue: 'Blue Note Club', category: 'concert',
      dateTime: futureIso(3), price: 50, code: 'JAZZ-1',
    });
    await createEvent(ctx.app, adminToken, {
      name: 'Tech Conference 2026', venue: 'Convention Center', category: 'conference',
      dateTime: futureIso(10), price: 300, code: 'TECH-1',
    });
    await createEvent(ctx.app, adminToken, {
      name: 'Football Derby', venue: 'City Stadium', category: 'sports',
      dateTime: futureIso(20), price: 80, code: 'SPORT-1',
    });
  });
  afterEach(() => ctx.cleanup());

  const names = (body: any) => (Array.isArray(body) ? body : body.events).map((e: any) => e.name);

  it('searches by name substring, case-insensitively', async () => {
    const res = await request(ctx.app).get('/api/events/search?name=jazz');
    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Jazz Evening']);
  });

  it('searches by venue', async () => {
    const res = await request(ctx.app).get('/api/events/search?venue=Stadium');
    expect(names(res.body)).toEqual(['Football Derby']);
  });

  it('searches by category', async () => {
    const res = await request(ctx.app).get('/api/events/search?category=conference');
    expect(names(res.body)).toEqual(['Tech Conference 2026']);
  });

  it('searches by date range', async () => {
    const from = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
    const to = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
    const res = await request(ctx.app).get(`/api/events/search?dateFrom=${from}&dateTo=${to}`);
    expect(names(res.body)).toEqual(['Jazz Evening']);
  });

  it('searches by price range', async () => {
    const res = await request(ctx.app).get('/api/events/search?minPrice=60&maxPrice=100');
    expect(names(res.body)).toEqual(['Football Derby']);
  });

  it('combines filters', async () => {
    const res = await request(ctx.app).get('/api/events/search?category=concert&maxPrice=1000');
    expect(names(res.body)).toEqual(['Jazz Evening']);
  });

  it('returns an empty list when nothing matches', async () => {
    const res = await request(ctx.app).get('/api/events/search?name=no-such-event-xyz');
    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual([]);
  });
});
