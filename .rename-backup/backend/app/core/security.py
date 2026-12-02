import base64
import hashlib
import hmac
import json
import time
import uuid
from datetime import datetime
from typing import Callable, Iterable, Optional

import bcrypt
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.audit import AuditEvent
from app.models.user import User

STAFF_ROLES = (
    "Emergency Desk",
    "Doctor",
    "Nurse",
    "Bed Manager",
    "Lab Technician",
    "Admin",
)

# Demo accounts seeded and displayed ONLY when settings.DEMO_MODE is True.
# Production deployments must integrate with the hospital's SSO (SAML/OIDC).
DEMO_STAFF_ACCOUNTS = [
    {
        "id": "usr-demo-emergency",
        "name": "Priya Menon",
        "email": "emergency.desk@aims.demo",
        "password": "Demo@Emergency1",
        "role": "Emergency Desk",
    },
    {
        "id": "usr-demo-doctor",
        "name": "Dr. Vikram Malhotra",
        "email": "doctor@aims.demo",
        "password": "Demo@Doctor1",
        "role": "Doctor",
    },
    {
        "id": "usr-demo-nurse",
        "name": "Nurse Suma Reddy",
        "email": "nurse@aims.demo",
        "password": "Demo@Nurse1",
        "role": "Nurse",
    },
    {
        "id": "usr-demo-bedmgr",
        "name": "Balu Coordinator",
        "email": "bed.manager@aims.demo",
        "password": "Demo@BedMgr1",
        "role": "Bed Manager",
    },
    {
        "id": "usr-demo-lab",
        "name": "Kiran Lab Lead",
        "email": "lab.tech@aims.demo",
        "password": "Demo@LabTech1",
        "role": "Lab Technician",
    },
    {
        "id": "usr-demo-admin",
        "name": "Dr. Ramesh Bose",
        "email": "admin@aims.demo",
        "password": "Demo@Admin1",
        "role": "Admin",
    },
]


def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            password_hash.encode("utf-8"),
        )
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(
    user_id: str,
    role: str,
    expires_minutes: Optional[int] = None,
) -> str:
    ttl = expires_minutes if expires_minutes is not None else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user_id,
        "role": role,
        "iat": now,
        "exp": now + ttl * 60,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(
        settings.effective_auth_secret.encode("utf-8"),
        signing_input,
        hashlib.sha256,
    ).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed token")
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            settings.effective_auth_secret.encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Invalid token signature")
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        exp = int(payload.get("exp", 0))
        if exp <= int(time.time()):
            raise ValueError("Token expired")
        if not payload.get("sub") or not payload.get("role"):
            raise ValueError("Missing claims")
        return payload
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required or session expired.",
        ) from exc


def extract_token_from_request(request: Request) -> Optional[str]:
    cookie_token = request.cookies.get(settings.AUTH_COOKIE_NAME)
    if cookie_token:
        return cookie_token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip() or None
    return None


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    token = extract_token_from_request(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    payload = decode_access_token(token)
    user = db.query(User).filter(User.id == payload["sub"]).first()
    if not user or not user.active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is inactive or not found.",
        )

    if user.locked_until and user.locked_until > datetime.utcnow():
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="Account is temporarily locked.",
        )

    return user


def get_optional_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> Optional[User]:
    token = extract_token_from_request(request)
    if not token:
        return None
    try:
        payload = decode_access_token(token)
    except HTTPException:
        return None
    return db.query(User).filter(User.id == payload["sub"], User.active == True).first()


def require_role(*allowed_roles: str) -> Callable[[User], User]:
    allowed_set = set(allowed_roles)

    def _role_dependency(current_user: User = Depends(get_current_user)) -> User:
        if allowed_set and current_user.role not in allowed_set:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role}' is not authorized for this resource.",
            )
        return current_user

    return _role_dependency


def write_auth_audit_event(
    db: Session,
    action_type: str,
    actor_name: str,
    actor_role: str,
    details: str,
    reference_id: Optional[str] = None,
) -> None:
    db.add(
        AuditEvent(
            id=f"aud-auth-{uuid.uuid4().hex[:10]}",
            timestamp=datetime.utcnow(),
            action_type=action_type,
            actor_name=actor_name,
            actor_role=actor_role,
            details=details,
            reference_id=reference_id,
        )
    )
