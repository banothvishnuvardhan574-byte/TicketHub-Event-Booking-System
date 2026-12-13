import { useEffect, useState } from 'react';
import { CalendarRange, LogIn, LogOut, ShieldCheck, Ticket, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { View } from '../types';

interface Props {
  view: View;
  onNavigate: (view: View) => void;
  onOpenAuth: () => void;
  onNotify: (message: string) => void;
}

const NAV: Array<{ view: View; label: string }> = [
  { view: 'events', label: 'Events' },
  { view: 'bookings', label: 'My Bookings' },
];

type ThemeName = 'green' | 'pink' | 'ocean';

const THEMES: Array<{ id: ThemeName; label: string; from: string; to: string }> = [
  { id: 'green', label: 'Green combo (emerald + lime)', from: '#059669', to: '#84cc16' },
  { id: 'pink', label: 'Pink & violet combo', from: '#7c3aed', to: '#db2777' },
  { id: 'ocean', label: 'Ocean combo (sky + cyan)', from: '#0284c7', to: '#06b6d4' },
];

/** Colour-combo switcher: sets <html data-theme> and persists the choice. */
function ThemeSwitcher() {
  const [theme, setTheme] = useState<ThemeName>(
    () => (localStorage.getItem('ticketbook_theme') as ThemeName | null) ?? 'green',
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('ticketbook_theme', theme);
  }, [theme]);

  return (
    <div className="flex items-center gap-1.5" role="group" aria-label="Colour combo">
      <span className="hidden text-[11px] font-semibold uppercase tracking-wider text-slate-300 md:inline">Combo</span>
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          title={t.label}
          aria-label={t.label}
          aria-pressed={theme === t.id}
          onClick={() => setTheme(t.id)}
          className={`h-6 w-6 rounded-full border-2 transition ${
            theme === t.id ? 'scale-110 border-white shadow-lg shadow-black/40' : 'border-white/30 hover:scale-105'
          }`}
          style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
        />
      ))}
    </div>
  );
}

export default function Header({ view, onNavigate, onOpenAuth, onNotify }: Props) {
  const { user, isAdmin, logout } = useAuth();

  const handleLogout = () => {
    logout();
    onNavigate('events');
    onNotify('You have been logged out.');
  };

  return (
    <header className="site-header sticky top-0 z-40 border-b border-white/10 text-white backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('events')}
          className="flex items-center gap-2 font-display text-lg font-bold tracking-tight"
        >
          <span className="grad-main grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-lime-500 shadow-lg shadow-lime-500/40">
            <Ticket className="h-5 w-5" aria-hidden />
          </span>
          Ticket<span className="theme-accent text-lime-400">Book</span>
        </button>

        <nav className="ml-2 flex items-center gap-1" aria-label="Primary">
          {NAV.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                view === item.view ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.view === 'events' ? (
                <span className="inline-flex items-center gap-1.5"><CalendarRange className="h-4 w-4" /> {item.label}</span>
              ) : (
                item.label
              )}
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                view === 'admin' ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Admin</span>
            </button>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <ThemeSwitcher />
          {user ? (
            <>
              <span className="hidden items-center gap-2 text-sm text-slate-300 sm:flex">
                <UserRound className="h-4 w-4" />
                <span className="max-w-[180px] truncate font-medium text-white">{user.name}</span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                  {user.role}
                </span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-sm font-medium transition hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-full btn3d bg-gradient-to-r from-emerald-500 to-lime-500 px-4 py-1.5 text-sm font-semibold shadow transition hover:opacity-90"
            >
              <LogIn className="h-4 w-4" /> Login / Register
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
