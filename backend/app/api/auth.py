from datetime import datetime, timedelta
import math
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.config import settings
from app.core.security import (
    DEMO_STAFF_ACCOUNTS,
    create_access_token,
    get_current_user,
    get_optional_current_user,
    hash_password,
    verify_password,
    write_auth_audit_event,
)
from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    DemoAccountInfo,
    DemoAccountsResponse,
    LoginRequest,
    LoginResponse,
    MessageResponse,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        active=user.active,
    )


def _cookie_params(request: Request) -> dict:
    is_https = request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"
    secure = settings.is_production or is_https
    samesite = "none" if (settings.is_production and secure) else "lax"
    return {
        "httponly": True,
        "samesite": samesite,
        "secure": secure,
        "path": "/",
    }


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    now = datetime.utcnow()

    if not user or not user.active:
        write_auth_audit_event(
            db,
            action_type="Login Failed",
            actor_name=normalized_email or "Unknown",
            actor_role="Unauthenticated",
            details=f"Failed staff sign-in attempt for unknown or inactive account '{normalized_email}'.",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    # Check active lockout
    if user.locked_until and user.locked_until > now:
        remaining_secs = (user.locked_until - now).total_seconds()
        remaining_mins = max(1, math.ceil(remaining_secs / 60))
        write_auth_audit_event(
            db,
            action_type="Login Failed",
            actor_name=user.name,
            actor_role=user.role,
            details=f"Sign-in blocked for locked account '{user.email}'.",
            reference_id=user.id,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Account temporarily locked after repeated failed attempts. Try again in {remaining_mins} minute(s).",
        )

    # Clear expired lockout window before verifying
    if user.locked_until and user.locked_until <= now:
        user.locked_until = None
        user.failed_attempts = 0

    if not verify_password(payload.password, user.password_hash):
        user.failed_attempts += 1
        if user.failed_attempts >= settings.MAX_LOGIN_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=settings.LOCKOUT_MINUTES)
            write_auth_audit_event(
                db,
                action_type="Login Failed",
                actor_name=user.name,
                actor_role=user.role,
                details=(
                    f"Account '{user.email}' locked for {settings.LOCKOUT_MINUTES} minutes "
                    f"after {user.failed_attempts} consecutive failed login attempts."
                ),
                reference_id=user.id,
            )
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail=f"Account locked for {settings.LOCKOUT_MINUTES} minutes after {settings.MAX_LOGIN_ATTEMPTS} failed attempts.",
            )

        remaining_attempts = settings.MAX_LOGIN_ATTEMPTS - user.failed_attempts
        write_auth_audit_event(
            db,
            action_type="Login Failed",
            actor_name=user.name,
            actor_role=user.role,
            details=f"Invalid password for '{user.email}' (attempt {user.failed_attempts}/{settings.MAX_LOGIN_ATTEMPTS}).",
            reference_id=user.id,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid email or password. {remaining_attempts} attempt(s) remaining before temporary lockout.",
        )

    # Success
    user.failed_attempts = 0
    user.locked_until = None
    write_auth_audit_event(
        db,
        action_type="Login Success",
        actor_name=user.name,
        actor_role=user.role,
        details=f"Staff user '{user.email}' signed in as {user.role}.",
        reference_id=user.id,
    )
    db.commit()

    token = create_access_token(user_id=user.id, role=user.role)
    cookie_opts = _cookie_params(request)
    response.set_cookie(
        key=settings.AUTH_COOKIE_NAME,
        value=token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        **cookie_opts,
    )

    return LoginResponse(
        user=_user_to_response(user),
        message="Signed in successfully.",
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    current_user = get_optional_current_user(request, db)
    if current_user:
        write_auth_audit_event(
            db,
            action_type="Logout",
            actor_name=current_user.name,
            actor_role=current_user.role,
            details=f"Staff user '{current_user.email}' signed out.",
            reference_id=current_user.id,
        )
        db.commit()

    cookie_opts = _cookie_params(request)
    response.delete_cookie(
        key=settings.AUTH_COOKIE_NAME,
        path=cookie_opts["path"],
        samesite=cookie_opts["samesite"],
        secure=cookie_opts["secure"],
        httponly=cookie_opts["httponly"],
    )
    return MessageResponse(message="Signed out successfully.")


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return _user_to_response(current_user)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    write_auth_audit_event(
        db,
        action_type="Password Changed",
        actor_name=current_user.name,
        actor_role=current_user.role,
        details=f"Staff user '{current_user.email}' updated their password.",
        reference_id=current_user.id,
    )
    db.commit()
    return MessageResponse(message="Password updated successfully.")


@router.get("/demo-accounts", response_model=DemoAccountsResponse)
def get_demo_accounts():
    if not settings.DEMO_MODE:
        return DemoAccountsResponse(demo_mode=False, accounts=[])
    return DemoAccountsResponse(
        demo_mode=True,
        accounts=[DemoAccountInfo(**acct) for acct in DEMO_STAFF_ACCOUNTS],
    )
