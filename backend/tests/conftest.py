import os

# Tests drop all tables, so they never use DATABASE_URL from .env.
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", "sqlite:///test.db")
os.environ["SECRET_KEY"] = "test-secret-key-that-is-at-least-32-bytes"

import pytest
from fastapi.testclient import TestClient

from app.database import Base, SessionLocal, engine
from app.main import app
from app.models import User


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def login(client):
    def _login(email, admin=False):
        body = {"email": email, "password": "password123"}
        user_id = client.post("/api/auth/register", json=body).json()["id"]
        if admin:
            with SessionLocal() as db:
                db.get(User, user_id).is_admin = True
                db.commit()
        token = client.post("/api/auth/login", json=body).json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    return _login
