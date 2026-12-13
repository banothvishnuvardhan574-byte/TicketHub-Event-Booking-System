import { useMemo, useState } from 'react';
import { CheckCircle2, Loader2, MapPin, Minus, Plus, Ticket, X } from 'lucide-react';
import { api } from '../api/client';
import type { Booking, EventItem } from '../types';
import { formatDateTime, formatPrice } from '../utils/format';

interface Props {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
  onDone?: () => void;
}

export default function BookModal({ event, onClose, onBooked, onDone }: Props) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);

  const total = useMemo(() => Math.round(event.price * tickets * 100) / 100, [event.price, tickets]);
  const invalid = tickets < 1 || !Number.isInteger(tickets) || tickets > event.seatsAvailable;

  const confirm = async () => {
    setError('');
    if (invalid) {
      setError(`Please choose between 1 and ${event.seatsAvailable} ticket(s).`);
      return;
    }
    setBusy(true);
    try {
      const booking = await api.book(event.id, tickets);
      setDone(booking);
      onBooked(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-6 modal3d glow3d sm:rounded-3xl">
        {done ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <h2 className="mt-3 font-display text-xl font-bold text-slate-900">Booking confirmed!</h2>
            <p className="mt-1 text-sm text-slate-500">Booking #{done.id} · {done.tickets} ticket(s) for {event.name}</p>
            <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-left text-sm">
              <div className="flex justify-between py-1"><span className="text-slate-500">Total paid</span><span className="font-bold">{formatPrice(done.totalPrice)}</span></div>
              <div className="flex justify-between py-1"><span className="text-slate-500">Status</span><span className="font-semibold capitalize text-emerald-600">{done.status}</span></div>
              <div className="flex justify-between py-1"><span className="text-slate-500">Booked at</span><span>{formatDateTime(done.bookedAt)}</span></div>
            </div>
            <button type="button" onClick={onDone ?? onClose} className="mt-5 w-full rounded-xl bg-gradient-to-r from-emerald-600 to-lime-600 btn3d py-2.5 text-sm font-semibold text-white transition hover:opacity-90">
              Done — view My Bookings
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700">{event.category}</span>
                <h2 className="mt-2 font-display text-xl font-bold leading-snug text-slate-900">{event.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin className="h-4 w-4 text-emerald-500" /> {event.venue} · {formatDateTime(event.dateTime)}</p>
              </div>
              <button type="button" onClick={onClose} className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5">
              <label className="text-sm font-semibold text-slate-700" htmlFor="ticket-count">How many tickets?</label>
              <div className="mt-2 flex items-center gap-3">
                <button type="button" onClick={() => setTickets((t) => Math.max(1, t - 1))} className="grid h-11 w-11 place-items-center rounded-full border border-slate-300 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40" disabled={tickets <= 1} aria-label="One fewer ticket">
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id="ticket-count"
                  type="number"
                  min={1}
                  max={event.seatsAvailable}
                  value={tickets}
                  onChange={(e) => setTickets(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-lg font-bold outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <button type="button" onClick={() => setTickets((t) => Math.min(event.seatsAvailable, t + 1))} className="grid h-11 w-11 place-items-center rounded-full border border-slate-300 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40" disabled={tickets >= event.seatsAvailable} aria-label="One more ticket">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">{event.seatsAvailable} seat(s) available · {formatPrice(event.price)} each</p>
              {invalid && tickets >= 1 && tickets > event.seatsAvailable && (
                <p className="mt-1 text-xs font-medium text-rose-600">You cannot book more tickets than seats available.</p>
              )}
            </div>

            <div className="mt-5 space-y-1 rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">{formatPrice(event.price)} × {Number.isFinite(tickets) ? tickets : 0}</span><span>{formatPrice(total)}</span></div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-display text-base font-bold text-slate-900"><span>Total</span><span>{formatPrice(total)}</span></div>
            </div>

            {error && <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">{error}</p>}

            <button
              type="button"
              onClick={confirm}
              disabled={busy || invalid}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-lime-600 btn3d py-3 text-sm font-semibold text-white shadow transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ticket className="h-4 w-4" />}
              Confirm booking · {formatPrice(total)}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
