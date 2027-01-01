import { seededRandom, type Pace } from "..";
import { createMixer, type Mixer } from "../early";
import { slipOf } from "./answers";
import { finish, setupOf, signature, toolsFor, type Draft, type Params, type Question, type Unit } from "./question";

const SIZES = [0, 1, 1, 2, 2] as const;
/** Koda's mistake is the third question, for a child who is doing well. */
const SLIP = 3;

/** Asks the questions of one skill. `first` is the lesson when none is named; `tag` starts its names in the log. */
export function createAsker({ makers, first, tag }: { makers: Unit; first: string; tag: string }) {
  const mixer = createMixer();
  const seen = new Map<string, string[]>();

  /** Koda's own example of each lesson: always the same one, and a child is never asked it. */
  const demos = new Map<string, Draft>();
  function exampleFor(mode: string): Draft {
    const known = demos.get(mode);
    if (known) return known;
    const draft = makers[mode](toolsFor(1, 0, createMixer(seededRandom(`koda-${mode}`))));
    demos.set(mode, draft);
    return draft;
  }
  /** The same card order every time, so the example never moves between looks. */
  const demoOf = (mode: string): Question => finish(mode, { ...exampleFor(mode), ask: { key: `teach.${mode}` } }, createMixer(seededRandom(`koda-${mode}`)), tag, { id: `demo-${mode}`, demo: true });

  /** A question not met lately, and never Koda's own example. */
  function fresh(mode: string, step: number, size: 0 | 1 | 2, mix: Mixer = mixer, from = seen): Draft {
    const last = from.get(mode) ?? [], shown = signature({ ...exampleFor(mode), ask: undefined }), tools = toolsFor(step, size, mix);
    let draft = makers[mode](tools);
    // A small lesson may have nothing left that is new: then only the rest of the round is kept out.
    for (let i = 0; i < 160 && ((i < 60 ? last : last.slice(-Math.max(1, step - 1))).includes(signature(draft)) || signature({ ...draft, ask: undefined }) === shown); i += 1) draft = makers[mode](tools);
    from.set(mode, [...last, signature(draft)].slice(-10));
    return draft;
  }

  /** Question `index` of a round: harder as it goes on, and `pace` moves it one step sooner or later. */
  function questionFor(params: Params, index: number, pace: Pace = 0, paper = false): Question {
    const { mode = first, modes = [], practice, seed, challenge, questionsPerRound = 5 } = setupOf(params);
    const mix = seed ? createMixer(seededRandom(`${seed}-${mode}-${index}`)) : mixer, from = seed ? new Map<string, string[]>() : seen;
    if (practice && modes.length) {
      if (challenge && index === questionsPerRound) return finish(challenge, fresh(challenge, 2, 1, mix, from), mix, tag);
      const kind = modes[(index + modes.length - 1) % modes.length];
      return finish(kind, fresh(kind, index % 2 ? 4 : 2, index > modes.length ? 2 : 1, mix, from), mix, tag);
    }
    // A worksheet counts from 0.
    const step = ((index + 4) % 5) + 1, eased = seed ? 0 : pace, size = Math.min(2, Math.max(0, SIZES[step - 1] + eased)) as 0 | 1 | 2;
    const draft = fresh(mode, step, size, mix, from), slip = !paper && step === SLIP && eased >= 0 && Boolean(slipOf(draft));
    return finish(mode, slip ? { ...draft, ask: { key: "ask.slip" } } : draft, mix, tag, slip ? { slip } : {});
  }
  return { demoOf, fresh, questionFor };
}
export type Asker = ReturnType<typeof createAsker>;
