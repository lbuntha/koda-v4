# Cube Academy

The Thinking skill `cube-play` is a draft for ages 6–12. Entry has no prerequisites.
Learners restore six solid faces, recognise pieces that a sequence preserves and
solve a new scramble independently. Counting provides the registration and
coaching reference. A legal turn is an intermediate action, so only a complete
cube submits a verdict.

## Lesson map

| Levels | Technique and concept | Activity | Practice |
|---|---|---|---|
| 1–3 | Reverse one, two or five turns · cube-first-turn, cube-turn-pair, cube-cube-challenge | twist | 4 |
| 4 | Mixed short positions | twist | Independent, resumable |
| 5–7 | Cross, corner insertion and middle edges · cube-cross, cube-corners, cube-middle | twist | 11 |
| 8–10 | Orient edges and corners, exchange final pieces · cube-edges, cube-sune, cube-swap | twist | 11 |
| 11 | Recall all six techniques without prompts | twist | Independent, resumable |
| 12 | Full solve · cube-full-solve | challenge | 13–16 |
| 13–16 | Three or 25 quarter turns, speed or race | challenge | Independent |

Every round asks 2–6 cubes, except a full 25-turn solve, which is one.

The six technique drills use prepared positions. An optional guide names the next
quarter turn by centre colour. A detour leaves the puzzle playable. Undo rejoins
the sequence, and Reset restores the original position. Every valid solution
counts. The tutorial uses an isolated board for demonstration and trial.
Interactive layer turns and inspection do not have a paper equivalent.

## Solving and timing

The short solver searches three turns from each end. The full solver uses
the MIT-licensed cubejs 1.3.2 model and two-phase solver, adapted to ES modules
in `src/vendor/cubejs`. A worker receives sticker coordinates, builds tables,
searches and verifies the final position. Full solutions need not be shortest.
The 25-turn generator alternates axes and is not a uniform random state sampler.

Machine search timing excludes setup and animation. Playback has a separate
clock. A race uses the same starting cube for both players and a configurable
machine turn interval. Finishing after the machine still completes the exercise.
Timed solves measure elapsed time from Start through the last turn. Records
are device-local and scoped by learner, skill, mode and scramble length.
Teacher previews do not write records.

## Verification

Use the skill contract, SDK, registry, lesson and curriculum suites, plus
`npm run voice:plan -- --skill cube-play`. Every spoken line is listed in `internal/voiceLines.ts`, in English and Khmer, for Voice Studio; none is recorded yet. Automatic coaching is off by default. Chrome checks use Koda SkillHost at 360 px
in light and dark themes, including a disconnected three-question round.
