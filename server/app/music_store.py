"""SC14 · Learning music files: converted once, kept by the hash of their bytes.

Like Library audio the bytes stay out of MongoDB (a folder on one server, the
bucket on Cloud Run), but in music quality: `audio_store` is 32 kbps mono, made
for one voice. The sample songs ship with the app in `music_seed/` under the
same kind of id, so they need no upload.
"""

from __future__ import annotations

import asyncio
import hashlib
import subprocess
import tempfile
from pathlib import Path

from app.settings import settings

CONTENT_TYPE = "audio/mp4"
MAX_UPLOAD = 20 * 1024 * 1024
MIN_SECONDS, MAX_SECONDS = 5, 600
BUNDLED = Path(__file__).parent / "music_seed"

# 96 kbps AAC stereo is about 0.7 MB a minute: good enough for soft background
# music on a phone, small enough for the phone to keep. Every song is brought to
# one loudness, so changing song never surprises a child.
BITRATE = "96k"
LOUDNESS = "loudnorm=I=-18:TP=-2:LRA=11"

#: One conversion at a time: a second upload waits rather than slowing lessons down.
_converting = asyncio.Semaphore(1)


def demuxer_of(data: bytes) -> str | None:
    """The file's real format, read from its first bytes. Names and types a browser sends are not trusted."""
    if data[:3] == b"ID3" or (len(data) > 1 and data[0] == 0xFF and data[1] & 0xE0 == 0xE0 and data[1] & 0x06):
        return "mp3"
    if data[4:8] == b"ftyp":
        return "mov"
    if data[:4] == b"OggS":
        return "ogg"
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    return None


def encode(data: bytes) -> tuple[bytes, float]:
    """The song as the app plays it, and its length in seconds. `ValueError` says why not."""
    demuxer = demuxer_of(data)
    if demuxer is None:
        raise ValueError("Upload an MP3, M4A, OGG or WAV song.")
    with tempfile.TemporaryDirectory(prefix="koda-music-") as tmp:
        source, target = Path(tmp) / "source", Path(tmp) / "track.m4a"
        source.write_bytes(data)
        try:
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error", "-protocol_whitelist", "file", "-f", demuxer, "-i", str(source),
                    "-map", "0:a:0", "-vn", "-t", str(MAX_SECONDS + 2), "-af", LOUDNESS, "-ar", "44100", "-ac", "2",
                    "-c:a", "aac", "-b:a", BITRATE,
                    # No cover pictures, comments or names from the uploaded file.
                    "-map_metadata", "-1", "-map_chapters", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                    "-movflags", "+faststart", str(target),
                ],
                check=True, capture_output=True, timeout=150,
            )
            seconds = float(subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(target)],
                check=True, capture_output=True, timeout=20, text=True,
            ).stdout)
        except (OSError, ValueError, subprocess.SubprocessError) as exc:
            raise ValueError("This song could not be read. Try saving it as MP3.") from exc
        if not MIN_SECONDS <= seconds <= MAX_SECONDS:
            raise ValueError("A song is 5 seconds to 10 minutes long.")
        return target.read_bytes(), round(seconds, 1)


def _bucket():
    from google.cloud import storage

    return storage.Client().bucket(settings().library_audio_bucket)


def _object_name(file_id: str) -> str:
    return f"learning-music/{file_id[:2]}/{file_id}.m4a"


def _local_path(file_id: str) -> Path:
    return Path(settings().learning_music_dir).expanduser().resolve() / file_id[:2] / f"{file_id}.m4a"


async def put(data: bytes) -> tuple[str, int, float]:
    """Convert and keep one song: its id, size in bytes and length in seconds."""
    async with _converting:
        song, seconds = await asyncio.to_thread(encode, data)
    file_id = hashlib.sha256(song).hexdigest()

    def store() -> None:
        if settings().library_audio_bucket:
            blob = _bucket().blob(_object_name(file_id))
            if not blob.exists():
                blob.upload_from_string(song, content_type=CONTENT_TYPE)
            return
        path = _local_path(file_id)
        if path.exists():
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=f".{file_id}-", suffix=".tmp", delete=False) as temp:
            temp.write(song)
            temporary = Path(temp.name)
        temporary.replace(path)

    await asyncio.to_thread(store)
    return file_id, len(song), seconds


async def get(file_id: str) -> bytes | None:
    def read() -> bytes | None:
        bundled = BUNDLED / f"{file_id}.m4a"
        if bundled.is_file():
            return bundled.read_bytes()
        if settings().library_audio_bucket:
            blob = _bucket().blob(_object_name(file_id))
            return blob.download_as_bytes() if blob.exists() else None
        path = _local_path(file_id)
        return path.read_bytes() if path.is_file() else None

    return await asyncio.to_thread(read)


async def delete(file_id: str) -> None:
    """Remove an uploaded file no track names any more. A bundled song stays."""

    def remove() -> None:
        if settings().library_audio_bucket:
            blob = _bucket().blob(_object_name(file_id))
            if blob.exists():
                blob.delete()
            return
        _local_path(file_id).unlink(missing_ok=True)

    await asyncio.to_thread(remove)
