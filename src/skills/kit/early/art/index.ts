/**
 * Art boards for any skill: trace a line, build from shapes, paint, make a face,
 * stick, draw. They are drawn, not downloaded, and share the pictures in
 * `../pictures`. Imported on its own path, so a skill without art never loads it.
 */
export * from "./shapes";
export * from "./questions";
export { BOARD, DoneBar, DrawingArt, PaintDrop, Pots, ShapeArt, Shine, useShine, type Words } from "./pieces";
export type { ArtBoardProps } from "./board";
export { TraceBoard } from "./TraceBoard";
export { BuildBoard } from "./BuildBoard";
export { PaintBoard } from "./PaintBoard";
export { MakeBoard } from "./MakeBoard";
export { SceneBoard } from "./SceneBoard";
export { DrawBoard } from "./DrawBoard";
