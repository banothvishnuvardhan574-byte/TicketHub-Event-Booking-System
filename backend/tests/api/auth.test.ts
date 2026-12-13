import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { makeTestContext, registerUser, uniqueEmail, type TestContext } from '../helpers';

describe('Auth API', () => {
  let ctx: TestContext;
  beforeEach(() => { ctx = makeTestContext(); });
  afterEach(() => ctx.cleanup());

  it('registers a user and returns a token (201)', async () => {
    const { res } = await registerUser(ctx.app, { name: 'Alice' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toMatch(/@example\.com$/);
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it('rejects duplicate email registration', async () => {
    const email = uniqueEmail('dup');
    await registerUser(ctx.app, { email });
    const second = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Bob', email, password: 'password123' });
    expect(second.status).toBe(409);
    expect(JSON.stringify(second.body).toLowerCase()).toMatch(/already|exists|registered/);
  });

  it('rejects registration with missing fields', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send({ email: 'x@example.com' });
    expect(res.status).toBe(400);
  });

  it('rejects a too-short password', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Eve', email: uniqueEmail('eve'), password: '123' });
    expect(res.status).toBe(400);
  });

  it('logs in with correct credentials and returns a usable token', async () => {
    const { payload } = await registerUser(ctx.app);
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    const me = await request(ctx.app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
    expect(Array.isArray(me.body) || Array.isArray(me.body.bookings)).toBe(true);
  });

  it('rejects login with wrong password (401)', async () => {
    const { payload } = await registerUser(ctx.app);
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('rejects login for an unknown email (401)', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(res.status).toBe(401);
  });

  it('rejects protected routes without a token (401)', async () => {
    const res = await request(ctx.app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });

  it('rejects protected routes with a garbage token (401)', async () => {
    const res = await request(ctx.app)
      .get('/api/bookings/me')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });
});
