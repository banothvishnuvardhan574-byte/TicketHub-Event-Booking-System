"""Usage: python make_admin.py user@example.com (register the user first)."""
import sys

from sqlalchemy import select

from app.database import SessionLocal
from app.models import User

with SessionLocal() as db:
    user = db.scalar(select(User).where(User.email == sys.argv[1].lower()))
    if not user:
        sys.exit("User not found")
    user.is_admin = True
    db.commit()
    print("Done")
