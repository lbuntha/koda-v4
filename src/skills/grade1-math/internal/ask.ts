import { createMixer, type Mixer } from "../../kit/early";
import { DEMOS } from "./demos";
import { boardOf, finish, setupOf, signature, toolsFor, type Params, type Question } from "./question";
import { ENDS_WITH, FIXES, MAKERS } from "./units";

const mixer = createMixer();
const seen = new Map<string, string[]>();

/** A question not met lately, and never Koda's own example. */
export function fresh(mode: string, step: 1 | 2 | 3, mix: Mixer = mixer): Question {
  const last = seen.get(mode) ?? [], shown = boardOf(DEMOS[mode]), tools = toolsFor(step, mix);
  const make = MAKERS[mode] ?? FIXES[mode];
  let draft = make(tools);
  // A small lesson may have nothing left that is new: then only the last one is kept out.
  for (let i = 0; i < 60 && ((i < 30 ? last : last.slice(-1)).includes(signature(draft)) || boardOf(draft) === shown); i += 1) draft = make(tools);
  seen.set(mode, [...last, signature(draft)].slice(-4));
  return finish(mode, draft, mix);
}

/** Question `index` of a round: harder as it goes on, and `pace` moves it one step sooner or later. */
export function questionFor(params: Params, index: number, pace = 0, mix: Mixer = mixer): Question {
  const { mode = "recount", modes } = setupOf(params);
  // A practice asks the kinds it has not asked for longest.
  const kind = modes ? mix.pick(`practice-${modes[0]}`, modes, modes.length - 1) : mode;
  const step = Math.min(3, Math.max(1, (modes ? 2 : index) + pace)) as 1 | 2 | 3;
  // A teaching lesson ends with Koda's mistake: a middling one, or a little easier or harder by how it has gone.
  if (!modes && index === 3 && ENDS_WITH[kind]) return fresh(ENDS_WITH[kind], Math.min(3, Math.max(1, 2 + pace)) as 1 | 2 | 3, mix);
  return fresh(kind, step, mix);
}
