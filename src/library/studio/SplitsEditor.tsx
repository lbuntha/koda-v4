import { useEffect, useState } from "react";
import { CornerDownLeft, CornerLeftUp, Pencil, Scissors, Space, Trash2 } from "lucide-react";
import { paginate, withPageBreak } from "../bookLayout";
import { hasSpaceAfter, withSpaceAfter } from "../data/text";
import { joinSentences, mergeWords, splitSentence } from "../draft";
import { UIButton, UIInput } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { KHMER, type Draft } from "./questions/shared";

const tool = "grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-indigo-50 hover:text-indigo-700 dark:hover:bg-indigo-950 dark:hover:text-indigo-300";

/**
 * The words of one page, one by one: press a word to fix, split or join it.
 * Khmer writes no spaces, so this is where a person says where each word ends.
 * `onEdit` is told when the split itself changed, so it can be checked again.
 */
export function SplitsEditor({ draft, page, onEdit }: { draft: Draft; page: number; onEdit(next: Draft, split: boolean): void }) {
  const { t } = useT();
  const km = draft.language === "km";
  const [at, setAt] = useState<{ sid: string; index: number } | null>(null);
  const [text, setText] = useState("");
  useEffect(() => setAt(null), [page, draft.id]);
  const lines = paginate(draft)[page - 1] ?? [];
  const change = (next: Draft) => { setAt(null); onEdit(next, true); };

  // One piece fixes the word, several split it, none deletes it.
  const apply = (sid: string, index: number, pieces: string[]) => change({
    ...draft,
    sentences: draft.sentences.map((s) => {
      if (s.id !== sid) return s;
      // A word an author spaced stays spaced when it is fixed or split.
      const kept = pieces.length && hasSpaceAfter(s.words[index]) ? [...pieces.slice(0, -1), withSpaceAfter(pieces[pieces.length - 1], true)] : pieces;
      const words = [...s.words.slice(0, index), ...kept, ...s.words.slice(index + 1)];
      // The split changed, so the old highlight timings no longer fit.
      return { ...s, words, text: words.join(km ? "" : " "), audioCues: undefined };
    }),
  });

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">{t("studio.desk.splitsHelp")}</p>
      {lines.map((s, li) => {
        const si = draft.sentences.findIndex((x) => x.id === s.id);
        const i = at?.sid === s.id ? at.index : null;
        const word = i === null ? "" : s.words[i] ?? "";
        const pieces = text.trim().split(/[\s\u200B]+/u).filter(Boolean);
        const same = pieces.length === 1 && pieces[0] === word.trimEnd();
        return (
          <div key={s.id} className="grid gap-2 border-t border-line pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {s.words.map((w, n) => (
                <button key={n} type="button" aria-pressed={i === n} aria-label={t("studio.review.editWord", { line: s.id, n: n + 1 })} title={t("studio.review.fixWordTitle")}
                  onClick={() => { setAt(i === n ? null : { sid: s.id, index: n }); setText(w.trimEnd()); }}
                  className={`min-h-9 rounded-lg border px-2 text-base ${km ? `${KHMER} text-lg` : ""} ${i === n ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-200 bg-indigo-50 text-indigo-950 hover:border-indigo-400 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-100"} ${hasSpaceAfter(w) ? "mr-2" : ""}`}>
                  {w.trimEnd()}
                </button>
              ))}
              <span className="ml-auto flex">
                {si > 0 && li > 0 && (
                  <button type="button" className={tool} aria-label={t("studio.review.joinLines", { line: s.id, above: draft.sentences[si - 1].id })} title={t("studio.review.joinLines", { line: s.id, above: draft.sentences[si - 1].id })}
                    onClick={() => change(joinSentences(draft, s.id))}><CornerLeftUp className="h-4 w-4" aria-hidden="true" /></button>
                )}
                {li > 0 && (
                  <button type="button" className={tool} aria-label={t("studio.review.newPageAt", { line: s.id })} title={t("studio.review.newPageAt", { line: s.id })}
                    onClick={() => onEdit(withPageBreak(draft, s.id, true), false)}><Scissors className="h-4 w-4" aria-hidden="true" /></button>
                )}
              </span>
            </div>
            {i !== null && (
              <div className="grid gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-800 dark:bg-indigo-950/50">
                <label className="text-sm font-semibold text-ink">
                  {t("studio.review.fixWord")}
                  <UIInput autoFocus className={`mt-1 ${km ? KHMER : ""}`} value={text} lang={draft.language} onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && pieces.length && !same) apply(s.id, i, pieces); }} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <UIButton type="button" size="sm" icon={<Pencil aria-hidden="true" />} disabled={!pieces.length || same} onClick={() => apply(s.id, i, pieces)}>
                    {pieces.length > 1 ? t("studio.review.splitInto", { count: pieces.length }) : t("studio.review.saveWord")}
                  </UIButton>
                  {i < s.words.length - 1 && <UIButton type="button" size="sm" variant="secondary" onClick={() => change({ ...draft, sentences: draft.sentences.map((x) => (x.id === s.id ? mergeWords(x, i, draft.language) : x)) })}>{t("studio.review.joinNext")}</UIButton>}
                  {i < s.words.length - 1 && <UIButton type="button" size="sm" variant="secondary" icon={<CornerDownLeft aria-hidden="true" />} title={t("studio.review.newLineTitle")} onClick={() => change(splitSentence(draft, s.id, i))}>{t("studio.desk.newLine")}</UIButton>}
                  {km && (
                    <UIButton type="button" size="sm" variant={hasSpaceAfter(word) ? "primary" : "secondary"} aria-pressed={hasSpaceAfter(word)} icon={<Space aria-hidden="true" />}
                      onClick={() => change({ ...draft, sentences: draft.sentences.map((x) => {
                        if (x.id !== s.id) return x;
                        const words = x.words.map((y, n) => (n === i ? withSpaceAfter(y, !hasSpaceAfter(y)) : y));
                        return { ...x, words, text: words.join(""), audioCues: undefined };
                      }) })}>
                      {t("studio.review.spaceAfterTitle")}
                    </UIButton>
                  )}
                  {s.words.length > 1 && <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" icon={<Trash2 aria-hidden="true" />} onClick={() => apply(s.id, i, [])}>{t("studio.review.deleteWord")}</UIButton>}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
