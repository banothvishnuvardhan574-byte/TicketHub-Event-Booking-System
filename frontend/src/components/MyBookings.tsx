import { useCallback, useEffect, useState } from 'react';
import { CalendarX2, Loader2, MapPin, Ticket, TicketX } from 'lucide-react';
import { api } from '../api/client';
import type { Booking } from '../types';
import { formatDateTime, formatPrice, isPast } from '../utils/format';

interface Props {
  onNotify: (message: string) => void;
  onBrowseEvents: () => void;
  refreshKey: number;
}

export default function MyBookings({ onNotify, onBrowseEvents, refreshKey }: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBookings(await api.myBookings());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const canCancel = (b: Booking) => b.status === 'confirmed' && !!b.eventDateTime && !isPast(b.eventDateTime);

  const cancel = async (booking: Booking) => {
    if (!window.confirm(`Cancel this booking for ${booking.eventName ?? 'this event'}? Your tickets will be released.`)) return;
    setCancellingId(booking.id);
    try {
      await api.cancelBooking(booking.id);
      onNotify('Booking cancelled — seats have been returned.');
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading your bookings…
      </div>
    );
  }
  if (error) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="font-medium text-rose-700">{error}</p>
        <button type="button" onClick={load} className="mt-3 rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white">Try again</button>
      </div>
    );
  }
  if (bookings.length === 0) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <Ticket className="mx-auto h-10 w-10 text-slate-300" />
        <h3 className="mt-3 font-display text-lg font-bold text-slate-900">No bookings yet</h3>
        <p className="mt-1 text-sm text-slate-500">When you book tickets they will show up here.</p>
        <button type="button" onClick={onBrowseEvents} className="mt-4 rounded-full bg-gradient-to-r from-emerald-600 to-lime-600 btn3d px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90">
          Browse events
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {bookings.map((b) => (
        <article key={b.id} className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 card3d sm:flex-row sm:items-center">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            {b.status === 'cancelled' ? <TicketX className="h-6 w-6" /> : <Ticket className="h-6 w-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-slate-900">{b.eventName ?? b.event?.name ?? 'Event'}</h3>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${b.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                {b.status}
              </span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {b.venue ?? b.event?.venue ?? '—'}</span>
              <span>{b.eventDateTime ? formatDateTime(b.eventDateTime) : ''}</span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Booking #{b.id} · {b.tickets} ticket(s) · booked {formatDateTime(b.bookedAt)}
            </p>
          </div>
          <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
            <div className="font-display text-lg font-bold text-slate-900">{formatPrice(b.totalPrice)}</div>
            {canCancel(b) ? (
              <button
                type="button"
                disabled={cancellingId === b.id}
                onClick={() => cancel(b)}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
              >
                {cancellingId === b.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarX2 className="h-4 w-4" />}
                Cancel
              </button>
            ) : (
              b.status === 'confirmed' && <span className="text-xs text-slate-400">Event has started</span>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
