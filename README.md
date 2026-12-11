# Event Ticket Booking System

A full-stack ticket booking application built with FastAPI, SQLAlchemy, PostgreSQL, React, Vite, and Tailwind CSS.

## Features

- JWT registration and login
- Separate user and administrator roles
- Upcoming-event listing and search by name, venue, category, and price
- Transactional booking with row locking
- Booking history and cancellation
- Automatic seat restoration on cancellation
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
uvicorn app.main:app --reload
```

- API docs: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health
- Make an administrator: `python make_admin.py you@example.com`
- Load repeat-safe local demo events (one per category, five seats each): `python seed_demo_events.py`

## Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Set `VITE_API_URL` in `frontend/.env` if the API is hosted elsewhere.

## Tests

```powershell
cd backend
pytest -v
```

The suite uses an isolated SQLite test database and currently verifies authentication, admin authorization, duplicate event codes, booking totals and seat changes, invalid ticket counts, past-event booking prevention, cancellation rules, and search filters.

## Test report

Latest local run: 12 tests passed, 0 failed. The run emitted one Starlette deprecation warning from the test client integration.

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
