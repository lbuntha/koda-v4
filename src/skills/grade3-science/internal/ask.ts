import { createAsker } from "../../kit/board";
import { MAKERS } from "./units";

export const FIRST = "s01-01";
export const ask = createAsker({ makers: MAKERS, first: FIRST, tag: "g3s" });
