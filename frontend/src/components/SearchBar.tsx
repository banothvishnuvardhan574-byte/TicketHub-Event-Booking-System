import { CalendarDays, MapPin, RotateCcw, Search, Tag } from 'lucide-react';
import { EMPTY_FILTERS, type EventFilters } from '../types';

interface Props {
  filters: EventFilters;
  categories: string[];
  onChange: (filters: EventFilters) => void;
}

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pl-9 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';
const plainInputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

function Field({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
      {label}
      <span className="relative mt-1.5 block font-normal normal-case tracking-normal">
        {icon}
        {children}
      </span>
    </label>
  );
}

export default function SearchBar({ filters, categories, onChange }: Props) {
  const set = (patch: Partial<EventFilters>) => onChange({ ...filters, ...patch });
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 glow3d sm:p-5" aria-label="Search and filter events">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Event name" icon={<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}>
          <input className={inputCls} placeholder="Search concerts, talks…" value={filters.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Venue" icon={<MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}>
          <input className={inputCls} placeholder="City, arena, hall…" value={filters.venue} onChange={(e) => set({ venue: e.target.value })} />
        </Field>
        <Field label="Category" icon={<Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}>
          <select className={inputCls} value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Date from" icon={<CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}>
          <input type="date" className={inputCls} value={filters.dateFrom} onChange={(e) => set({ dateFrom: e.target.value })} />
        </Field>
        <Field label="Date to" icon={<CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}>
          <input type="date" className={inputCls} value={filters.dateTo} onChange={(e) => set({ dateTo: e.target.value })} />
        </Field>
        <Field label="Min price (₹)">
          <input type="number" min="0" className={plainInputCls} placeholder="No min" value={filters.minPrice} onChange={(e) => set({ minPrice: e.target.value })} />
        </Field>
        <Field label="Max price (₹)">
          <input type="number" min="0" className={plainInputCls} placeholder="No max" value={filters.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })} />
        </Field>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            disabled={!isFiltered}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            <RotateCcw className="h-4 w-4" /> Clear filters
          </button>
        </div>
      </div>
    </section>
  );
}
