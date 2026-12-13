import { useState, type FormEvent } from 'react';
import { Loader2, ShieldCheck, Ticket, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface Props {
  onClose: () => void;
  onNotify: (message: string) => void;
}

type Mode = 'login' | 'register';

export default function AuthModal({ onClose, onNotify }: Props) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'register') {
        await register(name.trim(), email.trim(), password);
        onNotify('Account created — welcome to TicketBook!');
      } else {
        await login(email.trim(), password);
        onNotify('Logged in successfully.');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="nice-scroll max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 modal3d glow3d sm:rounded-3xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <Ticket className="h-4 w-4 text-emerald-500" /> Book tickets in under a minute.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-full bg-slate-100 p-1 text-sm font-medium">
          {(['login', 'register'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(''); }}
              className={`rounded-full py-1.5 capitalize transition ${mode === m ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}
            >
              {m}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3.5">
          {mode === 'register' && (
            <label className="block text-sm font-medium text-slate-700">
              Full name
              <input className={`${inputCls} mt-1`} value={name} onChange={(e) => setName(e.target.value)} required placeholder="Ada Lovelace" autoComplete="name" />
            </label>
          )}
          <label className="block text-sm font-medium text-slate-700">
            Email
            <input type="email" className={`${inputCls} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" autoComplete="email" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Password
            <input type="password" className={`${inputCls} mt-1`} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} placeholder="At least 6 characters" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </label>
          {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-lime-600 btn3d py-2.5 text-sm font-semibold text-white shadow transition hover:opacity-90 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Login' : 'Register'}
          </button>
        </form>

        <div className="mt-5 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Demo accounts (one-click fill)</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" onClick={() => fillDemo('user@demo.com', 'User123!')} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:shadow">
              <UserRound className="h-3.5 w-3.5 text-emerald-500" /> Demo user
            </button>
            <button type="button" onClick={() => fillDemo('admin@demo.com', 'Admin123!')} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:shadow">
              <ShieldCheck className="h-3.5 w-3.5 text-lime-500" /> Demo admin
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Seeded locally by the backend — then press Login. Admins can add / edit / delete events and add seats.
          </p>
        </div>
      </div>
    </div>
  );
}
