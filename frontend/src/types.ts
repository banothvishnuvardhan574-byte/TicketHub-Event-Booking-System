export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  createdAt?: string;
}

/** Canonical event shape used across the UI (API aliases normalized in client.ts). */
export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
  createdBy?: number | null;
}

export interface Booking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  event: EventItem | null;
  eventName: string | null;
  eventDateTime: string | null;
  venue: string | null;
}

export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_FILTERS: EventFilters = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: '',
};

export type Toast = { kind: 'success' | 'error'; message: string };
export type View = 'events' | 'bookings' | 'admin';
