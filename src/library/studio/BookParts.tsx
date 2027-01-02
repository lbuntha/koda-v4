import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { fetchStudioWords, saveWord, type WordBook } from "../api";
import type { Question, WordNote } from "../data/passage";
import { core } from "../data/text";
import { UIButton, UIModal } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { fontOf, useNotify } from "./desk";
import { NewWordFields } from "./questions/WordsFields";
import { QuestionEditor, QuestionLine } from "./QuestionRow";
import type { Draft } from "./questions/shared";
import type { OpenBook } from "./useOpenBook";
import type { useQuestionMaker } from "./useQuestionMaker";
import { pageOfQuestion } from "./voiceLines";
import { stopsBook } from "./questions/QuestionChecks";
import { WordEditor, WordLine, type Note } from "./WordEditor";

/** A book's questions and words as lists that open where they stand: the same while reading, editing or looking across books. */

export function BookQuestions({ book, questions, open, onOpen, onRecord }: {
  book: OpenBook; questions: readonly Question[]; open: string | null; onOpen(id: string | null): void; onRecord?(key: string): void;
}) {
  const { t } = useT();
  const notify = useNotify();
  const bad = new Set(book.verdict.checks.filter(stopsBook).map((c) => c.question));
  return (
    <>
      {questions.map((q) => open === q.id ? (
        <div key={q.id} className="col-span-full"><QuestionEditor book={book} q={q} onClose={() => onOpen(null)} onRecord={onRecord} onDeleted={(undo) => notify(t("studio.desk.questionDeleted"), undo)} /></div>
      ) : (
        <QuestionLine key={q.id} q={q} language={book.draft.language} page={pageOfQuestion(book.draft, q)} bad={bad.has(q.id)} onOpen={() => onOpen(q.id)} />
      ))}
    </>
  );
}

export type Maker = ReturnType<typeof useQuestionMaker>;

/** What kind of question to add, then the word and its picture when it is a picture question. */
export function AddQuestion({ book, maker, isOpen, onClose, onAdded }: { book: OpenBook; maker: Maker; isOpen: boolean; onClose(): void; onAdded(id: string): void }) {
  const { t } = useT();
  return (
    <>
      <UIModal isOpen={isOpen} onClose={onClose} title={t("studio.desk.whatKind")} tone="plain">
        <div className="grid gap-2">
          {([["understand", "comprehension"], ["words", "vocab"], ["spell", "spell"], ["match", "match"]] as const).map(([part, kind]) => (
            <button key={kind} type="button" onClick={() => { const id = maker.add(kind); onClose(); if (id) onAdded(id); }}
              className="grid gap-0.5 rounded-2xl border border-line bg-surface p-3 text-left hover:border-indigo-400">
              <b className="text-ink">{t(`library.part.${part}`)}</b>
              <span className="text-sm text-muted">{t(`studio.desk.kind.${part}`)}</span>
            </button>
          ))}
        </div>
      </UIModal>
      {maker.addingWord && (
        <NewWordFields draft={book.draft} id={maker.newId("q")} onCancel={maker.cancelWord} onAdd={(next) => { maker.addVocab(next); onAdded(next.question.id); }} />
      )}
      {(maker.message || maker.made) && <p role="status" className="text-sm font-semibold text-ink">{maker.message || maker.made}</p>}
    </>
  );
}

/* ---- words */

export const wordKey = (word: string, language: Draft["language"]) => (language === "km" ? core(word) : core(word).toLowerCase());
/** Every word of these sentences once, in the order a child meets them. */
export const wordsOf = (draft: Draft, sentences: Draft["sentences"] = draft.sentences) =>
  [...new Set(sentences.flatMap((s) => s.words.map((w) => wordKey(w, draft.language))).filter(Boolean))];

const without = (note: WordNote): WordNote => Object.fromEntries(Object.entries(note).filter(([, v]) => v)) as WordNote;
const withNote = (draft: Draft, word: string, patch: Partial<Note>): Draft =>
  ({ ...draft, wordNotes: { ...draft.wordNotes, [word]: without({ ...draft.wordNotes?.[word], ...patch }) } });

/** This book as one of the books a word is in. */
function asWordBook(book: OpenBook, word: string): WordBook {
  const { draft } = book;
  const note = draft.wordNotes?.[word];
  return {
    id: book.id, title: draft.title, band: draft.band, live: book.live, ...note,
    audio: draft.wordAudio?.[word.toLowerCase()] ?? null,
    sentence: draft.sentences.find((s) => s.words.some((w) => wordKey(w, draft.language) === word))?.text ?? null,
  };
}

