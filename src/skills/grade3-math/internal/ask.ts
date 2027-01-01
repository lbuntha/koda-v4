import { createAsker } from "../../kit/board";
import { BOARD_MAKERS } from "./units";

export const FIRST = "m01-01";
export const ask = createAsker({ makers: BOARD_MAKERS, first: FIRST, tag: "g3" });
