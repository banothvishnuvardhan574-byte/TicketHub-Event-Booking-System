
"""Database tables. All datetimes are stored as naive UTC."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    """Return current UTC time without timezone information."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    is_admin: Mapped[bool] = mapped_column(default=False)


class Event(Base):
    __tablename__ = "events"

    __table_args__ = (
        CheckConstraint("seats_available >= 0"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    venue: Mapped[str]
    category: Mapped[str]
    starts_at: Mapped[datetime]
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    seats_available: Mapped[int]


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"))
    tickets: Mapped[int]
    total_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    booked_at: Mapped[datetime] = mapped_column(default=utcnow)
    status: Mapped[str] = mapped_column(default="confirmed")

    event: Mapped[Event] = relationship()

    payment: Mapped[Optional["Payment"]] = relationship(
        back_populates="booking",
        uselist=False,
    )

    tickets_issued: Mapped[list["Ticket"]] = relationship(
        back_populates="booking",
        order_by="Ticket.ticket_number",
    )


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(
        ForeignKey("bookings.id"),
        unique=True,
    )
    stripe_session_id: Mapped[str] = mapped_column(String(255), unique=True)
    stripe_payment_intent_id: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(default="pending")

    booking: Mapped[Booking] = relationship(
        back_populates="payment",
    )


class Ticket(Base):
    __tablename__ = "tickets"

    __table_args__ = (
        UniqueConstraint("booking_id", "ticket_number"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"))
    ticket_number: Mapped[int]
    ticket_code: Mapped[str] = mapped_column(String(64), unique=True)

    booking: Mapped[Booking] = relationship(
        back_populates="tickets_issued",
    )