/** What each book said about a word, written back. Books that said the same go together. */
export async function putBack(language: Draft["language"], word: string, parts: ReadonlyArray<keyof Note>, books: readonly WordBook[]) {
  const same = new Map<string, string[]>();
  for (const b of books) {
    const was = JSON.stringify(Object.fromEntries(parts.map((k) => [k, b[k] ?? ""])));
    same.set(was, [...(same.get(was) ?? []), b.id]);
  }
  for (const [note, ids] of same) await saveWord(language, word, JSON.parse(note) as Partial<Note>, ids);
}

/** Words of one book. A meaning written here can go to every other book that has the word. */
export function BookWords({ book, words }: { book: OpenBook; words: readonly string[] }) {
  const { t } = useT();
  const notify = useNotify();
  const { draft } = book;
  const [open, setOpen] = useState<string | null>(null);
  const [others, setOthers] = useState<WordBook[]>([]);
  const gone = open !== null && !words.includes(open);
  useEffect(() => { if (gone) setOpen(null); }, [gone]);
  useEffect(() => {
    setOthers([]);
    if (!open) return;
    const stop = new AbortController();
    // Without the other books this still works: the word is then written in this one.
    fetchStudioWords({ q: open, show: "all", pageSize: 100 }, stop.signal)
      .then((got) => { if (!stop.signal.aborted) setOthers(got.words.find((w) => w.word === open && w.language === draft.language)?.books.filter((b) => b.id !== book.id) ?? []); })
      .catch(() => undefined);
    return () => stop.abort();
  }, [open, book.id, draft.language]);

  const save = useCallback(async (word: string, patch: Partial<Note>, ids: string[]) => {
    const was = book.current();
    const rest = others.filter((b) => ids.includes(b.id));
    try {
      if (rest.length) {
        const results = await saveWord(draft.language, word, patch, rest.map((b) => b.id));
        const bad = results.find((r) => !r.ok);
        if (bad) return bad.reason ?? t("studio.error.save");
      }
    } catch (e) {
      return e instanceof Error ? e.message : t("studio.error.save");
    }
    book.edit((d) => withNote(d, word, patch));
    setOpen(null);
    notify(t("studio.desk.savedIn", { count: rest.length + 1 }), async () => {
      const had = was.wordNotes?.[word];
      const now = book.current();
      const { [word]: _now, ...kept } = now.wordNotes ?? {};
      book.edit({ ...now, wordNotes: had ? { ...kept, [word]: had } : kept });
      await putBack(draft.language, word, Object.keys(patch) as Array<keyof Note>, rest).catch((e) => notify(e instanceof Error ? e.message : t("studio.error.save")));
    });
  }, [book, draft.language, notify, others, t]);

  return (
    <>
      {words.map((word) => {
        const mine = asWordBook(book, word);
        return open === word ? (
          <WordEditor key={word} word={word} language={draft.language} books={[mine, ...others]} self={book.id} saveLabel={t("studio.desk.saveWord")}
            onSave={(patch, ids) => save(word, patch, ids)} onClose={() => setOpen(null)}
            onAudio={async (clip, ids) => {
              const rest = ids.filter((id) => id !== book.id);
              if (rest.length) await saveWord(draft.language, word, { audio: clip }, rest);
              book.edit((d) => ({ ...d, wordAudio: { ...d.wordAudio, [word.toLowerCase()]: clip } }));
            }}
            onRemove={word in (draft.wordNotes ?? {}) ? () => {
              const had = draft.wordNotes![word];
              book.edit((d) => { const { [word]: _gone, ...rest } = d.wordNotes ?? {}; return { ...d, wordNotes: rest }; });
              setOpen(null);
              notify(t("studio.desk.wordRemoved", { word }), () => book.edit((d) => ({ ...d, wordNotes: { ...d.wordNotes, [word]: had } })));
            } : undefined} />
        ) : <WordLine key={word} word={word} language={draft.language} books={[mine]} onOpen={() => setOpen(word)} />;
      })}
    </>
  );
}

/** Story words nobody has listed yet, one press each. */
export function AddWords({ book, words, onAdded }: { book: OpenBook; words: readonly string[]; onAdded?(word: string): void }) {
  const { t } = useT();
  if (!words.length) return null;
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted">{t("studio.desk.addFromPage")}</p>
      <div className="flex flex-wrap gap-1.5">
        {words.map((w) => (
          <UIButton key={w} type="button" size="sm" variant="secondary" className={fontOf(book.draft.language)} icon={<Plus aria-hidden="true" />}
            onClick={() => { book.edit((d) => ({ ...d, wordNotes: { ...d.wordNotes, [w]: {} } })); onAdded?.(w); }}>{w}</UIButton>
        ))}
      </div>
    </div>
  );
}
