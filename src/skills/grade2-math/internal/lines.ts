import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import type { AddQuestion, Tip } from "./add";
import { tx } from "./i18n";

const ASKS = ["jumps", "combine", "exchange", "record", "mental", "fives", "check", "combine-fix", "exchange-fix", "record-fix", "combine-beads", "exchange-beads", "shell", "mango", "egg"] as const;
const WAYS = ["jumps", "combine", "exchange", "record", "mental", "fives", "check"] as const;
type Way = (typeof WAYS)[number];
const TIPS: Tip[] = ["waiting", "mixed", "loose", "show", "where", "place", "digit", "tooFew", "carry", "carryPlace", "ones", "tens", "jumps", "mental", "left", "agree"];

/** Jumps of five are the first half of the mental lesson, with words of their own. */
const wayOf = ({ mode, hop }: AddQuestion): Way => (hop === 5 ? "fives" : mode);

function askKey(q: AddQuestion): (typeof ASKS)[number] {
  if (q.fix) return `${q.mode}-fix` as "record-fix";
  if (q.look === "beads") return `${q.mode}-beads` as "combine-beads";
  return q.story ?? wayOf(q);
}
/** The question in one or two short sentences; for Koda's own example, what it shows. */
export const askFor = (q: AddQuestion): string => (q.demo ? tx(`teach.${wayOf(q)}`) : tx(`ask.${askKey(q)}`));
/** How to do it, without the answer: the first thing Help says. */
export const howTo = (q: AddQuestion): string => tx(`how.${wayOf(q)}`);
export const tipFor = (tip: Tip): string => tx(`tip.${tip}`);
export const praiseFor = (q: AddQuestion): string => tx(q.fix ? "praise.fix" : `praise.${wayOf(q)}`);

/** Every sentence Koda says here, for the owner to record in either language. No sentence has a number that changes. */
export function voiceLines(lang: string): VoiceLine[] {
  const line = (key: string): VoiceLine => ({ text: translate(`skills.grade2-math.${key}`, undefined, lang), base: translate(`skills.grade2-math.${key}`, undefined, "en") });
  const lines = [
    ...["watch", "yourTurn", "praise.fix"], ...ASKS.map((key) => `ask.${key}`),
    ...WAYS.flatMap((way) => [`teach.${way}`, `how.${way}`, `praise.${way}`]), ...TIPS.map((tip) => `tip.${tip}`),
  ].map(line);
  return [...new Map(lines.map((l) => [l.text, l])).values()];
}
