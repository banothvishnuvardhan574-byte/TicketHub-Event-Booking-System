import { useEffect, useId, useRef, useState } from 'react'
import axios from 'axios'
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { CalendarDays, LogOut, Pencil, Plus, Search, Ticket, Trash2, Users, X } from 'lucide-react'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8001' })

function authHeader() {
  const token = localStorage.getItem('token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function errorMessage(error) {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (!error.response) return 'Could not reach the booking service. Check that the backend is running.'
  return 'Something went wrong. Please try again.'
}

function getEvents(params = {}) {
  return api.get('/api/events/search', {params, headers: authHeader()})
}

function eventSearchParams(filters) {
  return Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => value)
      .map(([key, value]) => [
        key,
        key === 'date_from' || key === 'date_to' ? new Date(value).toISOString() : value,
      ]),
  )
}

function ticketQrPayload(booking, ticket) {
  return JSON.stringify({
    ticket_code: ticket.ticket_code,
    booking_id: booking.id,
    ticket_number: ticket.ticket_number,
    event: booking.event.name,
    category: booking.event.category,
    venue: booking.event.venue,
    starts_at: booking.event.starts_at,
  })
}

function Shell({ children, isAdmin, onLogout }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold text-indigo-700">
            <Ticket size={26} /> TicketHub
          </Link>
          <nav className="flex items-center gap-2 text-sm font-semibold">
            <Link className="rounded-lg px-3 py-2 hover:bg-slate-100" to="/">Events</Link>
            <Link className="rounded-lg px-3 py-2 hover:bg-slate-100" to="/bookings">My bookings</Link>
            {isAdmin && <Link className="rounded-lg px-3 py-2 text-indigo-700 hover:bg-indigo-50" to="/admin">Admin</Link>}
            <button onClick={onLogout} className="ml-2 flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
              <LogOut size={16}/> Logout
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}

function Modal({ open, title, onClose, children }) {
  const dialogRef = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-transparent p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60"
    >
      <section className="rounded-2xl bg-white p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
      const { data } = await api.post(path, form)
      if (mode === 'register') {
        setMode('login')
        setError('Account created. Please log in.')
        return
      }
      onAuth(data)
      navigate('/')
    } catch (e) { setError(errorMessage(e)) }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[linear-gradient(135deg,#eef2ff,#fafafa)] px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl shadow-indigo-100">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-indigo-600 text-white"><Ticket /></div>
          <h1 className="text-3xl font-bold">Welcome to TicketHub</h1>
          <p className="mt-2 text-slate-500">{mode === 'login' ? 'Sign in to discover events' : 'Create your account'}</p>
        </div>
        <label className="mb-4 block text-sm font-semibold">Email
          <input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})}
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"/>
        </label>
        <label className="mb-5 block text-sm font-semibold">Password
          <input required minLength={8} type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})}
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"/>
        </label>
        {error && <p className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <button className="w-full rounded-xl bg-indigo-600 py-3 font-bold text-white hover:bg-indigo-700">
          {mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
        <button type="button" onClick={() => {setMode(mode === 'login' ? 'register' : 'login'); setError('')}}
          className="mt-5 w-full text-sm font-semibold text-indigo-700">
          {mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}
        </button>
      </form>
    </div>
  )
}

