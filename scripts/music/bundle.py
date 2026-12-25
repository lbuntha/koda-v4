"""Turn the composed WAVs into the app's sample songs (`server/app/music_seed`).

Run in the api image, which has ffmpeg: see README.md in this folder.
"""

import hashlib
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from app.music_store import encode

source, target = Path(sys.argv[1]), Path(sys.argv[2])
target.mkdir(parents=True, exist_ok=True)


def bundle(song: dict) -> dict:
    data, seconds = encode((source / f"{song['id']}.wav").read_bytes())
    file_id = hashlib.sha256(data).hexdigest()
    (target / f"{file_id}.m4a").write_bytes(data)
    return {**song, "file": file_id, "bytes": len(data), "seconds": seconds, "licence": "koda", "owner": "Koda"}


with ThreadPoolExecutor(2) as pool:
    songs = list(pool.map(bundle, json.loads((source / "songs.json").read_text())))
(target / "songs.json").write_text(json.dumps(songs, ensure_ascii=False, indent=2) + "\n")
print("\n".join(f"{s['id']}: {s['seconds']} s, {s['bytes'] // 1024} KB" for s in songs))
