from contextlib import asynccontextmanager
from decimal import Decimal
import os

import stripe
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import schemas as s
from . import services
from .database import Base, engine, get_db
from .models import Booking, Event, User, utcnow
from .security import (admin_user, create_token, current_user, hash_password,
                       verify_password)


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="Event Ticket Booking", lifespan=lifespan)
app.add_middleware(CORSMiddleware,
                   allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["*"], allow_headers=["*"])
DUPLICATE_CODE = "Event code already exists"


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/auth/register", status_code=201)
def register(data: s.Credentials, db: Session = Depends(get_db)):
    user = User(email=data.email.lower(), password_hash=hash_password(data.password))
    db.add(user)
    services.commit_unique(db, "Email already registered")
    return {"id": user.id, "email": user.email}


@app.post("/api/auth/login")
def login(data: s.Credentials, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password")
    return {"access_token": create_token(user), "token_type": "bearer",
            "is_admin": user.is_admin}


def upcoming():
    return select(Event).where(Event.starts_at > utcnow()).order_by(Event.starts_at)


@app.get("/api/events", response_model=list[s.EventOut], dependencies=[Depends(current_user)])
def list_events(db: Session = Depends(get_db)):
    return db.scalars(upcoming()).all()


@app.get("/api/events/search", response_model=list[s.EventOut],
         dependencies=[Depends(current_user)])
def search(name: str | None = None, venue: str | None = None, category: str | None = None,
           date_from: s.InputTime | None = None, date_to: s.InputTime | None = None,
           min_price: Decimal | None = None, max_price: Decimal | None = None,
           db: Session = Depends(get_db)):
    filters = [
        (name, lambda v: Event.name.icontains(v, autoescape=True)),
        (venue, lambda v: Event.venue.icontains(v, autoescape=True)),
        (category, lambda v: Event.category == v),
        (date_from, lambda v: Event.starts_at >= v),
        (date_to, lambda v: Event.starts_at <= v),
        (min_price, lambda v: Event.price >= v),
        (max_price, lambda v: Event.price <= v),
    ]
    clauses = [build(value) for value, build in filters if value is not None]
    return db.scalars(upcoming().where(*clauses)).all()


@app.post("/api/events", status_code=201, response_model=s.EventOut,
          dependencies=[Depends(admin_user)])
def create_event(data: s.EventIn, db: Session = Depends(get_db)):
    event = Event(**data.model_dump())
    db.add(event)
    services.commit_unique(db, DUPLICATE_CODE)
    return event


@app.put("/api/events/{event_id}", response_model=s.EventOut,
         dependencies=[Depends(admin_user)])
def update_event(event_id: int, data: s.EventIn, db: Session = Depends(get_db)):
    event = services.locked(db, Event, event_id)
    for field, value in data.model_dump().items():
        setattr(event, field, value)
    services.commit_unique(db, DUPLICATE_CODE)
    return event


@app.delete("/api/events/{event_id}", status_code=204, dependencies=[Depends(admin_user)])
def delete_event(event_id: int, db: Session = Depends(get_db)):
    event = services.locked(db, Event, event_id)
    if db.scalar(select(Booking.id).where(Booking.event_id == event_id).limit(1)):
        raise HTTPException(409, "Cannot delete an event that has bookings")
    db.delete(event)
    db.commit()


@app.post("/api/events/{event_id}/add-seats", response_model=s.EventOut,
          dependencies=[Depends(admin_user)])
def add_seats(event_id: int, data: s.SeatsIn, db: Session = Depends(get_db)):
    event = services.locked(db, Event, event_id)
    event.seats_available += data.seats
    db.commit()
    return event


@app.post("/api/events/{event_id}/book", status_code=201, response_model=s.CheckoutOut)
def book(event_id: int, data: s.BookIn, user: User = Depends(current_user),
         db: Session = Depends(get_db)):
    booking, checkout_url = services.checkout(db, user, event_id, data.tickets)
    return {"booking_id": booking.id, "checkout_url": checkout_url}


@app.post("/api/payments/webhook")
async def payment_webhook(
    request: Request,
    signature: str = Header(alias="Stripe-Signature"),
    db: Session = Depends(get_db),
):
    webhook_secret = os.getenv("STRIPE_WEBHOOK_SECRET")
    if not webhook_secret:
        raise HTTPException(503, "Stripe webhook is not configured.")
    try:
        event = stripe.Webhook.construct_event(
            await request.body(), signature, webhook_secret
        )
    except (ValueError, stripe.SignatureVerificationError) as exc:
        raise HTTPException(400, "Invalid Stripe webhook signature or payload.") from exc

    def value(obj, key):
        return obj.get(key) if isinstance(obj, dict) else getattr(obj, key, None)

    event_type = value(event, "type")
    data = value(event, "data")
    checkout_session = value(data, "object")
    session_id = value(checkout_session, "id")
    if event_type == "checkout.session.completed":
        if value(checkout_session, "payment_status") == "paid":
            intent = value(checkout_session, "payment_intent")
            intent_id = intent if isinstance(intent, str) else value(intent, "id")
            services.complete_checkout(db, session_id, intent_id)
    elif event_type == "checkout.session.expired":
        services.expire_checkout(db, session_id)
    return {"received": True}


@app.get("/api/bookings/me", response_model=list[s.BookingOut])
def my_bookings(user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = select(Booking).where(Booking.user_id == user.id).order_by(Booking.id.desc())
    return db.scalars(query).all()


@app.post("/api/bookings/{booking_id}/cancel", response_model=s.BookingOut)
def cancel(booking_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return services.cancel(db, user, booking_id)
