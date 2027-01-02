import {
  BASE_LANGUAGE,
  catalogMessages,
  overrideMessages,
  skillLanguage,
  type CatalogMessage,
} from "../lib/i18n";
import { messageTexts } from "../lib/i18n/edit";
import { COMMON_VOICE } from "../lib/voiceClips";
import { loadSkill, SKILLS } from "../skills/registry";
import { commonVoiceLines } from "../voice/common/lines";
import { lineKey, studioLines } from "../voiceStudio/lines";
import { WordingIndex } from "../voiceStudio/wording";
import { areaOf } from "./areas";

/** What a skill's text is for, most read by a child first: the order gaps are filled in. */
export const TEXT_KINDS = ["name", "steps", "lesson", "spoken", "tip", "goal", "parents"] as const;
export type TextKind = (typeof TEXT_KINDS)[number];

const LESSON_FIELDS: Record<string, TextKind> = {
  title: "name",
  concept: "name",
  steps: "steps",
  audioPrompt: "spoken",
  kidTip: "tip",
  targetObjective: "goal",
  pedagogyTip: "parents",
};

export interface Text {
  key: string;
  english: CatalogMessage;
  /** What the app ships with. */
  bundled?: CatalogMessage;
  /** A correction on top of it. */
  override?: CatalogMessage;
  /** Written for someone to check. Nobody in a family sees it. */
  draft?: CatalogMessage;
  area?: string;
  skill?: string;
  kind?: TextKind;
  /** A skill that teaches English: its text is not translated. */
  stays?: boolean;
}

export const currentOf = (text: Text): CatalogMessage | undefined => text.override ?? text.bundled;
export const isMissing = (text: Text): boolean => !text.stays && currentOf(text) === undefined;

/** Every text of one language, in catalog order. */
export function allTexts(lang: string, drafts: Readonly<Record<string, CatalogMessage>>): Text[] {
  const bundled = catalogMessages(lang);
  const overrides = overrideMessages(lang);
  const stays = new Map<string, boolean>();
  return [...catalogMessages(BASE_LANGUAGE)].map(([key, english]) => {
    const text: Text = { key, english, bundled: bundled.get(key), override: overrides.get(key) };
    const [top, skill, part, , field] = key.split(".");
    if (top !== "skills") return { ...text, area: areaOf(key) };
    if (!stays.has(skill)) stays.set(skill, skillLanguage(skill, lang) !== lang);
    text.skill = skill;
    text.kind = part === "lessons" ? (LESSON_FIELDS[field] ?? "lesson") : "lesson";
    text.stays = stays.get(skill);
    if (isMissing(text)) text.draft = drafts[key];
    return text;
  });
}

/** Everything a search looks through, in lower case. */
export const searchable = (text: Text): string =>
  [...messageTexts(text.english), ...messageTexts(currentOf(text) ?? text.draft), text.key].join("\n").toLowerCase();

let loading: Promise<void> | null = null;
/**
 * A skill's words join the catalog with the skill. Read them all, a few at a
 * time: the app's own text is already there to work on while they come.
 */
export function loadSkillTexts(): Promise<void> {
  loading ??= (async () => {
    const ids = SKILLS.map((s) => s.manifest.id);
    for (let i = 0; i < ids.length; i += 6) {
      await Promise.all(ids.slice(i, i + 6).map((id) => loadSkill(id)));
      await new Promise((next) => setTimeout(next, 0));
    }
  })();
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

const draftFiles = import.meta.glob<Record<string, CatalogMessage>>("../lib/i18n/drafts/*.json", { import: "default" });
/** Translations waiting for a person to check them. Kept out of the app everyone downloads. */
export const loadDrafts = async (lang: string): Promise<Record<string, CatalogMessage>> =>
  (await draftFiles[`../lib/i18n/drafts/${lang}.json`]?.()) ?? {};

/**
 * The texts of one skill that are said aloud, each with a line to open in Voice
 * Studio. `common` is the app's own spoken text.
 */
export function spokenTexts(skillId: string, lang: string): Promise<Map<string, string>> {
  const id = `${lang}:${skillId}`;
  const words = overrideMessages(lang);
  const kept = spokenKept.get(id);
  // Worked out once a skill, and again only when words are corrected.
  if (kept?.words === words) return kept.found;
  const found = findSpoken(skillId, lang);
  spokenKept.set(id, { words, found });
  found.catch(() => spokenKept.delete(id));
  return found;
}
const spokenKept = new Map<string, { words: ReadonlyMap<string, CatalogMessage>; found: Promise<Map<string, string>> }>();

async function findSpoken(skillId: string, lang: string): Promise<Map<string, string>> {
  const whole = new WordingIndex("", lang);
  const found = new Map<string, string>();
  const add = (index: WordingIndex, text: string, base: string) => {
    const one = index.find(text, base);
    for (const wording of one ? [one] : (index.parts(text) ?? [])) if (!found.has(wording.key)) found.set(wording.key, text);
  };
  if (skillId === COMMON_VOICE) {
    for (const line of commonVoiceLines(lang)) add(whole, lineKey(line.text), lineKey(line.base));
    return found;
  }
  const skill = await loadSkill(skillId);
  if (!skill || skillLanguage(skillId, lang) !== lang) return found;
  const index = new WordingIndex(`skills.${skillId}.`, lang, whole);
  for (const line of studioLines(skill, lang, [], [])) add(index, line.text, line.base);
  return found;
}
