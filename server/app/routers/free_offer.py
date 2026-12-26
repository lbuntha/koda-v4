"""What the landing page may promise. Read signed out, so it says nothing about anybody."""

from datetime import date
from typing import Literal

from fastapi import APIRouter, Response

from app.deps import Db
from app.models.common import Model, now
from app.services import free_offer

router = APIRouter(prefix="/free-offer", tags=["billing"])


class FreeOfferOut(Model):
    who: Literal["new", "everyone"]
    months: int
    until: date | None = None


@router.get("")
async def current(db: Db, response: Response) -> FreeOfferOut | None:
    """The offer a family joining today would get, or null."""
    response.headers["Cache-Control"] = "public, max-age=60"
    offer = await free_offer.load(db)
    if offer is None or not offer.covers(now()):
        return None
    return FreeOfferOut(who=offer.who, months=offer.months, until=offer.until)
