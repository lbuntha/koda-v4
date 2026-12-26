import { ApiError } from "../../lib/sync";
import { raceErrorKey } from "../race/raceErrors";

const OWN = ["ask_over", "friend_off", "friend_left", "not_friends", "my_age_off", "age_unknown", "child_only"];

/** What went wrong asking or answering a friend, as a key in the language files. */
export const playErrorKey = (e: unknown): string =>
  e instanceof ApiError && OWN.includes(e.code) ? `together.err.${e.code}` : raceErrorKey(e);
