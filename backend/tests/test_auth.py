from datetime import datetime, timedelta
from app.config import settings
from app.models.audit import AuditEvent
from app.models.user import User


def test_login_success_sets_httponly_cookie_and_writes_audit(client, db_session, seeded_users):
    cred = seeded_users["Doctor"]
    res = client.post(
        "/api/auth/login",
        json={"email": cred["email"], "password": cred["password"]},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["email"] == cred["email"]
    assert data["user"]["role"] == "Doctor"
    assert "password_hash" not in data["user"]

    # Cookie must be httpOnly
    set_cookie_header = res.headers.get("set-cookie", "")
    assert settings.AUTH_COOKIE_NAME in set_cookie_header
    assert "httponly" in set_cookie_header.lower()

    # /api/auth/me works using cookie
    me_res = client.get("/api/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["role"] == "Doctor"

    # Audit log recorded
    audit = db_session.query(AuditEvent).filter(AuditEvent.action_type == "Login Success").first()
    assert audit is not None
    assert audit.actor_role == "Doctor"


def test_wrong_password_returns_401_and_audits_failure(client, db_session, seeded_users):
    cred = seeded_users["Nurse"]
    res = client.post(
        "/api/auth/login",
        json={"email": cred["email"], "password": "WrongPassword!"},
    )
    assert res.status_code == 401
    assert "Invalid email or password" in res.json()["detail"]

    user = db_session.query(User).filter(User.email == cred["email"]).first()
    assert user.failed_attempts == 1
    assert user.locked_until is None

    audit = db_session.query(AuditEvent).filter(AuditEvent.action_type == "Login Failed").first()
    assert audit is not None


def test_account_locks_for_10_minutes_after_5_failed_attempts(client, db_session, seeded_users):
    cred = seeded_users["Bed Manager"]

    # 4 failed attempts return 401
    for attempt in range(4):
        res = client.post(
            "/api/auth/login",
            json={"email": cred["email"], "password": f"WrongPass-{attempt}"},
        )
        assert res.status_code == 401

    # 5th failed attempt triggers 10-minute lock (423)
    res_5 = client.post(
        "/api/auth/login",
        json={"email": cred["email"], "password": "WrongPass-final"},
    )
    assert res_5.status_code == 423
    assert "locked" in res_5.json()["detail"].lower()

    user = db_session.query(User).filter(User.email == cred["email"]).first()
    assert user.failed_attempts == 5
    assert user.locked_until is not None
    assert user.locked_until > datetime.utcnow() + timedelta(minutes=8)

    # Even with the CORRECT password, login is blocked while locked
    res_correct_while_locked = client.post(
        "/api/auth/login",
        json={"email": cred["email"], "password": cred["password"]},
    )
    assert res_correct_while_locked.status_code == 423

    # Once lockout expires, valid password succeeds and resets counters
    user.locked_until = datetime.utcnow() - timedelta(seconds=1)
    db_session.commit()

    res_after_expiry = client.post(
        "/api/auth/login",
        json={"email": cred["email"], "password": cred["password"]},
    )
    assert res_after_expiry.status_code == 200
    db_session.refresh(user)
    assert user.failed_attempts == 0
    assert user.locked_until is None


def test_logout_clears_session_and_writes_audit(client, db_session, login_as):
    login_as("Admin")
    assert client.get("/api/auth/me").status_code == 200

    logout_res = client.post("/api/auth/logout")
    assert logout_res.status_code == 200
    assert "signed out" in logout_res.json()["message"].lower()

    # Cookie cleared -> /api/auth/me must now reject
    assert client.get("/api/auth/me").status_code == 401

    audit = db_session.query(AuditEvent).filter(AuditEvent.action_type == "Logout").first()
    assert audit is not None
    assert audit.actor_role == "Admin"


def test_change_password_updates_credentials(client, seeded_users, login_as):
    cred = seeded_users["Emergency Desk"]
    login_as("Emergency Desk")

    # Wrong current password rejected
    bad = client.post(
        "/api/auth/change-password",
        json={"current_password": "NotMyPassword", "new_password": "NewStrongPassword!9"},
    )
    assert bad.status_code == 400

    # Correct current password succeeds
    ok = client.post(
        "/api/auth/change-password",
        json={"current_password": cred["password"], "new_password": "NewStrongPassword!9"},
    )
    assert ok.status_code == 200

    client.post("/api/auth/logout")
    # Old password fails, new password succeeds
    assert client.post("/api/auth/login", json={"email": cred["email"], "password": cred["password"]}).status_code == 401
    assert client.post("/api/auth/login", json={"email": cred["email"], "password": "NewStrongPassword!9"}).status_code == 200


def test_role_protection_across_staff_and_emergency_endpoints(client, login_as):
    # Unauthenticated requests to staff and emergency staff routes are rejected (401)
    assert client.get("/api/patients").status_code == 401
    assert client.get("/api/beds").status_code == 401
    assert client.get("/api/queues").status_code == 401
    assert client.get("/api/labs").status_code == 401
    assert client.get("/api/audit-logs").status_code == 401
    assert client.get("/api/emergency/cases").status_code == 401
    assert client.get("/api/ambulances").status_code == 401

    # Lab Technician: allowed on /labs and /queues, forbidden on /patients, /beds, /audit-logs, /emergency/cases
    login_as("Lab Technician")
    assert client.get("/api/labs").status_code == 200
    assert client.get("/api/queues").status_code == 200
    assert client.get("/api/patients").status_code == 403
    assert client.get("/api/beds").status_code == 403
    assert client.get("/api/audit-logs").status_code == 403
    assert client.get("/api/emergency/cases").status_code == 403

    # Emergency Desk: allowed on /emergency/cases, /ambulances, /patients, /queues; forbidden on /labs & /audit-logs
    login_as("Emergency Desk")
    assert client.get("/api/emergency/cases").status_code == 200
    assert client.get("/api/ambulances").status_code == 200
    assert client.get("/api/patients").status_code == 200
    assert client.get("/api/labs").status_code == 403
    assert client.get("/api/audit-logs").status_code == 403

    # Admin: allowed on /audit-logs and all other staff endpoints
    login_as("Admin")
    assert client.get("/api/audit-logs").status_code == 200
    assert client.get("/api/emergency/cases").status_code == 200
    assert client.get("/api/labs").status_code == 200


def test_demo_accounts_endpoint_respects_demo_mode(client, monkeypatch):
    monkeypatch.setattr(settings, "DEMO_MODE", True)
    res_on = client.get("/api/auth/demo-accounts")
    assert res_on.status_code == 200
    assert res_on.json()["demo_mode"] is True
    assert len(res_on.json()["accounts"]) == 6

    monkeypatch.setattr(settings, "DEMO_MODE", False)
    res_off = client.get("/api/auth/demo-accounts")
    assert res_off.status_code == 200
    assert res_off.json()["demo_mode"] is False
    assert res_off.json()["accounts"] == []
