import os
import sys
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ── Import ALL models FIRST so every table is registered on Base.metadata ─────
import app.models  # noqa: F401

from app.core.security import DEMO_STAFF_ACCOUNTS, hash_password
from app.database import Base, get_db
from app.main import app
from app.models.user import User

SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"


@pytest.fixture(scope="function")
def test_engine():
    """Fresh in-memory SQLite engine per test — all tables created from Base.metadata."""
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture(scope="function")
def db_session(test_engine):
    Session = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    session = Session()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(scope="function")
def client(db_session):
    """TestClient with every get_db() call redirected to the test session."""

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def seeded_users(db_session):
    """Seed one demo user per role into the test DB and return role -> credentials map."""
    creds = {}
    for acct in DEMO_STAFF_ACCOUNTS:
        user = User(
            id=acct["id"],
            name=acct["name"],
            email=acct["email"].lower(),
            password_hash=hash_password(acct["password"]),
            role=acct["role"],
            active=True,
            failed_attempts=0,
            locked_until=None,
        )
        db_session.add(user)
        creds[acct["role"]] = {"email": acct["email"], "password": acct["password"], "id": acct["id"]}
    db_session.commit()
    return creds


@pytest.fixture(scope="function")
def login_as(client, seeded_users):
    """Helper fixture to sign in the shared TestClient as a given staff role."""

    def _login(role: str = "Admin"):
        cred = seeded_users[role]
        res = client.post("/api/auth/login", json={"email": cred["email"], "password": cred["password"]})
        assert res.status_code == 200, f"Login failed for {role}: {res.text}"
        return res.json()["user"]

    return _login
