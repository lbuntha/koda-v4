import React from "react";
import type { Reply } from "../internal/question";
import { Build, FixIt, KeepGoing, MakeGraph, Pay, SetClock, TypeIt } from "./making";
import { Choose, FindAll, Order, Sort } from "./picking";
import type { ReplyProps } from "./types";

const REPLIES: { [R in Reply["type"]]: React.FC<ReplyProps<R>> } = {
  choose: Choose, type: TypeIt, build: Build, order: Order, sort: Sort, all: FindAll, pay: Pay, clock: SetClock, graph: MakeGraph, pattern: KeepGoing, fix: FixIt,
};

/** The board for the way a question is answered. */
export const ReplyBoard: React.FC<ReplyProps> = (props) => {
  const Board = REPLIES[props.reply.type] as React.FC<ReplyProps>;
  return <Board {...props} />;
};
