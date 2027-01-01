import { createBoard, createSheet, type BoardSkill } from "../../kit/board";
import { ask, FIRST } from "../internal/ask";
import { tx } from "../internal/i18n";
import { lessonOf } from "../internal/units";

const spec: BoardSkill = { t: tx, title: "Math Builders", first: FIRST, lessonOf, ask };
/** Every Grade 2 question outside two-digit addition. */
export const Board = createBoard(spec);
export const boardSheet = createSheet(spec);
