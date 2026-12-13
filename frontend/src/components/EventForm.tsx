import { useState, type FormEvent } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import type { EventPayload } from '../api/client';
import type { EventItem } from '../types';

interface Props {
  initial: EventItem | null; // null => create mode
  onClose: () => void;
  onSubmit: (payload: EventPayload) => Promise<void>;
}

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'];

/** Convert an ISO datetime to the value format expected by <input type="datetime-local">. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EventForm({ initial, onClose, onSubmit }: Props) {
  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [venue, setVenue] = useState(initial?.venue ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'concert');
  const [dateTime, setDateTime] = useState(initial ? toLocalInput(initial.dateTime) : '');
  const [price, setPrice] = useState(initial ? String(initial.price) : '');
  const [seats, setSeats] = useState(initial ? String(initial.seatsAvailable) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const inputCls =
    'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const priceNum = Number(price);
    const seatsNum = Number(seats);
    if (!dateTime || Number.isNaN(new Date(dateTime).getTime())) return setError('Please pick a valid date and time.');
    if (!Number.isFinite(priceNum) || priceNum < 0) return setError('Price must be a number of 0 or more.');
    if (!Number.isInteger(seatsNum) || seatsNum < 0) return setError('Seats available must be a whole number of 0 or more.');
    setBusy(true);
    try {
      await onSubmit({
        code: code.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        dateTime: new Date(dateTime).toISOString(),
        price: priceNum,
        seatsAvailable: seatsNum,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the event.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="nice-scroll max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 modal3d glow3d sm:rounded-3xl">
        <div className="flex items-start justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900">{initial ? 'Update event' : 'Add a new event'}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Event code *
            <input className={`${inputCls} mt-1 font-mono`} value={code} onChange={(e) => setCode(e.target.value)} required placeholder="MUS-2026-099" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Category *
            <select className={`${inputCls} mt-1`} value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Event name *
            <input className={`${inputCls} mt-1`} value={name} onChange={(e) => setName(e.target.value)} required placeholder="Neon Pulse Live in Concert" />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Venue *
            <input className={`${inputCls} mt-1`} value={venue} onChange={(e) => setVenue(e.target.value)} required placeholder="City Arena" />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Date &amp; time *
            <input type="datetime-local" className={`${inputCls} mt-1`} value={dateTime} onChange={(e) => setDateTime(e.target.value)} required />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Ticket price (₹) *
            <input type="number" min="0" step="any" className={`${inputCls} mt-1`} value={price} onChange={(e) => setPrice(e.target.value)} required placeholder="999" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Seats available *
            <input type="number" min="0" step="1" className={`${inputCls} mt-1`} value={seats} onChange={(e) => setSeats(e.target.value)} required placeholder="100" />
          </label>
        </div>

        <p className="mt-2 text-xs text-slate-400">Event codes must be unique — the API rejects duplicates with a clear error.</p>
        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">{error}</p>}

        <div className="mt-5 flex gap-2.5">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-lime-600 btn3d py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {initial ? 'Save changes' : 'Add event'}
          </button>
        </div>
      </form>
    </div>
  );
}
