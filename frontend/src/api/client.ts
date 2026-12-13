import type { Booking, EventItem, User } from '../types';

/** Base URL: '' in dev (Vite proxies /api to the backend), or VITE_API_URL in production deploys. */
const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

const TOKEN_KEY = 'ticketbook_token';
const USER_KEY = 'ticketbook_user';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const userStore = {
  get: (): User | null => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  },
  set: (user: User) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => localStorage.removeItem(USER_KEY),
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error ?? data?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

/** Normalize server aliases (date/dateTime/date_time, price/ticketPrice, ...) to canonical fields. */
export function normalizeEvent(raw: any): EventItem {
  return {
    id: raw.id,
    code: raw.code ?? raw.eventCode ?? '',
    name: raw.name ?? '',
    venue: raw.venue ?? '',
    category: raw.category ?? 'other',
    dateTime: raw.dateTime ?? raw.date_time ?? raw.date ?? '',
    price: Number(raw.price ?? raw.ticketPrice ?? raw.ticket_price ?? 0),
    seatsAvailable: Number(raw.seatsAvailable ?? raw.seats_available ?? raw.seats ?? 0),
    createdBy: raw.createdBy ?? raw.created_by ?? null,
  };
}

export function normalizeBooking(raw: any): Booking {
  const ev = raw.event ? normalizeEvent(raw.event) : null;
  return {
    id: raw.id,
    userId: raw.userId ?? raw.user_id,
    eventId: raw.eventId ?? raw.event_id ?? ev?.id,
    tickets: raw.tickets ?? raw.ticketCount ?? 0,
    totalPrice: Number(raw.totalPrice ?? raw.total_price ?? 0),
    bookedAt: raw.bookedAt ?? raw.booked_at ?? raw.createdAt ?? '',
    status: raw.status ?? 'confirmed',
    event: ev,
    eventName: raw.eventName ?? ev?.name ?? null,
    eventDateTime: raw.eventDateTime ?? ev?.dateTime ?? null,
    venue: raw.venue ?? ev?.venue ?? null,
  };
}

function asList(data: any, key: string): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
}

function queryString(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') sp.set(k, v);
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export const api = {
  async register(payload: { name: string; email: string; password: string }) {
    const data = await request<any>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) });
    return { token: data.token as string, user: data.user as User };
  },
  async login(payload: { email: string; password: string }) {
    const data = await request<any>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) });
    return { token: data.token as string, user: data.user as User };
  },
  async listEvents(params: Record<string, string> = {}): Promise<EventItem[]> {
    const data = await request<any>(`/api/events${queryString(params)}`);
    return asList(data, 'events').map(normalizeEvent);
  },
  async searchEvents(params: Record<string, string>): Promise<EventItem[]> {
    const data = await request<any>(`/api/events/search${queryString(params)}`);
    return asList(data, 'events').map(normalizeEvent);
  },
  async createEvent(payload: EventPayload): Promise<EventItem> {
    const data = await request<any>('/api/events', { method: 'POST', body: JSON.stringify(payload) });
    return normalizeEvent(data);
  },
  async updateEvent(id: number, payload: Partial<EventPayload>): Promise<EventItem> {
    const data = await request<any>(`/api/events/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    return normalizeEvent(data);
  },
  async deleteEvent(id: number): Promise<void> {
    await request(`/api/events/${id}`, { method: 'DELETE' });
  },
  async book(eventId: number, tickets: number): Promise<Booking> {
    const data = await request<any>(`/api/events/${eventId}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
    return normalizeBooking(data);
  },
  async addSeats(eventId: number, seats: number): Promise<EventItem> {
    const data = await request<any>(`/api/events/${eventId}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
    return normalizeEvent(data);
  },
  async myBookings(): Promise<Booking[]> {
    const data = await request<any>('/api/bookings/me');
    return asList(data, 'bookings').map(normalizeBooking);
  },
  async cancelBooking(bookingId: number): Promise<Booking> {
    const data = await request<any>(`/api/bookings/${bookingId}/cancel`, { method: 'POST', body: JSON.stringify({}) });
    return normalizeBooking(data);
  },
};
