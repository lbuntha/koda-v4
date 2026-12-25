import type { KodaSDK } from "../../../types";
import { playChrome } from "../../../kit";

/** A counter dealt, a digit placed: small, and the same everywhere. */
export const tap = (koda: KodaSDK): void => {
  playChrome(koda, "pop");
  koda.haptics.tap();
};

/** A move that is not allowed is felt and heard, never explained in a box. */
export const refuse = (koda: KodaSDK): void => {
  playChrome(koda, "error");
  koda.haptics.pulse("error");
};

/** Whether an answer was right, heard and felt together. */
export const verdict = (koda: KodaSDK, correct: boolean): void => {
  playChrome(koda, correct ? "success" : "error");
  if (correct) koda.haptics.success();
  else koda.haptics.pulse("error");
};
