/**
 * Koda Trace — the shapes a child writes or draws.
 *
 * Everything is in a normalised square, 0–1000 on each axis, y pointing down,
 * so an item draws the same on a phone and a laptop and the scorer never sees
 * pixels. A stroke is one pen-down motion: a chain of cubic Béziers through
 * nodes. Nothing stores freehand pixels, which is what keeps strokes editable
 * and exactly measurable. See docs/TRACE_STUDIO_BUILD_PLAN.md §1.
 */

export interface Point {
  x: number;
  y: number;
}

/** A Bézier handle, relative to its node. */
export interface Handle {
  dx: number;
  dy: number;
}

/** How the path passes through a node — the Studio's "blend". */
export type NodeType = "corner" | "smooth" | "symmetric";

export interface TraceNode {
  x: number;
  y: number;
  type: NodeType;
  /** Handle toward the previous node; absent = the segment arrives straight. */
  in?: Handle;
  /** Handle toward the next node; absent = the segment leaves straight. */
  out?: Handle;
}

/** A hint for defaults and for wording feedback ("close the loop"). */
export type StrokeShape = "line" | "curve" | "hook" | "loop" | "dot" | "free";

/** Where a mark sits around its carrier letter. */
export type Zone = "above" | "below" | "left" | "right" | "around";

/** A point the ink must pass through, in order. `t` is 0–1 along the stroke's length. */
export interface Checkpoint {
  t: number;
  pinned: boolean;
}

export interface Stroke {
  id: string;
  /** 1…n — drives the badge (១ ២ ៣ or 1 2 3). */
  order: number;
  shape: StrokeShape;
  /** At least 2, except a dot, which has 1 and a radius. */
  nodes: TraceNode[];
  /** A loop: the last node joins back to the first. */
  closed: boolean;
  /** Pen up before this stroke, or one motion carrying on from the last. */
  join: "lift" | "continue";
  /** The band's width, in units. */
  width: number;
  /** A dot's radius, in units. */
  radius?: number;
  /** For a mark's stroke: where it belongs around the carrier. Falls back to the item's zone. */
  zone?: Zone;
  checkpoints: Checkpoint[];
  /** Strokes sharing a group id move, resize and copy together in the Studio. Writing order stays per stroke. */
  group?: string;
  /** Where the number badge sits, relative to the stroke's start. Absent = placed automatically. */
  badge?: { dx: number; dy: number };
  /** Content, read aloud: "Start at the top, go down." */
  instruction?: string;
  /** This stroke's own look; a field left out follows the item's (false turns the item's off here). */
  look?: TraceLook;
  /** A closed shape filled with the paper, hiding what lies behind it once it is drawn (a wheel over the car's body). */
  fill?: "paper";
  /** Front-to-back place in the picture, apart from writing order: higher sits in front. Absent = its writing place. */
  layer?: number;  /** Part by part: this stroke begins a new part of the picture ("Add the roof"). The first stroke always begins part 1. */
  part?: { title?: string };
}

export type TraceKind = "line" | "drawing" | "letter" | "mark" | "numeral" | "word";

/** Writing earns "can write" (strict order); drawing earns "can draw" (order loose). */
export type TraceMode = "writing" | "drawing";

export const modeOf = (kind: TraceKind): TraceMode => (kind === "line" || kind === "drawing" ? "drawing" : "writing");

/** The letter alone, from a title that also names a word for it ("ក — កង្កែប"). */
export const letterOf = (item: { title: string }): string => item.title.split(" — ")[0];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TraceItem {
  id: string;
  rev: number;
  /** Content: "ច", "7", "Loop", "Cat". */
  title: string;
  kind: TraceKind;
  script?: "khmer" | "latin";
  /** Stroke numbers as ១ ២ ៣ or 1 2 3. Absent = follow the script. */
  numerals?: "khmer" | "latin";
  grid: "none" | "3x3" | "4x3-moeys" | "baseline-4-lines" | "dots";
  strokes: Stroke[];
  sensitivity: Sensitivity;
  /** Written leaning: how far the top leans right, as a share of the height (see writing/slant.ts). Absent = upright. */
  slant?: number;
  /** A mark (foot, vowel, sign) is written around a faded base letter that is not scored. */
  carrier?: { text: string; box: Box };
  zone?: Zone;
  /** What the admin traced over in the Studio: a typed glyph and/or a picture (e.g. a book page crop). */
  guide?: TraceGuide;
  /** A recording of the item said aloud (its name or sound): a library clip id, played by the learner's speaker button. */
  voice?: string;
  /** What the recording says when it is more than the title ("ក — ក្អែក"). Absent = the title. */
  voiceText?: string;
  /** What the child does with it: trace the strokes (the default), or colour the line art in steps. */
  activity?: Activity;
  /** Colour: the steps, each naming the areas of the line art it colours. */
  paint?: PaintPlan;
  /** How the slate looks while tracing. Absent = wide bands, numbers and arrows on every stroke. */
  look?: TraceLook;
  /** Traced, then coloured: once the child can draw it, they colour it in (the `paint` steps) to finish it. Absent = tracing only. */
  colorAfter?: boolean;
  /** "guided": see `guided`. "parts": the picture is built part by part — each part appears in its turn, the parts before it already drawn. Absent = the whole picture at once. */
  flow?: "parts" | "guided";
  /** "guided": a drawing lesson (see art/): watch, trace, practise, then colour. Its words in each language, one `say` per stroke. */
  guided?: { title: Record<string, string>; say: Record<string, string>[]; ages: readonly [number, number] };
}

