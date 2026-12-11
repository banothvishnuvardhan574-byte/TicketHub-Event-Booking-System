"""Business rules. Rows are locked so simultaneous requests cannot oversell."""
import secrets

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models import Booking, Event, Payment, Ticket, User, utcnow
from .payments import create_checkout_session, refund_payment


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


def checkout(db: Session, user: User, event_id: int, tickets: int) -> tuple[Booking, str]:
    event = locked(db, Event, event_id)
    if event.starts_at <= utcnow():
        raise HTTPException(400, "Event has already started")
    if tickets > event.seats_available:
        raise HTTPException(400, "Not enough seats available")
    event.seats_available -= tickets
    booking = Booking(user_id=user.id, event=event, tickets=tickets,
                      total_price=event.price * tickets, status="pending")
    db.add(booking)
    db.flush()
    session = create_checkout_session(booking, event)
    db.add(Payment(
        booking_id=booking.id,
        stripe_session_id=session.id,
        status="pending",
    ))
    db.commit()
    return booking, session.url


def complete_checkout(db: Session, session_id: str, payment_intent_id: str | None) -> None:
    payment = db.scalar(
        select(Payment).where(Payment.stripe_session_id == session_id).with_for_update()
    )
    if not payment:
        raise HTTPException(404, "Checkout session not found")
    booking = locked(db, Booking, payment.booking_id)
    if booking.status != "pending":
        return
    payment.status = "paid"
    payment.stripe_payment_intent_id = payment_intent_id
    booking.status = "confirmed"
    if not booking.tickets_issued:
        db.add_all(
            Ticket(
                booking_id=booking.id,
                ticket_number=number,
                ticket_code=secrets.token_urlsafe(24),
            )
            for number in range(1, booking.tickets + 1)
        )
    db.commit()


def expire_checkout(db: Session, session_id: str) -> None:
    payment = db.scalar(
        select(Payment).where(Payment.stripe_session_id == session_id).with_for_update()
    )
    if not payment:
        raise HTTPException(404, "Checkout session not found")
    booking = locked(db, Booking, payment.booking_id)
    if booking.status != "pending":
        return
    event = locked(db, Event, booking.event_id)
    event.seats_available += booking.tickets
    booking.status = "cancelled"
    payment.status = "expired"
    db.commit()


def cancel(db: Session, user: User, booking_id: int) -> Booking:
    booking = locked(db, Booking, booking_id)
    if booking.user_id != user.id:
        raise HTTPException(403, "This is not your booking")
    if booking.status == "cancelled":
        raise HTTPException(400, "Booking is already cancelled")
    event = locked(db, Event, booking.event_id)
    if event.starts_at <= utcnow():
        raise HTTPException(400, "Event has already started")
    if booking.status == "pending":
        raise HTTPException(409, "Complete or wait for checkout to expire before cancelling")
    payment = db.scalar(select(Payment).where(Payment.booking_id == booking.id))
    if payment and payment.status == "paid":
        if not payment.stripe_payment_intent_id:
            raise HTTPException(409, "Payment refund details are not available")
        refund_payment(payment.stripe_payment_intent_id, booking.id)
        payment.status = "refunded"
    booking.status = "cancelled"
    event.seats_available += booking.tickets
    db.commit()
    return booking
