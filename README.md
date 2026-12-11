# Event Ticket Booking System

A full-stack ticket booking application built with FastAPI, SQLAlchemy, PostgreSQL, React, Vite, and Tailwind CSS.

## Features

- JWT registration and login
- Separate user and administrator roles
- Upcoming-event listing and search by name, venue, category, and price
- Transactional booking with row locking
- Booking history and cancellation
- Automatic seat restoration on cancellation
- Stripe-hosted checkout with pending-seat reservations and payment refunds
- A unique QR ticket for every ticket paid for in a booking
- Administrator event creation, updates, deletion, and seat additions
- Responsive React interface

## Backend setup

1. Install PostgreSQL and create a database named `tickets`.
2. Open PowerShell in the project root:

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

3. Edit `backend/.env` with the PostgreSQL credentials and a strong secret key.
4. Start the API:

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

- API docs: http://127.0.0.1:8001/docs
- Health check: http://127.0.0.1:8001/api/health
- Make an administrator: `python make_admin.py you@example.com`
- Load repeat-safe local demo events (one per category, five seats each): `python seed_demo_events.py`

## Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Set `VITE_API_URL` in `frontend/.env` if the API is hosted elsewhere.

## Stripe checkout and QR tickets

Bookings use Stripe Checkout in INR. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `backend/.env`; do not commit or share these keys. Configure a webhook endpoint at `/api/payments/webhook` for `checkout.session.completed` and `checkout.session.expired`. For local testing, use the Stripe CLI to forward webhook events:

```powershell
stripe listen --forward-to localhost:8001/api/payments/webhook
```

Copy the CLI's `whsec_...` value into `STRIPE_WEBHOOK_SECRET`, then restart the backend. Seats are held during checkout and released when the session expires. After successful payment, each ticket gets its own QR code containing the event, date, venue, ticket number, and an opaque ticket code. Card details remain on Stripe Checkout and are not stored by this application.

## Tests

```powershell
cd backend
pytest -v
```

The suite uses an isolated SQLite test database and verifies authentication, admin authorization, duplicate event codes, Stripe checkout payloads, payment confirmation, individual ticket issuance, seat changes and expiry, refund handling, invalid ticket counts, past-event booking prevention, and search filters.

## Test report

Latest local run: 15 tests passed, 0 failed. The run emitted one Starlette deprecation warning from the test client integration.

## Screenshots

Capture and place screenshots in `screenshots/` before final submission.

## AI usage

### AI tools used
- GitHub Copilot with VS Code and Copilot SDK

### How AI was used
- Evaluated the supplied FastAPI starter, tests, and assessment requirements.
- Generated and reviewed backend fixes and test coverage.
- Created the React/Tailwind application structure and API integration.
- Produced setup and submission documentation.

### My contribution
I reviewed the generated implementation, ran the test suite and production build, validated the API business rules, and adjusted the project configuration for the local environment.

### Reflection
AI accelerated repetitive scaffolding and made it easier to cover multiple application areas. The implementation was still validated through focused tests and a frontend production build rather than relying on generated code alone.
