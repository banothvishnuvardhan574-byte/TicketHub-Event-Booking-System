import { Armchair, CalendarDays, Clock3, MapPin, Ticket } from 'lucide-react';
import type { EventItem } from '../types';
import { categoryStyle, formatDate, formatPrice, isPast } from '../utils/format';

interface Props {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export default function EventCard({ event, onBook }: Props) {
  const started = isPast(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const disabled = started || soldOut;
  const d = new Date(event.dateTime);
  const day = Number.isNaN(d.getTime()) ? '—' : String(d.getDate());
  const month = Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-IN', { month: 'short' });
  const time = Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const seatPct = Math.max(4, Math.min(100, (event.seatsAvailable / Math.max(100, event.seatsAvailable)) * 100));

  return (
    <article className="card3d group flex flex-col rounded-3xl border border-lime-100 bg-white p-5">
      <div className="tz-10 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="tz-30 grad-main grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-600 to-lime-500 text-white shadow-lg shadow-lime-500/40">
            <div className="text-center leading-none">
              <div className="font-display text-lg font-bold">{day}</div>
              <div className="text-[10px] font-semibold uppercase tracking-wider">{month}</div>
            </div>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${categoryStyle(event.category)}`}>
            {event.category}
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-400" title="Event code">{event.code}</span>
      </div>

      <h3 className="tz-10 mt-4 font-display text-lg font-bold leading-snug text-slate-900">{event.name}</h3>

      <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
        <li className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-emerald-500" /> {event.venue}</li>
        <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-emerald-500" /> {formatDate(event.dateTime)}</li>
        <li className="flex items-center gap-2"><Clock3 className="h-4 w-4 shrink-0 text-emerald-500" /> {time}</li>
      </ul>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="inline-flex items-center gap-1 text-slate-500"><Armchair className="h-3.5 w-3.5" /> Seats available</span>
          <span className={soldOut ? 'font-bold text-rose-600' : event.seatsAvailable <= 10 ? 'font-bold text-amber-600' : 'text-slate-700'}>
            {soldOut ? 'Sold out' : `${event.seatsAvailable} left`}
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${soldOut ? 'bg-rose-400' : event.seatsAvailable <= 10 ? 'bg-amber-400' : 'bg-gradient-to-r from-emerald-500 to-lime-500'}`}
            style={{ width: `${soldOut ? 0 : seatPct}%` }}
          />
        </div>
        {event.seatsAvailable > 0 && event.seatsAvailable <= 10 && !started && (
          <p className="mt-1 text-[11px] font-semibold text-amber-600">Hurry — almost sold out!</p>
        )}
      </div>

      <div className="tz-20 mt-auto flex items-center justify-between gap-3 pt-5">
        <div>
          <div className="font-display text-xl font-bold text-slate-900">{formatPrice(event.price)}</div>
          <div className="text-[11px] text-slate-400">per ticket</div>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onBook(event)}
          className="btn3d inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-lime-600 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300"
        >
          <Ticket className="h-4 w-4" />
          {started ? 'Event started' : soldOut ? 'Sold out' : 'Book'}
        </button>
      </div>
    </article>
  );
}
