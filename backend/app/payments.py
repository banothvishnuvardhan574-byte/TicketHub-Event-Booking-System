import os
import logging
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import stripe
from fastapi import HTTPException

from .models import Booking, Event

logger = logging.getLogger(__name__)


def create_checkout_session(booking: Booking, event: Event) -> stripe.checkout.Session:
    secret_key = os.getenv("STRIPE_SECRET_KEY")
    if not secret_key:
        raise HTTPException(503, "Stripe is not configured. Add STRIPE_SECRET_KEY to backend/.env.")

    frontend_url = os.getenv("FRONTEND_URL", "http://127.0.0.1:5173").rstrip("/")
    try:
        return stripe.checkout.Session.create(
            api_key=secret_key,
            mode="payment",
            expires_at=int((datetime.now(timezone.utc) + timedelta(minutes=40)).timestamp()),
            line_items=[{
                "price_data": {
                    "currency": "inr",
                    "unit_amount": int(Decimal(event.price) * 100),
                    "product_data": {
                        "name": event.name,
                        "description": f"{event.category.title()} at {event.venue}",
                    },
                },
                "quantity": booking.tickets,
            }],
            client_reference_id=str(booking.id),
            metadata={"booking_id": str(booking.id)},
            success_url=f"{frontend_url}/bookings?payment=success&session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{frontend_url}/?payment=cancelled",
        )
    except stripe.AuthenticationError as exc:
        logger.error("Stripe rejected the configured checkout key")
        raise HTTPException(
            503, "Stripe credentials are invalid. Check STRIPE_SECRET_KEY in backend/.env."
        ) from exc
    except stripe.StripeError as exc:
        logger.exception("Stripe checkout session creation failed")
        raise HTTPException(502, "Stripe could not start checkout. Please try again.") from exc


def refund_payment(payment_intent_id: str, booking_id: int) -> None:
    secret_key = os.getenv("STRIPE_SECRET_KEY")
    if not secret_key:
        raise HTTPException(503, "Stripe is not configured.")
    try:
        stripe.Refund.create(
            api_key=secret_key,
            payment_intent=payment_intent_id,
            idempotency_key=f"booking-refund-{booking_id}",
        )
    except stripe.StripeError as exc:
        logger.exception("Stripe refund failed for booking %s", booking_id)
        raise HTTPException(502, "Stripe could not process the refund. Please try again.") from exc
