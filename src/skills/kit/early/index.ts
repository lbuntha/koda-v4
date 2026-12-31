/** Shared parts for children of 3 to 5: Koda shows first, big pictures, tap or drag, gentle help. */
export { createMixer, growing, type Mixer } from "./mixer";
export { EarlyStage, HAND_MS, type HandMove } from "./EarlyStage";
export { Landed, createFlights } from "./flight";
export { DragPiece, placeAt, type DragPieceProps } from "./DragPiece";
export { useEarlyRound, type EarlyRound, type EarlyRoundOptions, type DemoStep } from "./useEarlyRound";
export { EarlyRoundView, type EarlyRoundViewProps } from "./EarlyRoundView";
export { GuidedView, useGuided, type Guided, type GuidedOptions, type GuidedViewProps } from "./guided";
export { CheckButton, Keypad, Press, QUIET, type PressProps } from "./buttons";
export type { RoundQuestion } from "../round/useSkillRound";
export { BEATS, openAt, PATTERN_SETS, playBeat, type PatternPlace } from "./pattern";
export * from "./questions";
export { TapRound, type EarlyBoardProps, type TapRoundProps } from "./TapRound";
export { SortRound, type SortRoundProps } from "./SortRound";
