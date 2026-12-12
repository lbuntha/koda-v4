import type { GateKind, JourneyStop } from "../../kit/world3d/journey/JourneyIntro";
import type { Landmark } from "../../kit/world3d/places/landmarks";
import { ta } from "./i18n";

/** The counting journey: one stop per Counting lesson, in order. Plain data. */
const STOPS: readonly { lessonId: string; color: string; landmark: Landmark; gate?: GateKind }[] = [
  { lessonId: "count-in-a-row", color: "#4fb0de", gate: "stones", landmark: "pond" },
  { lessonId: "count-scattered-objects", color: "#5aa646", gate: "lanterns", landmark: "orchard" },
  { lessonId: "comparing-two-groups", color: "#ef7aa8", gate: "bridges", landmark: "seesaw" },
  { lessonId: "quick-dice-patterns", color: "#8b5cf6", landmark: "dice" },
  { lessonId: "quick-dot-groups", color: "#6d4fd8", landmark: "fireworks" },
  { lessonId: "two-color-groups", color: "#38a3c9", landmark: "fish" },
  { lessonId: "ten-frame-5-and-more", color: "#e0736b", landmark: "hen" },
  { lessonId: "making-10", color: "#7c5cf0", landmark: "bus" },
  { lessonId: "teen-numbers", color: "#3f8a9a", landmark: "train" },
  { lessonId: "skip-counting-by-2s-and-5s", color: "#4fae6a", landmark: "frog" },
  { lessonId: "count-by-10s-up-to-100", color: "#c45ad6", landmark: "rocket" },
  { lessonId: "find-the-missing-number", color: "#b07a4f", landmark: "bridge" },
  { lessonId: "make-a-ten", color: "#e48a3c", landmark: "factory" },
  { lessonId: "make-a-hundred", color: "#9a7b5c", landmark: "warehouse" },
  { lessonId: "build-numbers-with-hundreds-tens-ones", color: "#5b7bd6", landmark: "blocks" },
];

/** The stops with their names and lines in the child's language. */
export const countingJourney = (): JourneyStop[] =>
  STOPS.map((stop, i) => ({ ...stop, label: ta(`stops.${i + 1}`), about: ta(`stopsAbout.${i + 1}`) }));
