/**
 * The app's own text, filed by who reads it and on which screen: "Coin shop and
 * room", not `roomGoal`. A catalog section nobody has filed yet lands in
 * "Other", so new text is never out of reach.
 */
export type Reader = "children" | "parents" | "team";

export interface Area {
  id: string;
  reader: Reader;
  sections: readonly string[];
}

export const AREAS: readonly Area[] = [
  { id: "world", reader: "children", sections: ["world", "companion", "meeting", "guide"] },
  { id: "shop", reader: "children", sections: ["shop", "coins", "roomGoal", "rewards", "avatar"] },
  {
    id: "lessons",
    reader: "children",
    sections: ["round", "praise", "lessonHelp", "coach", "lessonCard", "stats", "rest", "time", "skillCard", "topics", "voice", "placement", "starter"],
  },
  { id: "home", reader: "children", sections: ["home", "today", "todayPlan", "goalBanner", "welcomeBack", "missions", "routine", "goal", "streak", "offer"] },
  { id: "discovery", reader: "children", sections: ["discovery", "catalog", "learn", "learnHub", "path", "subjectCard", "khmerPath", "talent"] },
  { id: "reading", reader: "children", sections: ["library", "reader"] },
  { id: "writing", reader: "children", sections: ["trace"] },
  { id: "board", reader: "children", sections: ["board", "paint"] },
  { id: "puzzles", reader: "children", sections: ["wordGuess", "rebus", "puzzles"] },
  { id: "friends", reader: "children", sections: ["friends", "together", "race", "leaderboard", "studyCall"] },
  { id: "profile", reader: "children", sections: ["profile", "profiles", "journal", "aboutYou", "yourLearning", "music"] },
  { id: "reports", reader: "parents", sections: ["report", "reviewReport", "childLearning", "overview"] },
  { id: "family", reader: "parents", sections: ["children", "childSettings", "pin", "parentRewards", "rewardMoments"] },
  { id: "notify", reader: "parents", sections: ["notify", "whatsNew"] },
  { id: "account", reader: "parents", sections: ["account", "settings", "setup", "password", "signIn", "landing", "install", "offline", "legal", "noAccess"] },
  { id: "menus", reader: "parents", sections: ["nav", "navBadge", "menu", "sidebar", "pager", "common", "app", "ages", "brand"] },
  { id: "admin", reader: "team", sections: ["admin", "notifyAdmin"] },
  { id: "studios", reader: "team", sections: ["studio", "teachingLibrary", "puzzleStudio"] },
  { id: "traceStudio", reader: "team", sections: ["traceStudio"] },
  { id: "voiceArt", reader: "team", sections: ["voiceStudio", "artFlow", "imageStudio", "shopStudio"] },
  { id: "other", reader: "team", sections: [] },
];

const bySection = new Map(AREAS.flatMap((area) => area.sections.map((section) => [section, area.id])));
export const areaOf = (key: string): string => bySection.get(key.slice(0, key.indexOf("."))) ?? "other";
