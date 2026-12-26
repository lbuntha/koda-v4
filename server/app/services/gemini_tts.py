"""Gemini speech for one line, called from the API itself.

The app's Node server has its own Gemini voice route (`/api/library/voice`),
but that lives for one browser request and needs the browser's 15-minute
token. A Voice Studio "make all" run can take half an hour, so it runs here,
inside the API, and calls Gemini directly — the same model, the same four
voices and the same instructions as that route, so a line made either way
sounds the same. It skips the route's second call for word timings: a skill
line needs none, and that halves the cost.

Standard library only (`urllib` in a thread), as `payway` does: no new
dependency for one POST.
"""

import asyncio
import base64
import io
import json
import os
import wave
from dataclasses import dataclass
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.auth import Principal
from app.repos import system as system_repo
from app.security.permissions import principal_can
from app.services import key_box

ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
#: One line is a few seconds of speech; a minute and a half means Gemini is stuck.
TIMEOUT_S = 90
SAMPLE_RATE = 24_000

#: Same characters as the Library (server.ts LIBRARY_VOICE_CHARACTERS).
VOICES: dict[str, tuple[str, str]] = {
    "lila": ("Leda", "Use a youthful, gentle, cheerful storybook voice."),
    "milo": ("Puck", "Use an upbeat, playful young storyteller voice."),
    "zara": ("Zephyr", "Use a bright, curious young storyteller voice."),
    "ari": ("Achird", "Use a friendly, warm young storyteller voice."),
}

#: The language named in the instruction. An unlisted code is named by its
#: code, which Gemini understands well enough; add a name when adding a language.
LANGUAGE_NAMES = {"km": "Khmer", "en": "English", "vi": "Vietnamese", "th": "Thai", "lo": "Lao", "fr": "French"}


def model() -> str:
    return os.environ.get("GEMINI_TTS_MODEL") or "gemini-3.1-flash-tts-preview"


class TtsError(Exception):
    """A line Gemini did not speak. `retry` says whether trying again may help;
    `fatal` says no later line will work either (a bad key), so stop the run."""

    def __init__(self, message: str, *, retry: bool = False, fatal: bool = False, wait_s: float | None = None):
        super().__init__(message)
        self.retry = retry
        self.fatal = fatal
        self.wait_s = wait_s


@dataclass(frozen=True)
class KeyChoice:
    key: str | None
    #: Why there is no key, in words for the author.
    reason: str = ""


async def key_for(db: AsyncIOMotorDatabase, p: Principal) -> KeyChoice:
    """The key this person's Studio work is paid with: their own, else Koda's for
    the owner (`ai:shared`) — the rule `/me/ai-keys/{provider}/resolve` keeps.
    AI is for Koda admins only."""
    if not principal_can(p, "system:write"):
        return KeyChoice(None, "Only a Koda admin can use AI.")
    row = await db.user_ai_keys.find_one({"_id": f"{p.subject_id}:gemini"})
    own = key_box.unseal(row["sealed"]) if row else None
    if own:
        return KeyChoice(own)
    if principal_can(p, "ai:shared"):
        shared = await system_repo.value_of(db, "ai.geminiApiKey", "")
        if shared:
            return KeyChoice(shared)
        return KeyChoice(None, "No Gemini key is set. Add one in Admin → API keys.")
    return KeyChoice(None, "Add your own Gemini key in Settings → My AI keys to make voices.")


def instruction(text: str, lang: str, voice: str) -> str:
    _, direction = VOICES.get(voice, VOICES["lila"])
    name = LANGUAGE_NAMES.get(lang.split("-")[0], lang)
    return (
        f"Read this {name} line from a children's learning game aloud. {direction} "
        f"Read slowly and clearly, exactly as written. Do not translate or add anything: {text}"
    )


def pcm_to_wav(pcm: bytes, rate: int = SAMPLE_RATE) -> bytes:
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return out.getvalue()


def _retry_after(body: str) -> float | None:
    """Gemini's 429 names how long to wait ("retryDelay": "17s")."""
    try:
        for detail in json.loads(body).get("error", {}).get("details", []):
            delay = detail.get("retryDelay")
            if isinstance(delay, str) and delay.endswith("s"):
                return float(delay[:-1])
    except (ValueError, AttributeError):
        pass
    return None


def _post(key: str, payload: dict) -> dict:
    req = Request(
        ENDPOINT.format(model=model()),
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
        method="POST",
    )
    try:
        with urlopen(req, timeout=TIMEOUT_S) as res:  # noqa: S310 — fixed https endpoint
            return json.loads(res.read())
    except HTTPError as exc:
        body = exc.read().decode(errors="replace")
        try:
            message = json.loads(body).get("error", {}).get("message") or body[:200]
        except ValueError:
            message = body[:200] or str(exc)
        if exc.code == 429:
            raise TtsError(f"Gemini is busy: {message}", retry=True, wait_s=_retry_after(body)) from None
        if exc.code in (401, 403):
            raise TtsError(f"Gemini refused the key: {message}", fatal=True) from None
        if exc.code >= 500:
            raise TtsError(f"Gemini failed: {message}", retry=True) from None
        raise TtsError(f"Gemini refused this line: {message}") from None
    except (URLError, TimeoutError, OSError) as exc:
        raise TtsError(f"Gemini could not be reached: {exc}", retry=True) from None


async def speak(key: str, text: str, lang: str, voice: str) -> bytes:
    """One line as WAV bytes. Billed per call."""
    voice_name, _ = VOICES.get(voice, VOICES["lila"])
    payload = {
        "contents": [{"parts": [{"text": instruction(text, lang, voice)}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}},
        },
    }
    body = await asyncio.to_thread(_post, key, payload)
    try:
        data = body["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
    except (KeyError, IndexError, TypeError):
        raise TtsError("Gemini returned no audio for this line.", retry=True) from None
    pcm = base64.b64decode(data)
    if not pcm:
        raise TtsError("Gemini returned empty audio.", retry=True)
    return pcm_to_wav(pcm)
