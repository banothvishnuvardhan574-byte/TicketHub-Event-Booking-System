import { describe, it, expect } from 'vitest';
import {
  parseTicketCount,
  parseSeatAddition,
  computeTotalPrice,
  assertBookable,
  assertCancellable,
} from '../../src/utils/bookingRules';

describe('parseTicketCount', () => {
  it('accepts a whole number >= 1', () => {
    expect(parseTicketCount(2)).toBe(2);
  });
  it('rejects zero and negatives', () => {
    expect(() => parseTicketCount(0)).toThrow(/at least 1/i);
    expect(() => parseTicketCount(-3)).toThrow(/at least 1/i);
  });
  it('rejects fractions', () => {
    expect(() => parseTicketCount(1.5)).toThrow(/whole number/i);
  });
  it('rejects non-numbers and missing values', () => {
    expect(() => parseTicketCount('abc')).toThrow();
    expect(() => parseTicketCount(undefined)).toThrow();
    expect(() => parseTicketCount(null)).toThrow();
  });
});

describe('parseSeatAddition', () => {
  it('accepts a positive whole number', () => {
    expect(parseSeatAddition(50)).toBe(50);
  });
  it('rejects zero, negative and fractional additions', () => {
    expect(() => parseSeatAddition(0)).toThrow();
    expect(() => parseSeatAddition(-1)).toThrow();
    expect(() => parseSeatAddition(2.5)).toThrow(/whole number/i);
  });
});

describe('computeTotalPrice', () => {
  it('multiplies price by tickets', () => {
    expect(computeTotalPrice(100, 3)).toBe(300);
    expect(computeTotalPrice(49.5, 2)).toBe(99);
  });
});

describe('assertBookable', () => {
  const now = new Date('2026-01-01T12:00:00.000Z');
  it('passes for a future event with enough seats', () => {
    expect(() =>
      assertBookable({ seatsAvailable: 10, dateTime: '2026-01-02T12:00:00.000Z' }, 2, now),
    ).not.toThrow();
  });
  it('rejects a past event', () => {
    expect(() =>
      assertBookable({ seatsAvailable: 10, dateTime: '2025-12-31T12:00:00.000Z' }, 1, now),
    ).toThrow(/already|started|past/i);
  });
  it('rejects tickets exceeding seats available', () => {
    expect(() =>
      assertBookable({ seatsAvailable: 2, dateTime: '2026-01-02T12:00:00.000Z' }, 3, now),
    ).toThrow(/seats/i);
  });
  it('rejects a sold-out event', () => {
    expect(() =>
      assertBookable({ seatsAvailable: 0, dateTime: '2026-01-02T12:00:00.000Z' }, 1, now),
    ).toThrow(/seats|sold out/i);
  });
});

describe('assertCancellable', () => {
  const now = new Date('2026-01-01T12:00:00.000Z');
  it('passes for a confirmed booking before the event', () => {
    expect(() => assertCancellable('confirmed', '2026-01-02T12:00:00.000Z', now)).not.toThrow();
  });
  it('rejects cancelling twice', () => {
    expect(() => assertCancellable('cancelled', '2026-01-02T12:00:00.000Z', now)).toThrow(/already cancelled/i);
  });
  it('rejects cancelling after the event has started', () => {
    expect(() => assertCancellable('confirmed', '2025-12-31T12:00:00.000Z', now)).toThrow(/started/i);
  });
});
