"""A line a skill says starts at once and is as loud as the rest."""

import re
import shutil
import subprocess

import pytest

from app import audio_store

pytestmark = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")


def _late_voice(path, volume: float) -> bytes:
    """0.6 s of quiet, then a second of tone."""
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"sine=f=300:d=1,volume={volume},adelay=600", str(path)],
        check=True,
    )
    return path.read_bytes()


def _measure(path, data: bytes) -> tuple[float, float]:
    path.write_bytes(data)
    log = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(path), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True, check=True
    ).stderr
    seconds = float(re.search(r"Duration: 00:00:([\d.]+)", log)[1])
    return seconds, float(re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1])


def test_the_quiet_goes_and_loudness_is_even(tmp_path):
    found = [
        _measure(tmp_path / "out.m4a", audio_store._encode_m4a(_late_voice(tmp_path / "in.wav", v), "audio/wav", True)) for v in (0.4, 4)
    ]
    assert all(seconds < 1.25 for seconds, _ in found)
    assert abs(found[0][1] - found[1][1]) < 2


def test_a_book_sentence_keeps_its_timing(tmp_path):
    seconds, _ = _measure(tmp_path / "out.m4a", audio_store._encode_m4a(_late_voice(tmp_path / "in.wav", 4), "audio/wav"))
    assert seconds > 1.5
