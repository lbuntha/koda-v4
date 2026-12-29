import React from "react";
import { Picture } from "../../kit/early/Picture";
import type { TapMode } from "../internal/modes";
import type { Art } from "../internal/draft";
import { ApplesTaken, BeforeAfter, CountOn, DuckPond, DucksGone, EmptyPlate, HopBack, HowManyWent, StoryPicture, TurnAround, TwoFruits } from "./addTake";
import { DuckRow, Podium, Queue, RabbitsAndCarrots, TwoRows } from "./comparing";
import { BigNumber, BirdGarden, DotCard, OrangeShelf, PencilTens, QuickDots } from "./counting";
import { CupsThatFill, FruitGraph, HourClock, PencilAndBlocks, Seesaw, ToyForSale } from "./everyday";
import { AppleCrate, GroupBox, HiddenMangoes, MangoCrate, OneLess, OneMore, StarCrates, TenAndMore, TwoColours, TwoParts } from "./frames";
import { Numeral } from "./parts";
import { CutArt, PatternRow, PiecesArt, WholeShape } from "./shapes";
import { NumberLine, NumberTrail } from "./trails";
import type { Scene } from "./types";

/** Which picture asks each kind of question. The ones with no scene show only their choices, or one plain picture. */
const SCENES: Partial<Record<TapMode, Scene>> = {
  quick: DotCard, scatter: BirdGarden, zero: OrangeShelf, pack: BigNumber, "match-teen": BigNumber, bundle: PencilTens,
  pairs: RabbitsAndCarrots, spread: TwoRows, fewer: TwoRows, same: DuckRow, compare: Podium, queue: Queue,
  five: AppleCrate, ten: MangoCrate, twenty: StarCrates, hidden: HiddenMangoes, "one-more": OneMore, "one-less": OneLess,
  split: TwoColours, parts: TwoColours, partners: TwoParts, "small-teen": TenAndMore, "big-teen": TenAndMore,
  line: NumberLine, order: NumberTrail, forward: NumberTrail, back: NumberTrail, neighbors: NumberTrail,
  thirty: NumberTrail, tens: NumberTrail, decade: NumberTrail,
  join: DuckPond, "match-sum": TwoFruits, "count-on": CountOn, "add-zero": EmptyPlate, "turn-around": TurnAround,
  "join-story": StoryPicture, "take-story": StoryPicture, take: ApplesTaken, "match-take": DucksGone, "back-take": HopBack,
  went: HowManyWent, "join-or-take": BeforeAfter, compose: WholeShape, pattern: PatternRow, "read-graph": FruitGraph,
  measure: PencilAndBlocks, heavier: Seesaw, holds: CupsThatFill, clock: HourClock, pay: ToyForSale,
};

export const isWide = (art: Art) => art.kind === "scene";

/** The picture as it stands: on paper, and behind anything that moves on screen. */
export const SceneView: React.FC<{ art: Art; answer?: Art }> = ({ art, answer }) => {
  const Board = art.kind === "scene" ? SCENES[art.mode] : undefined;
  return Board && art.kind === "scene" ? <Board art={art} answer={answer} /> : null;
};

/** On screen the dots hide after a look; on paper they stay. */
export const LiveScene: typeof SceneView = ({ art, answer }) => (
  art.kind === "scene" && art.mode === "quick" ? <QuickDots art={art} answer={answer} /> : <SceneView art={art} answer={answer} />
);

export const Tile: React.FC<{ art: Art; size: number | string }> = ({ art, size }) => {
  if (art.kind === "scene") return <SceneView art={art} />;
  if (art.kind === "picture") return <Picture name={art.name} className="object-contain" style={{ width: size, height: size, rotate: `${art.turn ?? 0}deg` }} />;
  if (art.kind === "pieces") return <PiecesArt art={art} size={size} />;
  if (art.kind === "cut") return <CutArt art={art} size={size} />;
  if (art.kind === "group") return <GroupBox art={art} />;
  if (/^\d+$/.test(art.value)) return <Numeral value={art.value} size={size} />;
  if (art.value.length === 1) return <span className="text-6xl font-bold text-violet-700">{art.value}</span>;
  return <span className="whitespace-nowrap text-[clamp(1rem,5vw,1.6rem)] font-bold tabular-nums text-ink">{art.value}</span>;
};
