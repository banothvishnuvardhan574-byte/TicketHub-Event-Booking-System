# 🎟️ TicketBook — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Node.js/TypeScript + Express + SQLite** on the backend and **React + Vite + Tailwind CSS** on the frontend. Users can register, log in, browse/search events, book tickets, and manage their bookings; admins can create, update, delete events and add seats.

Built test-first (TDD): the backend test suite was committed *before* any implementation, then taken through a visible **Red → Green → Refactor** cycle in the git history.

![Upcoming events](screenshots/01-home-fullpage.png)

---

## Table of contents

1. [Features](#features)
2. [Tech stack & architecture](#tech-stack--architecture)
3. [Repository structure](#repository-structure)
4. [Setup & running locally](#setup--running-locally)
5. [Demo accounts & sample data](#demo-accounts--sample-data)
6. [API reference](#api-reference)
7. [Business rules](#business-rules)
8. [Testing (TDD) & test report](#testing-tdd--test-report)
9. [Screenshots](#screenshots)
10. [Design decisions & assumptions](#design-decisions--assumptions)
11. [Troubleshooting](#troubleshooting)
12. [My AI Usage](#my-ai-usage)

---

## Features

**Backend API**
- JWT token authentication (register / login), bcrypt password hashing, role-based authorization (`user` / `admin`).
- Full event CRUD restricted to admins, with a **globally unique event code** (duplicates rejected with `409`).
- Upcoming-events listing plus rich search: name, venue, category, date range, and price range (combinable).
- Ticket booking that validates ticket counts and seat availability, decrements seats, and snapshots the **total price at booking time** — all inside a DB transaction.
- Admin “add seats” endpoint; per-user booking history; owner-only cancellation that returns tickets to the seat pool **exactly once**.

**Frontend SPA**
- Registration/login forms (with one-click demo-account fill), persistent session via `localStorage`.
- Responsive event dashboard: hero stats, search/filter bar, event cards with category badges, seat-availability bars and “almost sold out” warnings.
- Booking modal with a quantity stepper, live total, and validation; the **Book button is disabled when an event is sold out or has already started**.
- “My Bookings” page with cancellation for bookings that are still cancellable.
- Admin panel: add/update/delete events (incl. past events), and add seats per event.

## Tech stack & architecture

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js + TypeScript, Express 4 | Required stack option; typed routes/services |
| Database | **SQLite** via the built-in `node:sqlite` (`DatabaseSync`), file-backed with WAL mode | A real persistent relational DB (not in-memory), zero native-build dependencies, survives restarts |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs` | Stateless tokens; salted password hashes, never returned by the API |
| Tests | Vitest + Supertest | Unit tests for pure booking rules + HTTP integration tests against a throwaway SQLite file per suite |
| Frontend | React 18 + Vite 6 + TypeScript | Required HTML5/CSS3/React stack |
| Styling | Tailwind CSS 3 + Lucide icons | Utility-first, responsive design |
| Dev proxy | Vite proxies `/api` → `http://localhost:4000` | No hard-coded backend host in dev |

```
┌──────────────────────────────┐        ┌─────────────────────────────────────────────┐
│  React SPA (Vite, :5173)     │  /api  │  Express API (TypeScript, :4000)            │
│  AuthContext · search/filters│ ─────► │  routes: auth · events · bookings           │
│  book modal · my bookings    │ proxy  │  middleware: JWT requireAuth / requireAdmin │
│  admin panel                 │        │  pure rules: utils/bookingRules.ts          │
└──────────────────────────────┘        │  serializers.ts (row → JSON shape)          │
                                        └─────────────────────────────────────────────┘
                                                            │
                                                  SQLite file (data/events.db)
                                                  users · events · bookings
```

**Repository structure**

```
.
├── backend/
│   ├── src/
│   │   ├── app.ts            # app factory (used by server.ts and by tests)
│   │   ├── server.ts         # entry point, demo seeding
│   │   ├── db.ts             # SQLite schema (users/events/bookings)
│   │   ├── seed.ts           # demo accounts + sample events (empty DB only)
│   │   ├── middleware/auth.ts# JWT sign/verify, requireAuth, requireAdmin
│   │   ├── routes/           # authRoutes, eventRoutes, bookingRoutes, serializers
│   │   └── utils/            # bookingRules (pure/TDD'd), validation, httpError
│   └── tests/                # unit/booking-rules + api/{auth,events,bookings}
├── frontend/
│   └── src/
│       ├── api/client.ts     # typed API client (normalizes field aliases)
│       ├── context/AuthContext.tsx
│       └── components/       # Header, SearchBar, EventCard, BookModal,
│                             # MyBookings, AdminPanel, EventForm, AuthModal
├── screenshots/              # captured from the running app (see below)
├── prompts/                  # AI conversation export for this assessment
└── README.md
```

## Setup & running locally

**Prerequisites:** Node.js **22.5+** (the backend uses the built-in `node:sqlite` module; Node 24 LTS or newer recommended) and npm. No database server needs to be installed — SQLite is file-based and embedded.

> Windows note: if PowerShell blocks `npm.ps1`, use `npm.cmd` (e.g. `npm.cmd run dev`).

### Backend (`http://localhost:4000`)

```bash
cd backend
npm install
npm run dev          # tsx watch mode; seeds demo data into an empty DB
```

Production-style run:

```bash
npm run build        # tsc → dist/server.js (uses tsconfig.build.json)
npm start
```

Environment variables (see `backend/.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | API port |
| `DATABASE_PATH` | `./data/events.db` | SQLite file (created automatically; persists across restarts) |
| `JWT_SECRET` | `dev-secret-change-me-in-production` | **Change this in any real deployment** |
| `SEED_DEMO` | `true` | Seed demo accounts/events when the DB is empty (`false` disables) |

Health check: `GET http://localhost:4000/api/health` → `{ "status": "ok", ... }`

### Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev          # Vite dev server; /api proxied to the backend on :4000
```

```bash
npm run build        # type-check + production build into frontend/dist
npm run preview      # preview the production build
```

For a deployed frontend talking to a separately hosted API, set `VITE_API_URL` (see `frontend/.env.example`) and rebuild.

## Demo accounts & sample data

On first start with an empty database the backend seeds six future events (concerts, a conference, sports and theatre — one deliberately almost sold out) and two accounts you can use from the login form’s **“Demo accounts (one-click fill)”** buttons:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin123!` |
| User | `user@demo.com` | `User123!` |

To reset everything (accounts, events, bookings), stop the backend and delete `backend/data/events.db`, then restart.

## API reference

Conventions: JSON in/out. Errors always look like `{ "error": "message", "message": "message" }`. Protected routes need `Authorization: Bearer <token>`. List endpoints return a plain JSON array.

| Method & path | Auth | Description |
|---|---|---|
| `POST /api/auth/register` | public | Register `{name, email, password, role?}` → `201 {token, user}`; duplicate email → `409`; password ≥ 6 chars |
| `POST /api/auth/login` | public | Login → `200 {token, user}`; bad credentials → `401` |
| `GET /api/events` | public | **Upcoming** events only (soonest first). `?...` filters also work; `?all=true` includes past events (admin UI) |
| `GET /api/events/search` | public | Search (all matches, incl. past): `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice` (aliases: `q`, `location`, `type`, `from`/`to`, …) |
| `GET /api/events/:id` | public | Single event or `404` |
| `POST /api/events` | **admin** | Create event → `201`. Required: `code, name, venue, category, dateTime, price, seatsAvailable`. Duplicate code → `409` |
| `PUT /api/events/:id` | **admin** | Partial update; changing to an existing code → `409` |
| `DELETE /api/events/:id` | **admin** | Delete event (its bookings cascade) |
| `POST /api/events/:id/book` | user | Book `{ "tickets": 2 }` → `201` booking; decrements seats atomically |
| `POST /api/events/:id/add-seats` | **admin** | Add seats `{ "seats": 50 }` → updated event |
| `GET /api/bookings/me` | user | The logged-in user’s bookings (newest first), each with nested event summary |
| `POST /api/bookings/:id/cancel` | owner | Cancel → booking `status: "cancelled"`, tickets returned to seats |

**Example — create an event (admin):**

```bash
curl -X POST http://localhost:4000/api/events \
  -H "Authorization: Bearer <admin-token>" -H 'Content-Type: application/json' \
  -d '{"code":"MUS-2026-099","name":"Indie Rooftop Sessions","venue":"Skyline Rooftop",
       "category":"concert","dateTime":"2026-12-16T18:30:00.000Z","price":599,"seatsAvailable":100}'
```

**Example — book 2 tickets:** `POST /api/events/1/book` with `{ "tickets": 2 }` returns a booking with `tickets`, `totalPrice` (= price × 2 at booking time), `bookedAt`, `status: "confirmed"`, and the event’s seat count drops by 2.

Canonical request/response field names are `code, name, venue, category, dateTime, price, seatsAvailable`; common aliases (`date`, `ticketPrice`, `seats`, `eventCode`, …) are also accepted on input and echoed on output for client compatibility.

## Business rules

1. **Unique event code** — creating/updating with an existing code is rejected (`409`, “Event code '…' already exists”); the DB also has a `UNIQUE` constraint as a backstop.
2. **Ticket count** — must be a whole number ≥ 1 and ≤ seats available; otherwise `400` with a clear message and **seats are unchanged** (validation happens before any mutation, and the decrement + insert run in one transaction).
3. **No past events** — booking an event whose date/time has passed is rejected (`400`); the UI also disables Book for started/sold-out events.
4. **Booking record** — every successful booking stores user, event, ticket count, **total price frozen at booking time**, booking timestamp, and status (`confirmed`/`cancelled`). Later ticket-price edits never rewrite history.
5. **Cancellation** — only the booking’s owner (`403` otherwise), only before the event starts, and never twice; cancelling flips status to `cancelled` and returns the tickets to `seats_available` in the same transaction.

## Testing (TDD) & test report

Development followed **Red → Green → Refactor**, visible in `git log`:

```
<test-commit>  test(backend): add failing TDD specs for auth, events, search and bookings   ← RED (4 suites failed: implementation missing)
<feat-commit>  feat(backend): implement event ticket booking REST API (green)               ← GREEN (57/57 pass)
<refactor>     refactor(backend): extract shared event/booking serializers                 ← REFACTOR (still 57/57)
<fix-commit>   fix(backend): add production tsconfig so build emits dist/server.js
<frontend>     feat(frontend): build React + Tailwind booking SPA
<docs>         docs: README with setup, API reference, test report and AI usage
```

Run the suite:

```bash
cd backend
npm test          # vitest run — unit + Supertest integration tests
npm run test:watch
```

Each API suite builds the app on a **fresh temporary SQLite file**, so tests are isolated and never touch the dev database.

### Test report (final run)

```
✓ tests/unit/booking-rules.test.ts   (14 tests)   — ticket/seat parsing, price math,
                                                    bookable & cancellable rules
✓ tests/api/auth.test.ts             ( 9 tests)   — register/login, duplicate email,
                                                    wrong password, token protection
✓ tests/api/events.test.ts           (19 tests)   — admin CRUD, unique codes, upcoming
                                                    listing, search by name/venue/
                                                    category/date-range/price-range
✓ tests/api/bookings.test.ts         (15 tests)   — booking validation (no seat change
                                                    on failure), past/sold-out events,
                                                    price snapshot, add-seats, ownership
                                                    & double-cancel protection

Test Files  4 passed (4)
Tests       57 passed (57)
```

Coverage highlights that map directly to the kata rules: invalid ticket counts (`0`, negative, fractional, non-numeric, missing) leave seats untouched; over-booking is rejected; cancelling another user’s booking returns `403`; a second cancel returns `400` without restoring seats twice; cancelling after the event starts is rejected; updating an event’s price does not change an existing booking’s `totalPrice`.

Also verified by hand against the running stack: backend production build (`npm run build && npm start`), a live API smoke flow (seed → login → book → seats decrement → cancel → seats restored → search), the frontend production build (`tsc` strict + `vite build` clean), and a full UI booking in the browser (2 × ₹1,499 = ₹2,998, seats 2,203 → 2,201) — see screenshots below.

## Screenshots

| | |
|---|---|
| **Home — upcoming events, search & filters** | ![Home](screenshots/01-home-fullpage.png) |
| **Booking modal — choose tickets, live total** | ![Booking modal](screenshots/02-booking-modal.png) |
| **Booking confirmed** | ![Booking confirmed](screenshots/03-booking-confirmed.png) |
| **My Bookings — with Cancel action** | ![My bookings](screenshots/04-my-bookings.png) |
| **Admin panel** | ![Admin panel](screenshots/05-admin-panel.png) |
| **Admin: add-event form** | ![Add event form](screenshots/06-admin-add-event-form.png) |

## Design decisions & assumptions

- **`GET /api/events` is public and upcoming-only** (“view a list of all upcoming events”); `GET /api/events/search` returns every match (including past events, which the UI shows as “Event started” with Book disabled). Admins use `?all=true` to manage past events too.
- **Field-name aliases are accepted** (`date`/`dateTime`, `ticketPrice`/`price`, `seats`/`seatsAvailable`, …) and canonical names plus aliases are returned, so the API is forgiving for different clients while staying documented and consistent.
- **Duplicate event codes return `409 Conflict`** (clear message + `error`/`message` keys). Validation failures are `400`, auth failures `401`/`403`, missing resources `404`.
- **Bootstrapping an admin:** registration accepts an optional `role: "admin"` (documented demo affordance, and a seeded demo admin exists). In a production deployment you would remove self-service admin registration, set a real `JWT_SECRET`, and serve the frontend `dist/` behind the API or a reverse proxy.
- **SQLite via `node:sqlite`** needs Node ≥ 22.5, but avoids native compilation (`better-sqlite3`) and external DB provisioning while still being a persistent, transactional database file.
- **Transactions:** booking and cancellation use `BEGIN IMMEDIATE` … `COMMIT`/`ROLLBACK` so seat counts and booking rows can never drift apart.

## Troubleshooting

- **`npm.ps1` cannot be loaded** (Windows PowerShell execution policy) → use `npm.cmd …` instead of `npm`.
- **Port already in use** → set `PORT=4001` for the backend (and update the Vite proxy target in `frontend/vite.config.ts`), or stop the other process.
- **Frontend shows “is the backend running on http://localhost:4000?”** → start the backend first (`cd backend && npm run dev`).
- **Want a clean slate?** Stop the backend, delete `backend/data/events.db`, restart — demo data reseeds automatically.
- **Expired login** → tokens last 7 days; just log in again (the API returns `401` and the UI surfaces the message).

## My AI Usage

**Tools used**
- **OpenCode** (desktop coding agent) with the **Muse Ember 1.1 Free** model — used for the entire build session for this assessment. Every commit made with AI assistance carries a `Co-authored-by: Muse Ember (OpenCode) <AI@users.noreply.github.com>` trailer, per the kata’s co-authorship policy. The full conversation export is in [`prompts/opencode-conversation.md`](prompts/opencode-conversation.md) (see `prompts/README.md` for how it was exported and what was redacted).

**How I used it**
- **Test-first scaffolding:** I gave the agent the kata brief and had it draft the Vitest/Supertest specs *before* any implementation (auth, events, search, bookings and the pure booking rules), then verified the **red** run really failed for the right reason (missing implementation) before writing production code.
- **Backend implementation:** the agent generated the Express/TypeScript + SQLite codebase to satisfy those specs — schema, JWT middleware, routers with transactional seat accounting, demo seeding — and I reviewed each behaviour against the written business rules (unique codes, ticket validation leaving seats unchanged, price snapshotting, owner-only single cancellation), adjusting details the tests pinned down (e.g. error wording/status codes).
- **Debugging with tests as the oracle:** when the first green attempt failed, the agent diagnosed that Vitest 2’s bundled Vite could not resolve Node’s `node:sqlite` built-in and upgraded to Vitest 3/Vite 6; a second failure (an error-message regex) was fixed on the implementation side, not by weakening the test. A later refactor commit extracts the shared serializers with the suite still green — the classic TDD refactor step.
- **Frontend:** the agent built the React + Tailwind SPA (auth context, API client with alias normalisation, search/filtering, booking modal, My Bookings, admin panel) and I verified it by running both servers, driving the real UI in a browser (login → book 2 tickets → seats decrement → My Bookings → admin add-event form) and capturing the screenshots in this README.
- **Docs & process:** README/test-report drafting, git commit narration, and this AI-usage reflection.

**Reflection on impact**
AI assistance compressed the boilerplate-heavy parts (project scaffolding, repetitive CRUD/tests, component skeletons) from hours to minutes and let the session stay in a strict Red→Green→Refactor loop, which noticeably raised test coverage (57 backend tests covering the edge cases in the brief, including “seats must not change on invalid requests”). It was least reliable exactly where verification mattered most: plausible-looking first drafts hid a tooling incompatibility (`node:sqlite` under an older Vite), message/status-code mismatches with the spec, and a build config that emitted `dist/src/server.js` instead of `dist/server.js` — all caught only by actually running the tests, builds, and the live app. My workflow takeaway: use AI to *generate and navigate*, but treat tests, the running system, and the kata text as the source of truth, and commit the AI’s role transparently (co-author trailers + the `prompts/` export) so the process itself is auditable.
