"""SC12a · The languages Koda's own content is written in.

Content (City cards, holiday names and facts) keeps one text per language
code, never fixed English and Khmer fields, so a new language needs no code
change: the admin adds it to this list and writes the texts. A child sees one
language only, the one they chose; where a text is missing they see the first
needed language. Stored as the `content.languages` system setting; empty means
English and Khmer, both needed. `src/lib/contentLanguages.ts` is the client side.

App labels (buttons, menus) are separate: they live in the i18n catalogs.
"""

from __future__ import annotations

import json
from typing import Annotated, Any

from pydantic import Field, ValidationError, model_validator

from app.models.common import Model

SETTING = "content.languages"
CODE = r"^[a-z]{2,3}$"

LangCode = Annotated[str, Field(pattern=CODE)]


def texts_of(max_length: int) -> Any:
    """One text per language code: `{"en": "…", "km": "…"}`."""
    return Annotated[dict[LangCode, Annotated[str, Field(max_length=max_length)]], Field(max_length=20)]


class ContentLanguage(Model):
    code: str = Field(pattern=CODE)
    #: How the admin sees it, such as "Thai".
    name: str = Field(min_length=1, max_length=40)
    #: Needed before content can be published.
    required: bool = False


class ContentLanguages(Model):
    languages: list[ContentLanguage] = Field(min_length=1, max_length=20)

    @model_validator(mode="after")
    def sane(self):
        codes = [lang.code for lang in self.languages]
        if len(codes) != len(set(codes)):
            raise ValueError("Each language once.")
        if not any(lang.required for lang in self.languages):
            raise ValueError("At least one language must be needed to publish.")
        return self


DEFAULT: list[dict[str, Any]] = [
    {"code": "en", "name": "English", "required": True},
    {"code": "km", "name": "Khmer", "required": True},
]


def parse(raw: Any) -> list[dict[str, Any]]:
    """The stored list, or the default when it is empty or broken."""
    if isinstance(raw, str) and raw.strip():
        try:
            return ContentLanguages.model_validate_json(raw).model_dump()["languages"]
        except ValidationError:
            pass
    return [dict(lang) for lang in DEFAULT]


def required_codes(languages: list[dict[str, Any]]) -> list[str]:
    return [lang["code"] for lang in languages if lang.get("required")]


def missing(texts: dict[str, str] | None, codes: list[str]) -> list[str]:
    """The needed languages a text has not been written in yet."""
    texts = texts or {}
    return [code for code in codes if not str(texts.get(code, "")).strip()]


def clean_texts(texts: dict[str, str] | None) -> dict[str, str]:
    """Trimmed, empty ones dropped."""
    return {code: value.strip() for code, value in (texts or {}).items() if value and value.strip()}


async def load(db: Any) -> list[dict[str, Any]]:
    from app.repos import system as system_repo

    return parse(await system_repo.value_of(db, SETTING, ""))


def dumps(languages: list[dict[str, Any]]) -> str:
    return json.dumps({"languages": languages}, ensure_ascii=False)
