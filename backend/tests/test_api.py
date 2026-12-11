import pytest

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


def test_duplicate_email_rejected(client, user):
    body = {"email": "user@example.com", "password": "password123"}
    assert client.post("/api/auth/register", json=body).status_code == 409


def test_only_admin_creates_events(client, user):
    assert make_event(client, user).status_code == 403


def test_duplicate_event_code_rejected(client, admin):
    make_event(client, admin)
    assert make_event(client, admin, code="rock1").status_code == 409


def test_booking_records_total_and_reduces_seats(client, admin, user):
    make_event(client, admin)
    response = book(client, user, 2)
    assert response.status_code == 201
    assert response.json()["total_price"] == "1000.00"
    assert seats(client, user) == 3


@pytest.mark.parametrize("tickets", [0, -1, 1.5, "2", 6])
def test_invalid_ticket_count_changes_nothing(client, admin, user, tickets):
    make_event(client, admin)
    assert book(client, user, tickets).status_code in (400, 422)
    assert seats(client, user) == 5


def test_past_event_cannot_be_booked(client, admin, user):
    make_event(client, admin, starts_at="2000-01-01T00:00:00Z")
    assert book(client, user, 1).status_code == 400


def test_cancel_rules(client, admin, user):
    make_event(client, admin)
    book(client, user, 2)
    url = "/api/bookings/1/cancel"
    assert client.post(url, headers=admin).status_code == 403
    assert client.post(url, headers=user).json()["status"] == "cancelled"
    assert client.post(url, headers=user).status_code == 400
    assert seats(client, user) == 5


def test_search_filters(client, admin, user):
    make_event(client, admin)
    search = "/api/events/search"
    assert len(client.get(f"{search}?name=rock&max_price=600", headers=user).json()) == 1
    assert client.get(f"{search}?min_price=600", headers=user).json() == []
