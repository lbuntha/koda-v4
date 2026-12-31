import React from "react";
import { NumberBox, SumLine } from "./parts";
import type { BoardProps } from "./types";

/** A sum to do in the head: nothing to move, only an answer to write. */
export const SumBoard: React.FC<BoardProps> = (props) => (
  <div className="mx-auto w-full max-w-md rounded-3xl border-4 border-sky-200 bg-sky-50 px-3 py-8 dark:border-sky-800 dark:bg-sky-950/40">
    <SumLine question={props.question}><NumberBox {...props} box="total" /></SumLine>
  </div>
);
