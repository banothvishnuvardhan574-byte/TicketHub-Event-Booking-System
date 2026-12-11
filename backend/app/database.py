import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

load_dotenv()
database_url = os.getenv(
    "DATABASE_URL",
    "sqlite:///C:/Users/banot/OneDrive/Desktop/ticket booking/backend/tickets.db",
)
engine = create_engine(database_url)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db
