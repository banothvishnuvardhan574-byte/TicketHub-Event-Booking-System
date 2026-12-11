import pytest
from types import SimpleNamespace

from app import services

EVENT = {"code": "ROCK1", "name": "Rock Night", "venue": "Arena", "category": "concert",
         "starts_at": "2099-01-01T18:00:00Z", "price": "500.00", "seats_available": 5}


@pytest.fixture
def admin(login):
    return login("admin@example.com", admin=True)


@pytest.fixture
def user(login):
    return login("user@example.com")


def make_event(client, admin, **changes):
    return client.post("/api/events", json=EVENT | changes, headers=admin)


def book(client, headers, tickets, event_id=1):
    return client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)


def seats(client, headers):
    return client.get("/api/events", headers=headers).json()[0]["seats_available"]


def mock_checkout(monkeypatch):
    monkeypatch.setattr(
        services,
        "create_checkout_session",
        lambda booking, event: SimpleNamespace(
            id="cs_test_booking",
            url="https://checkout.stripe.test/session",
        ),
    )


def complete_payment(client, monkeypatch, session_id="cs_test_booking"):
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test")
    event = {
        "type": "checkout.session.completed",
        "data": {"object": {
            "id": session_id,
            "payment_status": "paid",
            "payment_intent": "pi_test_booking",
        }},
    }
    monkeypatch.setattr("app.main.stripe.Webhook.construct_event", lambda *args: event)
    return client.post(
        "/api/payments/webhook",
        content=b"test webhook",
        headers={"Stripe-Signature": "test signature"},
    )


def test_duplicate_email_rejected(client, user):
    body = {"email": "user@example.com", "password": "password123"}
    assert client.post("/api/auth/register", json=body).status_code == 409


def test_only_admin_creates_events(client, user):
    assert make_event(client, user).status_code == 403


def test_duplicate_event_code_rejected(client, admin):
    make_event(client, admin)
    assert make_event(client, admin, code="rock1").status_code == 409


def test_admin_can_update_event(client, admin):
    created = make_event(client, admin)
    event_id = created.json()["id"]
    updated = created.json() | {
        "name": "Rock Night Live",
        "venue": "Central Arena",
        "price": "650.00",
        "seats_available": 12,
    }
    response = client.put(
        f"/api/events/{event_id}",
        json=updated,
        headers=admin,
    )
    assert response.status_code == 200
    assert response.json()["name"] == "Rock Night Live"
    assert response.json()["venue"] == "Central Arena"
    assert response.json()["seats_available"] == 12


def test_paid_booking_issues_one_unique_ticket_qr_per_ticket(client, admin, user, monkeypatch):
    mock_checkout(monkeypatch)
    make_event(client, admin)
    response = book(client, user, 2)
    assert response.status_code == 201
    assert response.json()["checkout_url"] == "https://checkout.stripe.test/session"
    assert seats(client, user) == 3
    assert complete_payment(client, monkeypatch).status_code == 200
    assert complete_payment(client, monkeypatch).status_code == 200
    booking = client.get("/api/bookings/me", headers=user).json()[0]
    assert booking["total_price"] == "1000.00"
    assert booking["status"] == "confirmed"
    assert booking["payment"]["status"] == "paid"
    tickets = booking["tickets_issued"]
    assert len(tickets) == 2
    assert len({ticket["ticket_code"] for ticket in tickets}) == 2


def test_checkout_requires_stripe_configuration_without_reserving_seats(
    client, admin, user, monkeypatch
):
    monkeypatch.delenv("STRIPE_SECRET_KEY", raising=False)
    make_event(client, admin)
    response = book(client, user, 1)
    assert response.status_code == 503
    assert "STRIPE_SECRET_KEY" in response.json()["detail"]
    assert seats(client, user) == 5


def test_invalid_stripe_key_returns_configuration_error_without_reserving_seats(
    client, admin, user, monkeypatch
):
    import stripe

    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_invalid")
    make_event(client, admin)

    def reject_key(**kwargs):
        raise stripe.AuthenticationError("invalid key")

    monkeypatch.setattr("app.payments.stripe.checkout.Session.create", reject_key)
    response = book(client, user, 1)

    assert response.status_code == 503
    assert "STRIPE_SECRET_KEY" in response.json()["detail"]
    assert seats(client, user) == 5


def test_stripe_checkout_charges_event_price_in_inr(monkeypatch):
    from decimal import Decimal

    from app.payments import create_checkout_session

    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_example")
    captured = {}

    def create_session(**kwargs):
        captured.update(kwargs)
        return SimpleNamespace(id="cs_test_payload", url="https://checkout.stripe.test/session")

    monkeypatch.setattr("app.payments.stripe.checkout.Session.create", create_session)
    booking = SimpleNamespace(id=19, tickets=3)
    event = SimpleNamespace(price=Decimal("45.00"), name="City Lights", category="concert", venue="Arena")
    session = create_checkout_session(booking, event)

    assert session.id == "cs_test_payload"
    assert captured["mode"] == "payment"
    assert captured["line_items"][0]["price_data"]["currency"] == "inr"
    assert captured["line_items"][0]["price_data"]["unit_amount"] == 4500
    assert captured["line_items"][0]["quantity"] == 3


@pytest.mark.parametrize("tickets", [0, -1, 1.5, "2", 6])
def test_invalid_ticket_count_changes_nothing(client, admin, user, tickets):
    make_event(client, admin)
    assert book(client, user, tickets).status_code in (400, 422)
    assert seats(client, user) == 5


def test_past_event_cannot_be_booked(client, admin, user):
    make_event(client, admin, starts_at="2000-01-01T00:00:00Z")
    assert book(client, user, 1).status_code == 400


def test_cancel_rules_refund_and_restore_seats(client, admin, user, monkeypatch):
    mock_checkout(monkeypatch)
    make_event(client, admin)
    book(client, user, 2)
    complete_payment(client, monkeypatch)
    monkeypatch.setattr("app.services.refund_payment", lambda payment_intent_id, booking_id: None)
    url = "/api/bookings/1/cancel"
    assert client.post(url, headers=admin).status_code == 403
    assert client.post(url, headers=user).json()["status"] == "cancelled"
    assert client.post(url, headers=user).status_code == 400
    assert seats(client, user) == 5


def test_expired_checkout_restores_reserved_seats(client, admin, user, monkeypatch):
    mock_checkout(monkeypatch)
    make_event(client, admin)
    assert book(client, user, 2).status_code == 201
    assert seats(client, user) == 3
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test")
    event = {
        "type": "checkout.session.expired",
        "data": {"object": {"id": "cs_test_booking"}},
    }
    monkeypatch.setattr("app.main.stripe.Webhook.construct_event", lambda *args: event)
    assert client.post(
        "/api/payments/webhook",
        content=b"test webhook",
        headers={"Stripe-Signature": "test signature"},
    ).status_code == 200
    booking = client.get("/api/bookings/me", headers=user).json()[0]
    assert booking["status"] == "cancelled"
    assert booking["payment"]["status"] == "expired"
    assert seats(client, user) == 5


def test_search_filters(client, admin, user):
    make_event(client, admin)
    search = "/api/events/search"
    assert len(client.get(f"{search}?name=rock&max_price=600", headers=user).json()) == 1
    assert client.get(f"{search}?min_price=600", headers=user).json() == []
