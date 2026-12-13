export function formatPrice(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isPast(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-lime-100 text-lime-700',
  conference: 'bg-emerald-100 text-emerald-700',
  sports: 'bg-teal-100 text-teal-700',
  sport: 'bg-teal-100 text-teal-700',
  theatre: 'bg-green-100 text-green-700',
  theater: 'bg-green-100 text-green-700',
  other: 'bg-emerald-50 text-emerald-600',
};

export function categoryStyle(category: string): string {
  return CATEGORY_STYLES[category?.toLowerCase()] ?? 'bg-emerald-100 text-emerald-700';
}
