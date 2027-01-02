import { notesQuiz } from "../../session";
import { useT } from "../../../lib/i18n";
import type { Draft } from "./shared";

/**
 * Whether the notes also become quiz boards — "join each word to its opposite",
 * "join each word to how it is read". Off until the author ticks it; a board
 * needs two words with that note, so the line says how many it will have.
 */
export function QuizToggles({ draft, onInQuiz }: { draft: Draft; onInQuiz(next: NonNullable<Draft["notesInQuiz"]>): void }) {
  const { t } = useT();
  const on = draft.notesInQuiz ?? {};
  return (
    <fieldset className="grid gap-2 rounded-2xl border border-line bg-surface p-4">
      <legend className="px-1 text-sm font-extrabold text-ink">{t("studio.notes.inQuiz")}</legend>
      {(["opposite", "reading"] as const).map((kind) => {
        const ready = Object.keys(draft.wordNotes ?? {}).filter((w) => draft.wordNotes?.[w]?.[kind]?.trim()).length;
        const boards = notesQuiz({ ...draft, rev: 0, notesInQuiz: { [kind]: true } }, kind).length;
        return (
          <label key={kind} className="flex items-start gap-3 rounded-xl px-1 py-1 text-ink">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600" checked={Boolean(on[kind])}
              onChange={(e) => onInQuiz({ ...on, [kind]: e.target.checked })} />
            <span>
              <span className="block font-bold">{t(`studio.notes.inQuiz${kind === "opposite" ? "Opposite" : "Reading"}`)}</span>
              <span className={`block text-xs ${boards ? "text-muted" : "font-semibold text-rose-700 dark:text-rose-300"}`}>
                {boards ? t("studio.notes.inQuizBoards", { words: ready, boards }) : t("studio.notes.inQuizNeedTwo")}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
