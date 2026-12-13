export interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: 'user' | 'admin';
  created_at: string;
}

export interface EventRow {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  price: number;
  seats_available: number;
  created_by: number | null;
  created_at: string;
}

export interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: 'confirmed' | 'cancelled';
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
}
