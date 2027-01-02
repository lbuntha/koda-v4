import { CHOICES, MATCH_MIN_PAIRS, type Question } from "../data/passage";
import { paginate } from "../bookLayout";
import { core, gapOf } from "../data/text";
import { matchOrder } from "../LibraryPage";
import { notesQuiz } from "../session";
import { translate } from "../../lib/i18n";
import type { Draft } from "./questions/shared";

/** What is read aloud in a book: which words, in which order, and when a recording no longer says them. */

export type VoiceSection = "understand" | "match" | "words" | "opposite" | "spell";
export const oppositeBoards = (draft: Draft) => notesQuiz({ ...draft, rev: 0 }, "opposite");
export const voiceKey = (section: VoiceSection, id: string) => section === "opposite" ? `notes-${id}` : id;
export const spellSentence = (draft: Draft, id: string) => draft.sentences.find((sentence) => sentence.id === id);

export function sameQuestionVoice(a: Question, b: Question, aDraft: Draft, bDraft: Draft): boolean {
  if (a.kind === "spell" || b.kind === "spell") {
    return a.kind === "spell" && b.kind === "spell" && a.word === b.word
      && spellSentence(aDraft, a.sentence)?.text === spellSentence(bDraft, b.sentence)?.text;
  }
  if (a.prompt !== b.prompt) return false;
  if (a.kind === "vocab" && b.kind === "vocab") return a.word === b.word;
  if (a.kind === "match" && b.kind === "match") {
    return a.pairs.length === b.pairs.length && a.pairs.every(({ left, right }, i) => left === b.pairs[i].left && right === b.pairs[i].right);
  }
  return a.kind === "comprehension" && b.kind === "comprehension"
    && a.options.length === b.options.length && a.options.every((option, i) => option === b.options[i]);
}

export function questionVoiceReady(q: Question, section: VoiceSection, draft: Draft): boolean {
  if (q.kind === "spell") {
    const sentence = spellSentence(draft, q.sentence);
    return !!sentence && !!gapOf(sentence, q.word, draft.language);
  }
  if (!q.prompt.trim()) return false;
  if (q.kind === "match") return q.pairs.length >= (section === "opposite" ? 2 : MATCH_MIN_PAIRS) && q.pairs.every(({ left, right }) => left.trim() && right.trim());
  return q.options.length === CHOICES && q.options.every((option) => option.trim()) && (q.kind !== "vocab" || Boolean(q.word.trim()));
}

export function spokenQuestion(q: Question, section: VoiceSection, draft: Draft): string[] {
  const { language } = draft;
  if (q.kind === "spell") return [spellSentence(draft, q.sentence)?.text ?? ""];
  if (q.kind === "vocab") return [q.prompt, q.word];
  if (q.kind === "comprehension") return [q.prompt, ...q.options.map((answer, i) =>
    translate("library.spokenChoice", { letter: String.fromCharCode(65 + i), answer }, language))];
  const prompt = section === "opposite" ? translate("library.notesQuiz.opposite", undefined, language) : q.prompt;
  return [
    prompt,
    translate("studio.voice.leftColumn", undefined, language),
    ...q.pairs.map((pair) => pair.left),
    translate("studio.voice.rightColumn", undefined, language),
    ...matchOrder(q.id, q.pairs.length).map((i) => q.pairs[i].right),
  ];
}

/** The part of the quiz a question's recording belongs to. */
export const sectionOf = (q: Question): VoiceSection => (q.kind === "comprehension" ? "understand" : q.kind === "vocab" ? "words" : q.kind);

/** One thing to read aloud: a line of the story, or a question after it. */
export type Line =
  | { key: string; kind: "sentence"; id: string; page: number; n: number; say: string; more: string[]; audio?: string }
  | { key: string; kind: "question"; question: Question; page: number | null; n: number; say: string; more: string[]; audio?: string };

/** The page a question is about: where its answer is, or where its word first appears. */
export function pageOfQuestion(draft: Draft, q: Question, pages = paginate(draft)): number | null {
  const at = q.kind === "comprehension" ? q.evidence : q.kind === "spell" ? q.sentence : null;
  const word = q.kind === "vocab" ? q.word.toLowerCase() : null;
  const i = pages.findIndex((page) => page.some((s) => (at ? s.id === at : word ? s.words.some((w) => core(w).toLowerCase() === word) : false)));
  return i < 0 ? null : i + 1;
}

/** Everything read aloud in a book, in the order a child hears it. A question still being written waits until it is finished. */
export function linesOf(draft: Draft): Line[] {
  const pages = paginate(draft);
  return [
    ...pages.flatMap((page, i) => page.map((s, k): Line => ({ key: `s:${s.id}`, kind: "sentence", id: s.id, page: i + 1, n: k + 1, say: s.text, more: [], audio: s.audio }))),
    ...draft.questions.flatMap((question, i): Line[] => {
      const section = sectionOf(question);
      if (!questionVoiceReady(question, section, draft)) return [];
      const [say, ...more] = spokenQuestion(question, section, draft);
      return [{ key: `q:${question.id}`, kind: "question", question, page: pageOfQuestion(draft, question, pages), n: i + 1, say, more, audio: question.audio }];
    }),
  ];
}
