import { createAsker } from "../../kit/board";
import { MAKERS } from "./units";

export const FIRST = "m01-02";
/** Every Grade 2 question outside two-digit addition. */
export const ask = createAsker({ makers: MAKERS, first: FIRST, tag: "g2" });
