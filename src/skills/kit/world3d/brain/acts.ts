import type { Need, Suggestion } from "./suggest";

/**
 * Koda acts out a suggestion before saying it: walks to the desk at study
 * time, yawns at bedtime, cheers when a goal is close. Data, not motion:
 * any place (Home, Library, Shop, City) turns its offers into its own places
 * with `placeOf` and plays the steps with its actor.
 */
export type ActStep =
  | { kind: "walk"; to: string }
  | { kind: "point" }
  | { kind: "think" }
  | { kind: "cheer" }
  | { kind: "jump" }
  | { kind: "nod" }
  | { kind: "wave" }
  | { kind: "stretch" }
  | { kind: "yawn" };

/** What Koda does for each need: `go` marks the walk to the offer's place. */
const SCRIPTS: Record<Need, readonly (ActStep["kind"] | "go")[]> = {
  encouragement: ["cheer"],
  timesUp: ["wave", "go"],
  finishSoon: ["go", "point"],
  fixMistakes: ["think", "go", "point"],
  goalNear: ["cheer", "jump"],
  /* The owner's call: a rest is said, not acted. */
  rest: [],
  studyTime: ["go", "point"],
  bedtime: ["yawn", "go"],
  interest: ["go", "point"],
  fun: ["go", "point"],
};

/** The steps for a suggestion here. `placeOf` names the place for an offer, or null for none. */
export function actFor(s: Suggestion, placeOf: (offer: string) => string | null): ActStep[] {
  if (s.need === "encouragement") {
    switch (s.values.kind) {
      case "welcome": case "resume": case "building": case "yesterday": case "first": return [{ kind: "wave" }];
      case "supported": return [{ kind: "nod" }];
      case "returned": return [{ kind: "nod" }, { kind: "cheer" }];
      case "perfect": case "mastered": return [{ kind: "cheer" }];
      case "busy": return [{ kind: "cheer" }, { kind: "wave" }];
      case "gentle": return [{ kind: "nod" }];
      case "learned": return [{ kind: "nod" }, { kind: "wave" }];
      case "finished": return [{ kind: "cheer" }, { kind: "wave" }];
    }
  }
  const to = placeOf(s.offer);
  return SCRIPTS[s.need].flatMap((kind): ActStep[] => {
    if (kind !== "go") return [{ kind } as ActStep];
    return to ? [{ kind: "walk", to }] : [];
  });
}
