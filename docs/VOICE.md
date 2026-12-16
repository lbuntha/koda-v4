# Lesson voice

Skills call `koda.speech.say(text)` for each line. The SDK checks speech preferences and speaker availability, then tries a registered clip. If no clip matches, it uses device speech where available. Keep the words visible because devices may lack a suitable voice.

Lesson playback makes no requests to a paid tutor service. Generating recordings in advance can still cost money.

### Why the lookup is synchronous

`playClip` returns a boolean rather than a promise. If it answered
asynchronously, the caller could not fall through to device speech without awaiting it
first — which puts back the delay the recordings exist to remove.

That is why clips are **registered at import time** rather than fetched. A skill
globs its own `audio/` folder from `index.ts`, Vite emits each clip as a hashed
asset, and the URLs are known before anything renders. There is no request to
wait on and no window in which the app knows a phrase exists but cannot yet say
it.

---

## Who has the speaker

Use the SDK for speech so a new line can interrupt the previous one. The interrupted line finishes from the activity's perspective, allowing the round to continue. `holdVoiceFloor` lets longer media suppress skill speech and reactions until playback ends.

### Adding another holder

Use a distinct owner name for each player.

```ts
useEffect(() => {
  if (!playing) return;
  return holdVoiceFloor("story-player");
}, [playing]);
```

Release only clears the floor if you are still the one holding it, so a stale
cleanup from a component that has already been replaced cannot hand the speaker
back while a newer holder is talking.

### Testing it

Run `npm test -- src/skills/sdk/oneVoice.test.ts src/library/voice.test.ts` for the lesson and library playback checks.

## Recording

The key goes in `.env`, beside the one the server already reads:

```bash
echo 'GEMINI_API_KEY=your-key-here' >> .env
```

```bash
npm run voice:record -- --dry-run       # what would be recorded, no key needed
npm run voice:record -- --limit 5       # record five, to hear it before paying for 140
npm run voice:record -- --skill counting  # one skill only
GEMINI_API_KEY=... npm run voice:record # record everything missing
npm run voice:record -- --force         # re-record, e.g. after changing voice
```

Observation has a focused OpenAI command. It always selects the Observation
skill, the OpenAI provider, and the `marin` voice:

```bash
npm run voice:observation -- --dry-run
npm run voice:observation -- --limit 5
npm run voice:observation
npm run voice:plan -- --skill observation
```

Put `OPENAI_API_KEY` in the repository's ignored `.env` file before a recording
run. Never put the key in `voice.json`, an audio manifest, or a committed shell
script. The generated voice is disclosed in the Observation skill's Spoken
voice setting. Generated files are compressed and stored below
`src/skills/observation/audio/`; subsequent runs skip existing clips unless
`--force` is supplied.

Clips land in **the skill's own folder** — `src/skills/counting/audio/` — as WAV
named by a hash of the phrase, alongside a `manifest.json` mapping phrase to
file. Beside `assets/`, for the same reason: a skill is what it teaches, what it
draws with, and what it says, and removing it should take all three.

### Seeing the plan before you spend anything

```bash
npm run voice:plan                      # every skill
npm run voice:plan -- --skill addition  # one of them
```

No key needed. It prints the file each line will land in, the voice that will
read it, and the line itself:

```
addition: 49 phrases, 49 missing
  numbers/seven.wav                              Kore    "seven"
  prompts/start-at-6-and-count-on.wav            Kore    "Start at 6 and count on."
  correct/you-put-them-together.wav              Puck    "You put them together!"
  incorrect/hmm-lets-look-again.wav              Zephyr  "Hmm, let's look again."
  lessons/count-them-all-touch-every-one-in-bo…  Kore    "Count them all! Touch every one…"
```

`voice:plan` is `voice:record --dry-run`; the same flags apply.

### What each folder is, and when a child hears it

The folder is the clip's job, which is why the names are readable rather than
hashes — you can find a bad recording and replace it without resolving the
manifest by hand.

| Folder | What it holds | When it plays |
|---|---|---|
| `numbers/` | number words and digits — in the common pack, not a skill | the count-along, on every tap |
| `lessons/` | each lesson's `audioPrompt` | once, as the round opens |
| `prompts/` | fixed question wording, and expanded templates | the Read-aloud button |
| `phrases/` | fixed lines an activity says in passing | in play — "Put them together!" |
| `correct/` | praise variants | every right answer |
| `incorrect/` | encouragement variants | every wrong answer |

