"""Business rules. Rows are locked so simultaneous requests cannot oversell."""
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models import Booking, Event, User, utcnow


def locked(db: Session, model, row_id: int):
    row = db.scalar(select(model).where(model.id == row_id).with_for_update())
    if not row:
        raise HTTPException(404, f"{model.__name__} not found")
    return row


def commit_unique(db: Session, message: str) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, message)


def book(db: Session, user: User, event_id: int, tickets: int) -> Booking:
    event = locked(db, Event, event_id)
    if event.starts_at <= utcnow():
        raise HTTPException(400, "Event has already started")
    if tickets > event.seats_available:
        raise HTTPException(400, "Not enough seats available")
    event.seats_available -= tickets
    booking = Booking(user_id=user.id, event=event, tickets=tickets,
                      total_price=event.price * tickets)
    db.add(booking)
    db.commit()
    return booking


def cancel(db: Session, user: User, booking_id: int) -> Booking:
    booking = locked(db, Booking, booking_id)
    if booking.user_id != user.id:
        raise HTTPException(403, "This is not your booking")
    if booking.status == "cancelled":
        raise HTTPException(400, "Booking is already cancelled")
    event = locked(db, Event, booking.event_id)
    if event.starts_at <= utcnow():
        raise HTTPException(400, "Event has already started")
    booking.status = "cancelled"
    event.seats_available += booking.tickets
    db.commit()
    return booking
