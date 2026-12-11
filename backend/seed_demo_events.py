"""Add a small set of upcoming events for local development."""
from datetime import timedelta
from decimal import Decimal

from sqlalchemy import func, select

from app.database import SessionLocal
from app.models import Booking, Event, utcnow


DEMO_EVENTS = [
    ("DEMO-CONCERT", "City Lights Live", "Riverside Arena", "concert", 7, 18, 30, "45.00"),
    ("DEMO-TECH", "Future of Technology", "Innovation Hall", "conference", 14, 9, 0, "80.00"),
    ("DEMO-SPORT", "Championship Night", "North Stadium", "sports", 21, 16, 15, "35.00"),
    ("DEMO-THEATRE", "A Midsummer Evening", "Grand Theatre", "theatre", 28, 20, 0, "55.00"),
]


def seed_demo_events() -> int:
    created = 0
    with SessionLocal() as db:
        for code, name, venue, category, days, hour, minute, price in DEMO_EVENTS:
            starts_at = (utcnow() + timedelta(days=days)).replace(
                hour=hour, minute=minute, second=0, microsecond=0
            )
            event = db.scalar(select(Event).where(Event.code == code))
            if event:
                has_bookings = db.scalar(
                    select(func.count(Booking.id)).where(Booking.event_id == event.id)
                )
                if not has_bookings:
                    event.starts_at = starts_at
                    event.seats_available = 5
                continue
            db.add(Event(
                code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=starts_at,
                price=Decimal(price),
                seats_available=5,
            ))
            created += 1
        db.commit()
    return created


if __name__ == "__main__":
    print(f"Added {seed_demo_events()} demo event(s).")