function Events() {
  const [events, setEvents] = useState([])
  const [filters, setFilters] = useState({
    name: '', venue: '', category: '', date_from: '', date_to: '', min_price: '', max_price: '',
  })
  const [message, setMessage] = useState('')
  const [ticketCounts, setTicketCounts] = useState({})
  const [bookingSelection, setBookingSelection] = useState(null)
  const [bookingError, setBookingError] = useState('')
  const [bookingLoading, setBookingLoading] = useState(false)
  const [appliedFilters, setAppliedFilters] = useState({})
  const [lastUpdated, setLastUpdated] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function refresh() {
      try {
        const { data } = await getEvents(appliedFilters)
        if (!active) return
        setEvents(data)
        setMessage('')
        setLastUpdated(new Date())
      } catch (error) {
        if (active) setMessage(errorMessage(error))
      } finally {
        if (active) setLoading(false)
      }
    }

    refresh()
    const interval = window.setInterval(refresh, 15000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [appliedFilters])

  function load() {
    setLoading(true)
    setMessage('')
    setAppliedFilters(eventSearchParams(filters))
  }

  function clearFilters() {
    setFilters({name: '', venue: '', category: '', date_from: '', date_to: '', min_price: '', max_price: ''})
    setMessage('')
    setLoading(true)
    setAppliedFilters({})
  }

  function reviewBooking(event) {
    const tickets = Number(ticketCounts[event.id] || 1)
    setBookingError('')
    setBookingSelection({event, tickets})
  }

  async function confirmBooking() {
    if (!bookingSelection) return
    const {event, tickets} = bookingSelection
    setBookingError('')
    setBookingLoading(true)
    try {
      const {data} = await api.post(`/api/events/${event.id}/book`, {tickets}, {headers: authHeader()})
      window.location.assign(data.checkout_url)
    } catch (error) {
      setBookingError(errorMessage(error))
    } finally {
      setBookingLoading(false)
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-semibold text-indigo-600">Discover experiences</p>
          <h1 className="mt-1 text-4xl font-bold">Upcoming events</h1>
        </div>
        <p className="flex items-center gap-2 text-sm font-medium text-emerald-700" aria-live="polite">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
          Live availability · updates every 15 seconds
          {lastUpdated && <span className="text-slate-500">· {lastUpdated.toLocaleTimeString()}</span>}
        </p>
      </div>
      <div className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4">
        <input aria-label="Name" placeholder="Event name" value={filters.name} onChange={e=>setFilters({...filters,name:e.target.value})} className="rounded-lg border px-3 py-2"/>
        <input aria-label="Venue" placeholder="Venue" value={filters.venue} onChange={e=>setFilters({...filters,venue:e.target.value})} className="rounded-lg border px-3 py-2"/>
        <select aria-label="Category" value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})} className="rounded-lg border px-3 py-2">
          <option value="">All categories</option>{['concert','conference','sports','theatre'].map(v=><option key={v}>{v}</option>)}
        </select>
        <input aria-label="Date from" type="datetime-local" value={filters.date_from} onChange={e=>setFilters({...filters,date_from:e.target.value})} className="rounded-lg border px-3 py-2"/>
        <input aria-label="Date to" type="datetime-local" value={filters.date_to} onChange={e=>setFilters({...filters,date_to:e.target.value})} className="rounded-lg border px-3 py-2"/>
        <input aria-label="Minimum price" type="number" min="0" placeholder="Min price" value={filters.min_price} onChange={e=>setFilters({...filters,min_price:e.target.value})} className="rounded-lg border px-3 py-2"/>
        <input aria-label="Maximum price" type="number" min="0" placeholder="Max price" value={filters.max_price} onChange={e=>setFilters({...filters,max_price:e.target.value})} className="rounded-lg border px-3 py-2"/>
        <div className="flex gap-2">
          <button onClick={load} disabled={loading} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white disabled:opacity-60"><Search size={17}/> {loading ? 'Loading...' : 'Search'}</button>
          <button onClick={clearFilters} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700">Clear</button>
        </div>
      </div>
      {message && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{message}</p>}
      {loading && events.length === 0 && <p role="status" className="mb-5 text-sm text-slate-500">Loading events…</p>}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {events.map(event => {
          const started = new Date(event.starts_at) <= new Date()
          const soldOut = event.seats_available === 0
          const tickets = Number(ticketCounts[event.id] || 1)
          const invalidTicketCount = !Number.isInteger(tickets) || tickets < 1 || tickets > event.seats_available
          return (
            <article key={event.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="h-32 bg-[linear-gradient(135deg,#4f46e5,#8b5cf6)] p-5 text-white">
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase">{event.category}</span>
              </div>
              <div className="p-5">
                <h2 className="text-xl font-bold">{event.name}</h2>
                <p className="mt-2 text-sm text-slate-500">{event.venue}</p>
                <p className="mt-3 flex items-center gap-2 text-sm font-semibold"><CalendarDays size={16}/>{new Date(event.starts_at).toLocaleString()}</p>
                <div className="mt-5 flex items-center justify-between">
                  <div><p className="text-xs text-slate-500">From</p><p className="text-lg font-bold">₹{Number(event.price).toFixed(2)}</p></div>
                  <p className="text-sm text-slate-500">{event.seats_available} seats</p>
                </div>
                <div className="mt-4 flex gap-2">
                  <input aria-label={`Tickets for ${event.name}`} type="number" min="1" max={event.seats_available} step="1" value={ticketCounts[event.id] || 1} onChange={e=>setTicketCounts({...ticketCounts,[event.id]:e.target.value})}
                    className="w-20 rounded-lg border px-3 py-2"/>
                  <button disabled={soldOut || started || invalidTicketCount} onClick={()=>reviewBooking(event)} className="flex-1 rounded-lg bg-indigo-600 py-2 font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300">
                    {soldOut ? 'Sold out' : started ? 'Started' : 'Review booking'}
                  </button>
                </div>
                <p className="mt-2 text-center text-xs text-slate-500">Secure checkout powered by Stripe</p>
              </div>
            </article>
          )
        })}
      </div>
      {!loading && events.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Ticket className="mx-auto text-slate-400" size={34}/>
          <h2 className="mt-3 text-xl font-bold">No events found</h2>
          <p className="mt-2 text-slate-500">Try different filters, or ask an administrator to add upcoming events.</p>
        </div>
      )}
      <Modal
        open={Boolean(bookingSelection)}
        title="Review your booking"
        onClose={() => {
          if (!bookingLoading) {
            setBookingSelection(null)
            setBookingError('')
          }
        }}
      >
        {bookingSelection && (
          <>
            <div className="rounded-xl bg-indigo-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">{bookingSelection.event.category}</p>
              <h3 className="mt-1 text-lg font-bold">{bookingSelection.event.name}</h3>
              <p className="mt-1 text-sm text-slate-600">{bookingSelection.event.venue}</p>
              <p className="mt-2 text-sm text-slate-600">{new Date(bookingSelection.event.starts_at).toLocaleString()}</p>
            </div>
            <div className="my-5 flex items-center justify-between border-b border-slate-200 pb-4">
              <span className="text-slate-600">{bookingSelection.tickets} ticket(s)</span>
              <span className="text-xl font-bold">₹{(Number(bookingSelection.event.price) * bookingSelection.tickets).toFixed(2)}</span>
            </div>
            <p className="mb-5 text-sm text-slate-500">You’ll continue to Stripe’s secure checkout. Your booking is confirmed after payment.</p>
            {bookingError && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{bookingError}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" disabled={bookingLoading} onClick={() => setBookingSelection(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50">Back</button>
              <button type="button" disabled={bookingLoading} onClick={confirmBooking} className="rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white disabled:cursor-wait disabled:opacity-60">
                {bookingLoading ? 'Opening checkout…' : 'Continue to checkout'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}

function Bookings() {
  const [bookings, setBookings] = useState([])
  const [message, setMessage] = useState('')
  const paymentReturn = new URLSearchParams(window.location.search).get('payment')
  async function load() {
    const {data}=await api.get('/api/bookings/me',{headers:authHeader()})
    setBookings(data)
    return data
  }
  useEffect(()=>{
    let interval
    let attempts = 0
    const refresh = () => load()
      .then(data => {
        if (!data.some(booking => booking.payment?.status === 'pending')) {
          window.clearInterval(interval)
        }
      })
      .catch(e=>setMessage(errorMessage(e)))
    refresh()
    if (paymentReturn === 'success') {
      interval = window.setInterval(() => {
        attempts += 1
        refresh()
        if (attempts >= 10) window.clearInterval(interval)
      }, 3000)
    }
    return () => window.clearInterval(interval)
  }, [paymentReturn])
  async function cancel(id) {
    try {
      await api.post(`/api/bookings/${id}/cancel`,{}, {headers:authHeader()})
      setMessage('Booking cancelled and refund requested')
      load()
    } catch(e) {setMessage(errorMessage(e))}
  }
  return (
    <>
      <h1 className="mb-6 text-4xl font-bold">My bookings</h1>
      {paymentReturn === 'success' && bookings.some(booking => booking.payment?.status === 'pending') && <p className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">Confirming your payment and generating your tickets…</p>}
      {message && <p className="mb-5 rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold">{message}</p>}
      <div className="space-y-4">
        {bookings.map(b=>(
          <article key={b.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div><p className="text-xs font-bold uppercase text-indigo-600">Booking #{b.id}</p><h2 className="mt-1 text-xl font-bold">{b.event.name}</h2><p className="mt-1 text-sm text-slate-500">{b.tickets} ticket(s) · ₹{Number(b.total_price).toFixed(2)} · {b.event.venue}</p></div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${b.status==='confirmed'?'bg-emerald-100 text-emerald-700':b.status==='pending'?'bg-amber-100 text-amber-800':'bg-slate-100 text-slate-600'}`}>{b.status}</span>
                {b.payment && <span className="text-xs font-semibold capitalize text-slate-500">Payment: {b.payment.status}</span>}
                {b.status==='confirmed' && new Date(b.event.starts_at)>new Date() && <button onClick={()=>cancel(b.id)} className="rounded-lg border border-rose-200 px-3 py-2 font-semibold text-rose-600">Cancel & refund</button>}
              </div>
            </div>
            {b.status === 'confirmed' && b.tickets_issued?.length > 0 && (
              <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                {b.tickets_issued.map(ticket => (
                  <div key={ticket.ticket_code} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <QRCodeSVG value={ticketQrPayload(b, ticket)} size={76} level="M" aria-label={`QR code for ticket ${ticket.ticket_number}`}/>
                    <div className="min-w-0">
                      <p className="font-bold">{b.event.category[0].toUpperCase()+b.event.category.slice(1)} ticket #{ticket.ticket_number}</p>
                      <p className="mt-1 text-xs text-slate-500">{new Date(b.event.starts_at).toLocaleString()}</p>
                      <p className="mt-1 break-all font-mono text-[10px] text-slate-400">{ticket.ticket_code}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  )
}

function Admin() {
  const empty = {code:'',name:'',venue:'',category:'concert',starts_at:'',price:'',seats_available:''}
  const [form,setForm]=useState(empty); const [events,setEvents]=useState([]); const [message,setMessage]=useState('')
  const [editing,setEditing]=useState(null)
  const [saving,setSaving]=useState(false)

  function datetimeForInput(value) {
    const date = new Date(value)
    const offset = date.getTimezoneOffset() * 60000
    return new Date(date.getTime() - offset).toISOString().slice(0, 16)
  }

  async function load(){const {data}=await api.get('/api/events',{headers:authHeader()});setEvents(data)}
  useEffect(()=>{
    let active = true
    api.get('/api/events',{headers:authHeader()})
      .then(({data})=>{if(active)setEvents(data)})
      .catch(error=>{if(active)setMessage(errorMessage(error))})
    return ()=>{active=false}
  },[])
  async function create(e){e.preventDefault();try{await api.post('/api/events',{...form,price:Number(form.price),seats_available:Number(form.seats_available),starts_at:new Date(form.starts_at).toISOString()},{headers:authHeader()});setForm(empty);setMessage('Event created');load()}catch(e){setMessage(errorMessage(e))}}
  async function remove(id){if(!window.confirm('Delete this event?'))return;try{await api.delete(`/api/events/${id}`,{headers:authHeader()});setMessage('Event deleted');load()}catch(e){setMessage(errorMessage(e))}}
  async function addSeats(id){const seats=Number(window.prompt('Number of seats to add','10'));if(!seats||seats<1)return;try{await api.post(`/api/events/${id}/add-seats`,{seats},{headers:authHeader()});load()}catch(e){setMessage(errorMessage(e))}}
  function editEvent(event) {
    setEditing({
      ...event,
      starts_at: datetimeForInput(event.starts_at),
      price: String(event.price),
      seats_available: String(event.seats_available),
    })
  }
  async function saveEdit(e) {
    e.preventDefault()
    if (!editing) return
    setSaving(true)
    try {
      await api.put(`/api/events/${editing.id}`, {
        ...editing,
        price: Number(editing.price),
        seats_available: Number(editing.seats_available),
        starts_at: new Date(editing.starts_at).toISOString(),
      }, {headers: authHeader()})
      setEditing(null)
      setMessage('Event updated')
      load()
    } catch(error) {
      setMessage(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <h1 className="mb-6 text-4xl font-bold">Admin dashboard</h1>
      {message&&<p className="mb-5 rounded-xl bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700">{message}</p>}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-semibold text-slate-500">Upcoming events</p>
          <p className="mt-1 text-3xl font-bold">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-semibold text-slate-500">Available seats</p>
          <p className="mt-1 text-3xl font-bold">{events.reduce((total, event) => total + event.seats_available, 0)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-semibold text-slate-500">Categories</p>
          <p className="mt-1 text-3xl font-bold">{new Set(events.map(event => event.category)).size}</p>
        </div>
      </div>
      <form onSubmit={create} className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-4">
        {['code','name','venue','price','seats_available'].map(key=><input key={key} required type={key==='price'||key==='seats_available'?'number':'text'} step={key==='price'?'0.01':'1'} placeholder={key.replace('_',' ').replace(/^\w/,c=>c.toUpperCase())} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} className="rounded-lg border px-3 py-2"/>)}
        <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="rounded-lg border px-3 py-2"><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select>
        <input required type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})} className="rounded-lg border px-3 py-2"/>
        <button className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white"><Plus size={17}/> Create event</button>
      </form>
      <div className="grid gap-4 md:grid-cols-2">
        {events.map(event=><article key={event.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold">{event.name}</h2><p className="mt-1 text-sm text-slate-500">{event.venue} · {event.seats_available} seats</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={()=>editEvent(event)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold"><Pencil size={15}/> Edit</button>
            <button onClick={()=>addSeats(event.id)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold"><Users size={15}/> Add seats</button>
            <button onClick={()=>remove(event.id)} className="flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-600"><Trash2 size={15}/> Delete</button>
          </div>
        </article>)}
      </div>
      <Modal open={Boolean(editing)} title="Edit event" onClose={() => !saving && setEditing(null)}>
        {editing && (
          <form onSubmit={saveEdit} className="grid gap-3">
            {['code','name','venue','price','seats_available'].map(key =>
              <input
                key={key}
                required
                type={key==='price'||key==='seats_available'?'number':'text'}
                step={key==='price'?'0.01':'1'}
                min={key==='price'?'0':key==='seats_available'?'0':undefined}
                value={editing[key]}
                onChange={e=>setEditing({...editing,[key]:e.target.value})}
                placeholder={key.replaceAll('_',' ').replace(/^\w/,c=>c.toUpperCase())}
                className="rounded-lg border px-3 py-2"
              />
            )}
            <select value={editing.category} onChange={e=>setEditing({...editing,category:e.target.value})} className="rounded-lg border px-3 py-2">
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
            <input required type="datetime-local" value={editing.starts_at} onChange={e=>setEditing({...editing,starts_at:e.target.value})} className="rounded-lg border px-3 py-2"/>
            <div className="mt-2 flex justify-end gap-3">
              <button type="button" disabled={saving} onClick={()=>setEditing(null)} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white disabled:opacity-60">{saving ? 'Saving...' : 'Save changes'}</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}

export default function App() {
  const [session,setSession]=useState(()=>({token:localStorage.getItem('token'),isAdmin:localStorage.getItem('isAdmin')==='true'}))
  function onAuth(data){localStorage.setItem('token',data.access_token);localStorage.setItem('isAdmin',String(data.is_admin));setSession({token:data.access_token,isAdmin:data.is_admin})}
  function logout(){localStorage.removeItem('token');localStorage.removeItem('isAdmin');setSession({token:null,isAdmin:false})}
  if(!session.token) return <Auth onAuth={onAuth}/>
  return <Shell isAdmin={session.isAdmin} onLogout={logout}><Routes>
    <Route path="/" element={<Events/>}/>
    <Route path="/bookings" element={<Bookings/>}/>
    <Route path="/admin" element={session.isAdmin?<Admin/>:<Navigate to="/"/>}/>
    <Route path="*" element={<Navigate to="/"/>}/>
  </Routes></Shell>
}
