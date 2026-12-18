"""Interactively create the two local staff accounts; passwords are never printed."""
from __future__ import annotations

from getpass import getpass
from uuid import uuid4

from sqlalchemy import text

from FULL_CODE.backend.app.main import ENGINE, _hash_password
from FULL_CODE.backend.init_db import initialize


def main() -> None:
    initialize()
    for role in ("nurse", "admin"):
        staff_id = input(f"{role.title()} staff ID: ").strip()
        if not staff_id:
            raise SystemExit("Staff ID cannot be blank.")
        password = getpass(f"{role.title()} password (10+ characters): ")
        confirm = getpass("Confirm password: ")
        if len(password) < 10 or password != confirm:
            raise SystemExit("Passwords must match and be at least 10 characters.")
        with ENGINE.begin() as connection:
            existing = connection.execute(text("SELECT id FROM staff WHERE lower(staff_id)=lower(:id)"), {"id": staff_id}).first()
            if existing:
                connection.execute(text("UPDATE staff SET password_hash=:hash,role=:role WHERE id=:id"), {"hash": _hash_password(password), "role": role, "id": existing[0]})
            else:
                connection.execute(text("INSERT INTO staff(id,staff_id,password_hash,role,created_at) VALUES(:id,:staff,:hash,:role,:at)"), {"id": str(uuid4()), "staff": staff_id, "hash": _hash_password(password), "role": role, "at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat()})
        del password, confirm
        print(f"{role.title()} account saved.")


if __name__ == "__main__":
    main()
