import { useState } from "react";
import { BANDS, MATCH_MAX_QUESTIONS, type Question } from "../data/passage";
import { readingWordsFor } from "../data/readingLexicon";
import { core } from "../data/text";
import { requestAiDraft, requestAiMatch } from "../api";
import { draftLocally, fromModel, pictureFor, withVocabWord, type VocabEdit } from "../draft";
import { PICTURE_KEYS } from "../Picture";
import { useT } from "../../lib/i18n";
import { blankMatch, matchPrompt } from "./questions/MatchFields";
import { providerOf, type Source } from "./drafters";
import type { OpenBook } from "./useOpenBook";

/** New questions for a book: an empty one to fill in, or the missing ones drafted, always up to the book's goal. */
export function useQuestionMaker(book: Pick<OpenBook, "draft" | "current" | "edit">, source: Source) {
  const { draft, edit: onEdit } = book;
  const { t } = useT();
  const km = draft.language === "km";
  const need = draft.questionCounts ?? BANDS[draft.band];
  const [addMessage, setAddMessage] = useState("");
  const nextId = (prefix: string) => {
    let n = 1;
    while (draft.questions.some((q) => q.id === `${prefix}${n}`)) n++;
    return `${prefix}${n}`;
  };
  const [addingWord, setAddingWord] = useState(false);
  const addVocab = (next: VocabEdit) => {
    onEdit({ ...draft, pictures: next.pictures, confirmedPictures: next.confirmedPictures, questions: [...draft.questions, next.question] });
    setAddingWord(false);
  };
  const picWords = [...new Set(draft.sentences.flatMap((s) => s.words.map(core)).filter((w) => w && pictureFor(w, draft.language, PICTURE_KEYS)))];

  /** An empty question of this kind, and its id to open it with; null when it cannot be added, or needs a picture first. */
  const add = (kind: Question["kind"]): string | null => {
    setAddMessage("");
    setMadeNote("");
    if (kind === "match") {
      // The book's matching target when it sets one; otherwise only the ceiling.
      if (need.match !== undefined && count("match") >= need.match) setAddMessage(t("studio.review.full"));
      else if (count("match") >= MATCH_MAX_QUESTIONS) setAddMessage(t("studio.review.matchFull", { max: MATCH_MAX_QUESTIONS }));
      else {
        const id = nextId("m");
        onEdit({ ...draft, questions: [...draft.questions, blankMatch(id, draft.language)] });
        return id;
      }
      return null;
    }
    if (count(kind) >= need[kind === "comprehension" ? "understand" : kind === "vocab" ? "words" : "spell"]) {
      setAddMessage(t("studio.review.full"));
      return null;
    }
    const id = nextId(kind === "spell" ? "sp" : "q");
    const s = draft.sentences[0];
    if (kind === "comprehension") onEdit({ ...draft, questions: [...draft.questions, { id, kind, prompt: "", options: ["", "", ""], answer: 0, evidence: s.id }] });
    if (kind === "spell") {
      const w = core(s.words.find((t) => core(t).length >= 3) ?? s.words[0]);
      onEdit({ ...draft, questions: [...draft.questions, { id, kind, sentence: s.id, word: km ? w : w.toLowerCase() }] });
    }
    if (kind === "vocab") {
      // A word the curated list can draw goes straight in; any other waits for a person to pick its picture.
      const w = picWords.find((x) => !draft.questions.some((q) => q.kind === "vocab" && q.word === (km ? x : x.toLowerCase())));
      const word = w && (km ? w : w.toLowerCase());
      const next = word ? withVocabWord(draft, id, word, pictureFor(word, draft.language, PICTURE_KEYS)!, PICTURE_KEYS) : null;
      if (!next) {
        setAddingWord(true);
        return null;
      }
      addVocab(next);
    }
    return id;
  };

  const [makingMatch, setMakingMatch] = useState(false);
  const [making, setMaking] = useState<Question["kind"] | null>(null);
  const [madeNote, setMadeNote] = useState("");
  // "No AI" on the Source step still drafts these three offline; Match and notes need a model, so they use the default one.
  const aiProvider = providerOf(source);
  const partOf = (kind: "comprehension" | "vocab" | "spell") => (kind === "comprehension" ? "understand" : kind === "vocab" ? "words" : "spell");

  /**
   * Fills one section up to its target with AI (or the offline drafter), keeping
   * what is there. The model sees the sentences numbered s1, s2… in order — the
   * draft's own ids can differ once lines are joined — so its answers are mapped
   * back, and anything repeating an existing item is dropped.
   */
  const makeWithAi = async (kind: "comprehension" | "vocab" | "spell") => {
    setAddMessage("");
    setMadeNote("");
    // The book as it is now: the kind drafted just before this one is already in it.
    const draft = book.current();
    const want = need[partOf(kind)] - draft.questions.filter((q) => q.kind === kind).length;
    if (want <= 0) return setAddMessage(t("studio.review.full"));
    setMaking(kind);
    try {
      const ids = draft.sentences.map((x) => x.id);
      const num = (sid: string) => `s${ids.indexOf(sid) + 1}`;
      const back = (sid: string) => ids[Number(sid.slice(1)) - 1] ?? sid;
      const counts = { ...need, understand: kind === "comprehension" ? want : 0, words: kind === "vocab" ? want : 0, spell: kind === "spell" ? want : 0 };
      const numbered = { ...draft, questionCounts: counts, sentences: draft.sentences.map((x, i) => ({ ...x, id: `s${i + 1}` })) };
      const have = draft.questions.filter((q) => q.kind === kind);
      const avoid = have.map((q) =>
        q.kind === "comprehension" ? `Understand: "${q.prompt}" → "${q.options[q.answer]}" (${num(q.evidence)})`
        : q.kind === "vocab" ? `Words: "${q.word}"`
        : q.kind === "spell" ? `Spell: "${q.word}" (${num(q.sentence)})` : "");
      const reply = source === "offline"
        ? draftLocally(numbered, PICTURE_KEYS, have.length + 1)
        : (await requestAiDraft({ provider: aiProvider, language: draft.language, band: draft.band, questionCounts: counts, sentences: draft.sentences.map((x) => x.text), pictures: [...PICTURE_KEYS], easyWords: readingWordsFor(draft.band, draft.language, draft.ages), avoid })).draft;
      const made = fromModel(numbered, reply, PICTURE_KEYS);
      const usedWords = new Set(have.flatMap((q) => (q.kind === "vocab" || q.kind === "spell" ? [q.word] : [])));
      const usedSentences = new Set(have.flatMap((q) => (q.kind === "comprehension" ? [q.evidence] : q.kind === "spell" ? [q.sentence] : [])));
      const usedAnswers = new Set(have.flatMap((q) => (q.kind === "comprehension" ? [q.options[q.answer]] : [])));
      const taken = new Set(draft.questions.map((q) => q.id));
      const freshId = (prefix: string) => {
        let n = 1;
        while (taken.has(`${prefix}${n}`)) n++;
        taken.add(`${prefix}${n}`);
        return `${prefix}${n}`;
      };
      const fresh: Question[] = [];
      for (const q of made.questions) {
        if (q.kind !== kind || fresh.length >= want) continue;
        if (q.kind === "comprehension") {
          const evidence = back(q.evidence);
          if (usedSentences.has(evidence) || usedAnswers.has(q.options[q.answer])) continue;
          usedSentences.add(evidence);
          usedAnswers.add(q.options[q.answer]);
          fresh.push({ ...q, id: freshId("q"), evidence });
        } else if (q.kind === "vocab") {
          if (usedWords.has(q.word)) continue;
          usedWords.add(q.word);
          fresh.push({ ...q, id: freshId("q") });
        } else if (q.kind === "spell") {
          const sentence = back(q.sentence);
          if (usedWords.has(q.word) || usedSentences.has(sentence)) continue;
          usedWords.add(q.word);
          usedSentences.add(sentence);
          fresh.push({ ...q, id: freshId("sp"), sentence });
        }
      }
      if (!fresh.length) return setAddMessage(t("studio.section.nothingNew"));
      // A Words question brings its picture; only the curated list's pictures arrive confirmed.
      const words = fresh.flatMap((q) => (q.kind === "vocab" ? [q.word] : []));
      const pick = (m: Record<string, string> | undefined) => Object.fromEntries(words.filter((w) => m?.[w]).map((w) => [w, m![w]]));
      onEdit((now) => ({
        ...now,
        pictures: { ...now.pictures, ...pick(made.pictures) },
        confirmedPictures: { ...(now.confirmedPictures ?? {}), ...pick(made.confirmedPictures) },
        questions: [...now.questions, ...fresh],
      }));
      setMadeNote(fresh.length < want ? t("studio.section.madeSome", { count: fresh.length, want }) : t("studio.section.made", { count: fresh.length }));
    } catch (error) {
      setAddMessage(error instanceof Error ? error.message : t("studio.error.drafter"));
    } finally {
      setMaking(null);
    }
  };
  /** A matching set drafted by AI, added like one typed by hand — the checks below judge it the same way. */
  const makeMatch = async () => {
    setAddMessage("");
    if (need.match !== undefined && count("match") >= need.match) return setAddMessage(t("studio.review.full"));
    if (count("match") >= MATCH_MAX_QUESTIONS) return setAddMessage(t("studio.review.matchFull", { max: MATCH_MAX_QUESTIONS }));
    setMakingMatch(true);
    try {
      const avoid = draft.questions.flatMap((q) => (q.kind === "match" ? q.pairs.map((pr) => pr.left) : []));
      const made = await requestAiMatch({ provider: aiProvider, language: draft.language, band: draft.band, sentences: draft.sentences.map((s) => ({ id: s.id, text: s.text })), pairs: 4, avoid });
      onEdit((now) => ({ ...now, questions: [...now.questions, { id: nextId("m"), kind: "match", prompt: made.prompt ?? matchPrompt(now.language), pairs: made.pairs }] }));
      setMadeNote(t("studio.section.madeMatch", { count: made.pairs.length }));
    } catch (error) {
      setAddMessage(error instanceof Error ? error.message : t("studio.error.matchFailed"));
    } finally {
      setMakingMatch(false);
    }
  };

  const count = (k: Question["kind"]) => draft.questions.filter((q) => q.kind === k).length;
  /** Every kind that is short of its goal, one after another. */
  const makeMissing = async () => {
    for (const kind of ["comprehension", "vocab", "spell"] as const)
      if (need[partOf(kind)] > book.current().questions.filter((q) => q.kind === kind).length) await makeWithAi(kind);
    if ((need.match ?? 0) > count("match")) await makeMatch();
  };
  return { add, makeMissing, addVocab, addingWord, cancelWord: () => setAddingWord(false), newId: nextId, makeWithAi, makeMatch, making: making ?? (makingMatch ? "match" as const : null), message: addMessage, made: madeNote };
}
