import { createBoard, createSheet, type BoardSkill } from "../../kit/board";
import { ask, FIRST } from "../internal/ask";
import { tx } from "../internal/i18n";
import { lessonOf } from "../internal/units";

const spec: BoardSkill = { t: tx, title: "World Explorers", first: FIRST, lessonOf, ask, together: true };
/** Maps to draw on, records to read and things to sort. */
export const Board = createBoard(spec);
export const boardSheet = createSheet(spec);
