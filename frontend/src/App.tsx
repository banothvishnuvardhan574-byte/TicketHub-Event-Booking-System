import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Armchair, CalendarRange, CheckCircle2, Loader2, SearchX, Sparkles, X } from 'lucide-react';
import { api } from './api/client';
import { useAuth } from './context/AuthContext';
import AdminPanel from './components/AdminPanel';
import AuthModal from './components/AuthModal';
import BookModal from './components/BookModal';
import EventCard from './components/EventCard';
import Header from './components/Header';
import MyBookings from './components/MyBookings';
import SearchBar from './components/SearchBar';
import {
  EMPTY_FILTERS, type Booking, type EventFilters, type EventItem, type Toast, type View,
} from './types';

const DEFAULT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'];

export default function App() {
  const { user, isAdmin } = useAuth();
  const [view, setView] = useState<View>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS);
  const [authOpen, setAuthOpen] = useState(false);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    setToast({ kind, message });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  const hasActiveFilters = useMemo(
    () => JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS),
    [filters],
  );

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const fetched = hasActiveFilters
        ? await api.searchEvents({ ...filters })
        : await api.listEvents();
      setEvents(fetched);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? `${err.message} — is the backend running on http://localhost:4000?`
          : 'Could not load events.',
      );
    } finally {
      setLoading(false);
    }
  }, [filters, hasActiveFilters]);

  // Debounce filter changes so typing doesn't spam the API.
  useEffect(() => {
    const t = window.setTimeout(loadEvents, 300);
    return () => window.clearTimeout(t);
  }, [loadEvents]);

  const categories = useMemo(() => {
    const fromEvents = events.map((e) => e.category).filter(Boolean);
    return Array.from(new Set([...DEFAULT_CATEGORIES, ...fromEvents]));
  }, [events]);

  const totalSeats = useMemo(() => events.reduce((sum, e) => sum + e.seatsAvailable, 0), [events]);

  const navigate = (next: View) => {
    if (next === 'bookings' && !user) {
      setAuthOpen(true);
      notify('Please login to see your bookings.', 'error');
      return;
    }
    if (next === 'admin' && !isAdmin) {
      notify('Only admins can open the admin panel.', 'error');
      return;
    }
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookClick = (event: EventItem) => {
    if (!user) {
      setAuthOpen(true);
      notify('Please login or register to book tickets.', 'error');
      return;
    }
    setBookingEvent(event);
  };

  const handleBooked = (booking: Booking) => {
    notify(`Booked ${booking.tickets} ticket(s) — total ${booking.totalPrice}.`);
    setRefreshKey((k) => k + 1);
    loadEvents();
  };

  return (
    <div className="min-h-screen">
      <Header view={view} onNavigate={navigate} onOpenAuth={() => setAuthOpen(true)} onNotify={(m) => notify(m)} />

      {/* Hero */}
      <section className="relative overflow-hidden bg-emerald-950 text-white">
        <div className="hero3d absolute inset-0 bg-gradient-to-br from-emerald-950 via-emerald-950 to-lime-950" />
        <div className="dot-grid absolute inset-0 opacity-40" />
        <div aria-hidden className="animate-floaty pointer-events-none absolute -right-6 top-6 hidden select-none text-[170px] leading-none opacity-25 lg:block">🎟️</div>
        <div aria-hidden className="animate-floaty-slow pointer-events-none absolute bottom-2 right-[22%] hidden select-none text-[90px] leading-none opacity-20 lg:block">🎶</div>
        <div aria-hidden className="animate-floaty pointer-events-none absolute -left-4 bottom-6 hidden select-none text-[110px] leading-none opacity-15 lg:block">🏟️</div>
        <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-12 sm:px-6 sm:pt-16">
          <p className="theme-accent inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-lime-300">
            <Sparkles className="h-3.5 w-3.5" /> Concerts · Conferences · Sports · Theatre
          </p>
          <h1 className="mt-4 max-w-2xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">
            Your next <span className="text3d">night out</span> starts here.
          </h1>
          <p className="mt-3 max-w-xl text-slate-300">
            Browse upcoming events, filter by venue, category, date or price — then book your seats in seconds.
          </p>
          <div className="mt-7 flex flex-wrap gap-3 text-sm">
            <span className="glow3d inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur">
              <CalendarRange className="theme-accent h-4 w-4 text-lime-300" /> <strong>{events.length}</strong> upcoming event{events.length === 1 ? '' : 's'}
            </span>
            <span className="glow3d inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur">
              <Armchair className="theme-accent h-4 w-4 text-lime-300" /> <strong>{totalSeats.toLocaleString('en-IN')}</strong> seats available
            </span>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {view === 'events' && (
          <>
            <SearchBar filters={filters} categories={categories} onChange={setFilters} />
            <div className="mt-7 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {hasActiveFilters ? 'Search results' : 'Upcoming events'}
              </h2>
              <p className="text-sm text-slate-500">
                {loading ? 'Loading…' : `${events.length} result${events.length === 1 ? '' : 's'}`}
              </p>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-24 text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading events…
              </div>
            ) : loadError ? (
              <div className="mt-6 flex flex-col items-center rounded-3xl border border-amber-200 bg-amber-50 px-6 py-12 text-center">
                <AlertTriangle className="h-9 w-9 text-amber-500" />
                <p className="mt-3 max-w-md font-medium text-amber-800">{loadError}</p>
                <button type="button" onClick={loadEvents} className="mt-4 rounded-full bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-600">
                  Retry
                </button>
              </div>
            ) : events.length === 0 ? (
              <div className="mt-6 flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <SearchX className="h-10 w-10 text-slate-300" />
                <h3 className="mt-3 font-display text-lg font-bold text-slate-900">No events match those filters</h3>
                <p className="mt-1 text-sm text-slate-500">Try a different name, venue, category, date or price range.</p>
                <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="mt-4 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700">
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => (
                  <EventCard key={event.id} event={event} onBook={handleBookClick} />
                ))}
              </div>
            )}
          </>
        )}

        {view === 'bookings' && user && (
          <>
            <h2 className="mb-5 font-display text-2xl font-bold text-slate-900">My Bookings</h2>
            <MyBookings
              refreshKey={refreshKey}
              onNotify={(m) => notify(m)}
              onBrowseEvents={() => navigate('events')}
            />
          </>
        )}

        {view === 'admin' && isAdmin && (
          <>
            <h2 className="mb-5 font-display text-2xl font-bold text-slate-900">Admin — manage events</h2>
            <AdminPanel refreshKey={refreshKey} onNotify={(m) => notify(m)} />
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        TicketBook · Event Ticket Booking System — React, Express, SQLite. Bookings are confirmed instantly and seats update in real time.
      </footer>

      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-[60] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-lift ${
            toast.kind === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}
          role="status"
        >
          {toast.kind === 'success' ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <AlertTriangle className="h-5 w-5 shrink-0" />}
          <span className="flex-1">{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss" className="opacity-80 transition hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
          onNotify={(m) => notify(m)}
        />
      )}

      {bookingEvent && (
        <BookModal
          event={bookingEvent}
          onClose={() => { setBookingEvent(null); setRefreshKey((k) => k + 1); }}
          onBooked={handleBooked}
          onDone={() => { setBookingEvent(null); setRefreshKey((k) => k + 1); navigate('bookings'); }}
        />
      )}
    </div>
  );
}
