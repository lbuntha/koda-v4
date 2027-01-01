import cake from "../../skills/kit/early/pictures/prek-cake.webp";
import cup from "../../skills/kit/early/pictures/prek-cup.webp";
import key from "../../skills/kit/early/pictures/prek-key.webp";
import letter from "../../skills/kit/early/pictures/prek-letter-big-a.webp";
import note from "../../skills/kit/early/pictures/prek-note-1000.webp";
import five from "../../skills/kit/early/pictures/prek-number-5.webp";
import pencil from "../../skills/kit/early/pictures/prek-pencil-big.webp";
import pizza from "../../skills/kit/early/pictures/prek-pizza.webp";
import school from "../../skills/kit/early/pictures/prek-school.webp";
import seedling from "../../skills/kit/early/pictures/prek-seedling.webp";
import stack from "../../skills/kit/early/pictures/prek-stack-4.webp";
import { request } from "../../lib/sync";

/**
 * What each grade learns, for the front door.
 *
 * A visitor has no catalog, so the numbers are written here; the test beside
 * this file holds them to the real lessons. What each one covers is in the
 * catalogs: `landing.learn.topics.<grade>.<skill>`.
 */

export const TONES = {
  violet: "bg-violet-100 dark:bg-violet-900/70",
  pink: "bg-pink-100 dark:bg-pink-900/60",
  emerald: "bg-emerald-100 dark:bg-emerald-900/70",
  sky: "bg-sky-100 dark:bg-sky-900/70",
  rose: "bg-rose-100 dark:bg-rose-900/60",
} as const;

/** Name (`landing.learn.name.<name>`), picture and colour of each subject. */
const LOOKS = {
  math: { picture: five, tone: "violet" },
  english: { picture: letter, tone: "pink" },
  science: { picture: seedling, tone: "emerald" },
  social: { picture: school, tone: "sky" },
  art: { picture: pencil, tone: "rose" },
  multiplication: { picture: stack, tone: "violet" },
  division: { picture: pizza, tone: "sky" },
  fractions: { picture: cake, tone: "rose" },
  measurement: { picture: cup, tone: "sky" },
  money: { picture: note, tone: "emerald" },
  solving: { picture: key, tone: "pink" },
} as const;

export type LandingSubject = keyof typeof LOOKS;
export const lookOf = (name: LandingSubject) => LOOKS[name];

export interface GradeSubject { name: LandingSubject; skill: string; lessons: number }

const of = (name: LandingSubject, skill: string, lessons: number): GradeSubject => ({ name, skill, lessons });

/** By grade: -1 Pre-K, 0 Kindergarten, then 1 to 6. */
export const CURRICULUM: Record<string, GradeSubject[]> = {
  "-1": [of("math", "prek-math", 79), of("english", "prek-words", 52), of("art", "prek-art", 29)],
  "0": [
    of("math", "kindergarten-math", 73), of("english", "kindergarten-english", 72),
    of("science", "kindergarten-science", 55), of("social", "kindergarten-community", 55),
  ],
  "1": [
    of("math", "grade1-math", 146), of("english", "grade1-english", 134), of("science", "grade1-science", 84),
    of("social", "grade1-community", 77), of("measurement", "measurement", 11), of("money", "market-day", 10),
  ],
  "2": [
    of("math", "grade2-math", 161), of("english", "grade2-english", 126), of("science", "grade2-science", 112),
    of("social", "grade2-community", 112), of("measurement", "measurement", 15), of("money", "market-day", 11),
  ],
  "3": [
    of("math", "grade3-math", 132), of("english", "grade3-english", 96), of("science", "grade3-science", 72),
    of("social", "grade3-community", 72),
    of("money", "market-day", 13),
  ],
  "4": [
    of("fractions", "fractions", 17), of("division", "division", 15),
    of("multiplication", "multiplication", 13), of("solving", "reverse-math", 9),
  ],
  "5": [of("fractions", "fractions", 22), of("division", "division", 21), of("solving", "reverse-math", 8)],
  "6": [of("fractions", "fractions", 20), of("solving", "reverse-math", 9), of("division", "division", 7)],
};

/** The skills open to children today, or null when the server cannot say. */
export const publishedSkills = (): Promise<string[] | null> =>
  request<string[]>("/published-skills", { timeoutMs: 8_000 })
    .then((ids) => (Array.isArray(ids) && ids.length ? ids : null))
    .catch(() => null);
