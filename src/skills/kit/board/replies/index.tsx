import { Reading } from "./reading";
import React from "react";
import type { Reply } from "../question";
import { BlockMat, Deal, Fill, Frames, MakeArray, Pairs, Pay, Share } from "./building";
import { CutStrip, Dots, Edges, MakeChart, Mark, Paint, SetClock, TurnPiece } from "./drawing";
import { Choose, Order, PartsBuilder, Pick, Sort, Tiles } from "./picking";
import { Column, Guess, Hop, Write } from "./typing";
import { Pins, Route } from "./mapping";
import { Plot, Trial } from "./testing";
import type { ReplyProps } from "./types";

const REPLIES: { [T in Reply["type"]]: React.FC<ReplyProps<T>> } = {
  route: Route, pin: Pins, reading: Reading, trial: Trial, plot: Plot,
  write: Write, guess: Guess, column: Column, tiles: Tiles, choose: Choose, order: Order, sort: Sort, pay: Pay, pick: Pick, parts: PartsBuilder, blocks: BlockMat, deal: Deal, mark: Mark, hop: Hop, clock: SetClock,
  share: Share, array: MakeArray, chart: MakeChart, cut: CutStrip, paint: Paint, dots: Dots, edges: Edges, turn: TurnPiece, pairs: Pairs, frames: Frames, fill: Fill,
};

/** The board for the way a question is answered. */
export const ReplyBoard: React.FC<ReplyProps> = (props) => {
  const Board = REPLIES[props.reply.type] as React.FC<ReplyProps>;
  return <Board {...props} />;
};
