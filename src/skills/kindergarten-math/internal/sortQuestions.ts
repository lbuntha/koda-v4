import { createMixer, sortFrom, type Mixer, type SortDraft, type SortQuestion as KitSortQuestion } from "../../kit/early";
import { pictureOf, type Art } from "./draft";
import type { SortMode } from "./modes";
import { say, words } from "./say";
import { setupOf, type Params } from "./setup";
import { FRUIT, STORIES } from "./tapEveryday";
import { moves } from "./tapShapes";

/** How a box looks: a slope or a flat floor, a graph column, or a numbered place. */
export type Look = { kind: "slope" } | { kind: "floor" } | { kind: "column"; thing: string } | { kind: "place"; n: number };
export type SortQuestion = KitSortQuestion<Art, Look>;
type Draft = SortDraft<Art, Look>;
const SIZE = 104;

const DRAFTS: Record<SortMode, (mix: Mixer) => Draft> = {
  rolls: (mix) => ({
    line: say(words.rolls),
    bins: [{ id: "rolls", label: say(words.rollsYes), look: { kind: "slope" } }, { id: "stays", label: say(words.rollsNo), look: { kind: "floor" } }],
    piece: (bin) => ({ bin, size: SIZE, art: pictureOf(mix.pick(bin, bin === "rolls" ? moves.ROLL : moves.STAY)), label: say(bin === "rolls" ? words.rollsYes : words.rollsNo) }),
  }),
  graph: () => ({
    line: say(words.graph),
    bins: FRUIT.map((thing) => ({ id: thing, label: say(words.fruit[thing]), look: { kind: "column", thing } })),
    piece: (bin) => ({ bin, size: SIZE, landed: 22, art: pictureOf(bin), label: say(words.fruit[bin as (typeof FRUIT)[number]]) }),
  }),
  order: (mix) => {
    const story = mix.pick("story", STORIES, 2);
    return {
      line: say(words.order), once: true,
      bins: (["1", "2", "3"] as const).map((id) => ({ id, label: say(words.places[id]), look: { kind: "place", n: Number(id) } })),
      piece: (bin) => ({ bin, size: 120, landed: 72, art: pictureOf(story[Number(bin) - 1]), label: say(words.places[bin as "1"]) }),
    };
  },
};

const mixer = createMixer();

export function sortQuestion(params: Params, index: number, pace = 0, mix: Mixer = mixer): SortQuestion {
  const mode = (setupOf(params).mode as SortMode | undefined) ?? "rolls";
  return sortFrom(mode, DRAFTS[mode](mix), Math.min(6, 3 + Math.max(1, index + pace)), mix);
}