`correct/` and `incorrect/` are the reaction groups, and they rotate voices
across their phrases rather than recording each line in every voice — same
variety for a fraction of the calls. They are also **scoped per skill**, so
counting's praise never answers an addition round.

### The common pack

Most of what a skill says is its own. Some of it never is: `"seven"` is
`"seven"`, `"10 ones make 1 ten"` is the same fact in a counting frame and an
addition column, and `"Perfect!"` is as true of a story problem as of a
ten-frame. Those live in **`src/voice/common/`** — a voice that belongs to no
skill, registered once from `main.tsx`.

It used to be otherwise, and the fault was invisible: the number words sat in
counting's folder, and addition's count-along was instant only because counting
happened to be installed. The clip registry is keyed by phrase text, so the
sharing worked — but removing counting would have taken every other skill's
numbers with it, and the recorder, which works one folder at a time, made
addition pay again for twenty-one words the app could already say.

Two rules keep sharing safe:

- **A skill's own recording wins.** The pack fills gaps; it never overwrites.
  Record `"seven"` in your skill's own voice and yours is what plays, whichever
  order the two registrations happen to run in.
- **Its reactions are added to a skill's own, never substituted for them.** A
  skill that has recorded nothing still sounds finished; one that has recorded
  `"Brilliant counting!"` keeps it *and* draws on the neutral pool, rather than
  repeating its single line after every answer for a whole round.

What never changed: one skill's words still never reach another skill's round.
The pack holds only lines that name no subject, which is the test a phrase has
to pass to go in it. `"Brilliant counting!"` stays in counting; `"You put them
together!"` stays in addition.

```bash
npm run voice:record -- --skill common      # record the pack itself
npm run voice:record -- --skill addition    # skips what common already covers
npm run voice:record -- --skill addition --force   # record it anyway, in your own voice
```

### How many files

One per phrase. Counting currently declares **140**, so 140 clips at roughly
20 KB each — about 2.8 MB of WAV, emitted as hashed assets and cached like any
other static file.

That is the argument for `--import` below: mp3 is roughly a fifth the size, and
the recorder will take mp3 happily. It generates WAV only because Gemini returns
raw PCM and wrapping it in a RIFF header needs no external tool, where
transcoding would need ffmpeg.

**It is incremental.** A phrase whose file already exists is skipped, so adding
one lesson costs one API call. **It is content-addressed**, so editing a lesson's
wording produces a new file rather than leaving the old recording under the same
name — which would have the app cheerfully saying last week's copy.

**It never runs automatically.** Unlike `svg:ids` and the art seed, this costs
money per phrase and needs a key, so it stays a deliberate command.

### Bring your own voice

A paid model per phrase is not the only way, and for a fixed list of 140 lines it
is rarely the best one:

```bash
npm run voice:record -- --skill counting --import ./my-voice
```

The folder holds an `index.json` of `{ "phrase": "file.wav" }` plus the files it
names. They are installed under the same content-addressed names a generated clip
would get, so imported and generated clips are interchangeable. Any format a
browser will play works — wav, mp3, ogg, m4a. No API key is involved.

This is the path for a cheaper TTS provider, or for a real person reading the
lines, which for a children's app is usually the better product anyway.

---

## What gets recorded

Two sources, deliberately:

**Collected automatically** — every skill's `lessons.json`, reading
`params.play.audioPrompt`, `targetObjective` and `prompts.*`. Writing a lesson
therefore never means remembering to edit a phrase list.

**Declared in the skill's `voice.json`** — speech that lives in code rather than
in a lesson: number words, the digit range (`FroggySkip` speaks pad values, which
reach the forties), fixed lines like "10 ones make 1 ten", and templates such as
`"Touch each {subject}. Count as you go!"` expanded over the countable objects.

The templates are the one place that needs upkeep: a skill shipping a new
countable should add its name to `subjects`. Forgetting costs a slower prompt,
not a broken one.

---

## Adding speech to a skill

Call `koda.speech.say("...")`. Then either add the phrase to the skill's
`voice.json`, or put it in a lesson's `audioPrompt` where it is collected for
you, and run the recorder.

A skill that has never been recorded needs an `audio/manifest.json` of `{}` and
the `registerSkillVoice` call in its `index.ts` — see `skills/counting/index.ts`.
Until clips exist, every line speaks through device speech exactly as before.

Declare only what is yours. Number words, the place-value facts and neutral
praise are already in the common pack, so a new skill inherits them: it counts
aloud and congratulates a child on the day it ships, and the list it has to
record is its own lessons, its own prompts, and whatever praise names its own
subject.
