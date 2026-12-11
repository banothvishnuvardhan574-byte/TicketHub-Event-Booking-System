"""Add a small set of upcoming events for local development."""
from datetime import timedelta
from decimal import Decimal

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Event, utcnow


DEMO_EVENTS = [
    ("DEMO-CONCERT", "City Lights Live", "Riverside Arena", "concert", 14, "45.00", 240),
    ("DEMO-TECH", "Future of Technology", "Innovation Hall", "conference", 28, "80.00", 180),
    ("DEMO-SPORT", "Championship Night", "North Stadium", "sports", 42, "35.00", 500),
    ("DEMO-THEATRE", "A Midsummer Evening", "Grand Theatre", "theatre", 56, "55.00", 120),
]


def seed_demo_events() -> int:
    created = 0
    with SessionLocal() as db:
        for code, name, venue, category, days, price, seats in DEMO_EVENTS:
            if db.scalar(select(Event.id).where(Event.code == code)):
                continue
            db.add(Event(
                code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=utcnow() + timedelta(days=days),
                price=Decimal(price),
                seats_available=seats,
            ))
            created += 1
        db.commit()
    return created


if __name__ == "__main__":
    print(f"Added {seed_demo_events()} demo event(s).")
