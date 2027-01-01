import { createBoard, createSheet, type BoardSkill } from "../../kit/board";
import { ask, FIRST } from "../internal/ask";
import { tx } from "../internal/i18n";
import { lessonOf } from "../internal/units";

const spec: BoardSkill = { t: tx, title: "Science Explorers", first: FIRST, lessonOf, ask, together: true };
/** Tests to run, records to read and things to sort. */
export const Board = createBoard(spec);
export const boardSheet = createSheet(spec);
