from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StrictInt


def to_naive_utc(value: datetime) -> datetime:
    if value.tzinfo:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def fits_bcrypt(value: str) -> str:
    if len(value.encode()) > 72:
        raise ValueError("Password is too long")
    return value


InputTime = Annotated[datetime, AfterValidator(to_naive_utc)]
OutputTime = Annotated[datetime, AfterValidator(lambda v: v.replace(tzinfo=timezone.utc))]
Text = Annotated[str, Field(min_length=1, max_length=200)]
Count = Annotated[StrictInt, Field(ge=1, le=1_000_000)]


class Credentials(BaseModel):
    email: EmailStr
    password: Annotated[str, Field(min_length=8), AfterValidator(fits_bcrypt)]


class EventIn(BaseModel):
    code: Annotated[Text, AfterValidator(str.upper)]
    name: Text
    venue: Text
    category: Literal["concert", "conference", "sports", "theatre"]
    starts_at: InputTime
    price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    seats_available: StrictInt = Field(ge=0, le=1_000_000)


class EventOut(EventIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    starts_at: OutputTime


class BookIn(BaseModel):
    tickets: Count


class SeatsIn(BaseModel):
    seats: Count


class CheckoutOut(BaseModel):
    checkout_url: str
    booking_id: int


class TicketOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ticket_number: int
    ticket_code: str


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    status: str


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    event: EventOut
    tickets: int
    total_price: Decimal
    booked_at: OutputTime
    status: str
    payment: PaymentOut | None = None
    tickets_issued: list[TicketOut] = Field(default_factory=list)
