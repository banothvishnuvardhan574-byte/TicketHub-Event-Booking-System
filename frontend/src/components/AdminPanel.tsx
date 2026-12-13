import { useCallback, useEffect, useState } from 'react';
import { Armchair, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, type EventPayload } from '../api/client';
import type { EventItem } from '../types';
import { categoryStyle, formatDateTime, formatPrice, isPast } from '../utils/format';
import EventForm from './EventForm';

interface Props {
  onNotify: (message: string) => void;
  refreshKey: number;
}

export default function AdminPanel({ onNotify, refreshKey }: Props) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [addSeats, setAddSeats] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEvents(await api.listEvents({ all: 'true' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (ev: EventItem) => { setEditing(ev); setFormOpen(true); };

  const handleSubmit = async (payload: EventPayload) => {
    if (editing) {
      await api.updateEvent(editing.id, payload);
      onNotify(`Event '${payload.name}' updated.`);
    } else {
      await api.createEvent(payload);
      onNotify(`Event '${payload.name}' created.`);
    }
    await load();
  };

  const handleDelete = async (ev: EventItem) => {
    if (!window.confirm(`Delete '${ev.name}' permanently? Its bookings will also be removed.`)) return;
    setBusyId(ev.id);
    try {
      await api.deleteEvent(ev.id);
      onNotify(`Event '${ev.name}' deleted.`);
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddSeats = async (ev: EventItem) => {
    const seats = Number(addSeats[ev.id]);
    if (!Number.isInteger(seats) || seats < 1) {
      onNotify('Enter a whole number of seats (at least 1) to add.');
      return;
    }
    setBusyId(ev.id);
    try {
      await api.addSeats(ev.id, seats);
      onNotify(`Added ${seats} seat(s) to '${ev.name}'.`);
      setAddSeats((prev) => ({ ...prev, [ev.id]: '' }));
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add seats.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center gap-2 py-20 text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> Loading events…</div>;
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{events.length} event(s) — including past events. Changes apply instantly to the storefront.</p>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-lime-600 btn3d px-4 py-2.5 text-sm font-semibold text-white shadow transition hover:opacity-90">
          <Plus className="h-4 w-4" /> Add event
        </button>
      </div>

      {error && <p className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}

      {events.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">No events yet — add your first event above.</div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white glow3d">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Event</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Seats</th>
                <th className="px-4 py-3 font-semibold">Add seats</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900">{ev.name}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono">{ev.code}</span>·<span>{ev.venue}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${categoryStyle(ev.category)}`}>{ev.category}</span>
                      {isPast(ev.dateTime) && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-500">Past</span>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{formatDateTime(ev.dateTime)}</td>
                  <td className="px-4 py-3.5 font-medium text-slate-800">{formatPrice(ev.price)}</td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex items-center gap-1.5 font-semibold ${ev.seatsAvailable === 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                      <Armchair className="h-4 w-4" /> {ev.seatsAvailable}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="50"
                        value={addSeats[ev.id] ?? ''}
                        onChange={(e) => setAddSeats((prev) => ({ ...prev, [ev.id]: e.target.value }))}
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                        aria-label={`Seats to add for ${ev.name}`}
                      />
                      <button
                        type="button"
                        disabled={busyId === ev.id}
                        onClick={() => handleAddSeats(ev)}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
                      >
                        Add
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button type="button" onClick={() => openEdit(ev)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button type="button" disabled={busyId === ev.id} onClick={() => handleDelete(ev)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50">
                        {busyId === ev.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && <EventForm initial={editing} onClose={() => setFormOpen(false)} onSubmit={handleSubmit} />}
    </div>
  );
}
