# Koda's sample songs

The tunes are data in `songs.mjs`; `compose.mjs` plays them into WAV files and `bundle.py` converts them for the app. They are Koda's own, so they need no licence.

```sh
node scripts/music/compose.mjs /tmp/koda-songs
docker cp /tmp/koda-songs koda-v4-api-1:/tmp/koda-songs
docker cp scripts/music/bundle.py koda-v4-api-1:/tmp/bundle.py
docker exec -e PYTHONPATH=/srv koda-v4-api-1 python /tmp/bundle.py /tmp/koda-songs /tmp/music_seed
rm server/app/music_seed/*.m4a && docker cp koda-v4-api-1:/tmp/music_seed/. server/app/music_seed
```

A song keeps its id for good. A database that already has it keeps its own row, so a changed tune needs a new id.