/** A cleaner slate for busy drawings. Only what is drawn changes; scoring stays the same. */
export interface TraceLook {
  /** A slim guide line like the picture's own outline, instead of the wide band. */
  thin?: boolean;
  /** No stroke numbers on the slate. */
  hideNumbers?: boolean;
  /** No direction arrows on the slate. */
  hideArrows?: boolean;
  /** The shape as a dashed line, like a trace-the-dashes worksheet. */
  dashed?: boolean;
  /** The shape as a line of round dots, like a dot-to-dot worksheet. Wins over dashed when both are on. */
  dotted?: boolean;
}

/** How one stroke looks on the slate: its own setting where it has one, else the item's. */
export const lookOf = (item: Pick<TraceItem, "look">, stroke: Pick<Stroke, "look">): Required<TraceLook> => ({
  thin: stroke.look?.thin ?? item.look?.thin ?? false,
  hideNumbers: stroke.look?.hideNumbers ?? item.look?.hideNumbers ?? false,
  hideArrows: stroke.look?.hideArrows ?? item.look?.hideArrows ?? false,
  dashed: stroke.look?.dashed ?? item.look?.dashed ?? false,
  dotted: stroke.look?.dotted ?? item.look?.dotted ?? false,
});

export type Activity = "trace" | "color";

export const activityOf = (item: Pick<TraceItem, "activity">): Activity => item.activity ?? "trace";

/** A traced item the publisher also wants coloured, with colour steps to follow. */
export const colorsAfter = (item: Pick<TraceItem, "activity" | "colorAfter" | "paint">): boolean =>
  activityOf(item) === "trace" && Boolean(item.colorAfter) && (item.paint?.steps.length ?? 0) > 0;

/** Something to show: strokes, or (colouring) a picture's line art. */
export const hasArt = (item: Pick<TraceItem, "strokes" | "activity" | "paint">): boolean =>
  item.strokes.length > 0 || (activityOf(item) === "color" && Boolean(item.paint?.picture));

/** One colouring step: these areas, in this colour. */
export interface PaintStep {
  id: string;
  /** A crayon from the paint palette (see paint/palette.ts). */
  color: string;
  /** One point inside each area this step colours, 0–1000. The area is what a flood fill from it reaches inside the line art. */
  seeds: Point[];
  /** Content, read to the child: "Colour the roof red." Absent = a generic line naming the colour. */
  instruction?: string;
}

/** How a picture's lines behave as a child colours (see PaintPlan.lines), reading older drafts too. */
export const linesOf = (paint: PaintPlan | undefined): "ink" | "colour" | "fade" => paint?.lines ?? (paint?.hideLinesWhenDone ? "fade" : "ink");

export interface PaintPlan {
  steps: PaintStep[];
  /** False: children colour with the brush only — no Fill tool. Absent = Fill is offered. */
  allowFill?: boolean;
  /** "soft": every part a child colours is shaded, lighter at its top and deeper at its bottom. Absent = flat colours. */
  shading?: "soft";
  /** A soft wash the white paper fades into when the child finishes ("sky", "field", "paper"). Absent = white. */
  background?: "sky" | "field" | "paper";
  /** The brush a child starts with: "xs" a sharp tip for small details … "l" a big one. Absent = "m". */
  brush?: "xs" | "s" | "m" | "l";
  /**
   * The lines as the child colours: "colour" — each line takes a deeper shade of the colour beside it,
   * and the brush can paint a line its own colour; "fade" — a line between two coloured parts fades
   * away. Absent = dark ink lines.
   */
  lines?: "colour" | "fade";
  /** Older drafts: the first form of "fade". Read through `linesOf`. */
  hideLinesWhenDone?: boolean;
  /** The colouring page itself, when the item was made from a picture (see paint/picture.ts). */
  picture?: PaintPicture;
}

export interface EraseMark {
  r: number;
  points: Point[];
}

/** A picture turned into line art: what the child sees, and where its parts are. */
export interface PaintPicture {
  /** The lines in ink on transparent, a PNG data URL covering the whole 1000×1000 square. */
  lines: string;
  /** Older pictures: the lines on the paint grid, already thickened to close small gaps (packed bits). Newer ones work this out from `raw`. */
  walls?: string;
  /** The lines as drawn, on the paint grid (run-length, or packed bits in older pictures). Decides what can be painted; thickened by `gap`, it keeps parts apart. */
  raw?: string;
  /** How dark a pixel had to be to count as a line (0–255). */
  strength: number;
  /** How many cells the lines grew by to close small breaks. Absent = none (older pictures). */
  gap?: number;
  /** The magic pen redrew the lines as smooth strokes: the child sees the strokes, not the picture's own lines. */
  smooth?: boolean;
  /** Noise rubbed out of the picture (a watermark, stray dots): brush paths in 0–1000 units, radius in units. */
  erase?: EraseMark[];
}

export interface TraceGuide {
  glyph?: { text: string; size: number; x: number; y: number; hidden?: boolean };
  image?: { src: string; x: number; y: number; w: number; h: number; opacity: number; hidden?: boolean };
}

export type Sensitivity = "relaxed" | "balanced" | "strict";

export type StepId = "watch" | "big" | "guided" | "faded" | "copy" | "memory";

/** Same bands as Library: A ≈ 4–6, B ≈ 7–9, C ≈ 10+. */
export type AgeBand = "A" | "B" | "C";

/** Steps with the model on the canvas: the expected stroke is known. */
export const isGuidedStep = (step: StepId) => step === "watch" || step === "big" || step === "guided" || step === "faded";
