"""Which skills the landing page may name. Read signed out, so it says nothing about anybody."""

from fastapi import APIRouter, Response

from app.deps import Db
from app.repos import skills as skills_repo

router = APIRouter(prefix="/published-skills", tags=["skills"])


@router.get("")
async def published(db: Db, response: Response) -> list[str]:
    """The ids of the skills open to children today."""
    response.headers["Cache-Control"] = "public, max-age=60"
    return [
        row["id"]
        for row in await skills_repo.list_all(db)
        if row.get("status") == "published" and row.get("enabled", True)
    ]
