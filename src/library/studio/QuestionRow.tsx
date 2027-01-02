import { useRef, useState } from "react";
import { Check, Mic, Sparkles, Trash2 } from "lucide-react";
import { QUESTION_DIFFICULTIES, type Question, type QuestionDifficulty } from "../data/passage";
import { readingWordsFor } from "../data/readingLexicon";
import { requestAiCorrection } from "../api";
import { UIButton, UISelect } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { KHMER, type Draft } from "./questions/shared";
import { CheckLines, correctedQuestion } from "./questions/QuestionChecks";
import { MatchFields } from "./questions/MatchFields";
import { SpellFields } from "./questions/SpellFields";
import { UnderstandFields } from "./questions/UnderstandFields";
import { WordsFields } from "./questions/WordsFields";
import type { OpenBook } from "./useOpenBook";
import { sectionOf } from "./voiceLines";

/** What a question asks, in a line. */
export function useQuestionTitle() {
  const { t } = useT();
  return (q: Question) => (q.kind === "vocab" ? t("studio.desk.findWord", { word: q.word }) : q.kind === "spell" ? t("studio.desk.spellWord", { word: q.word }) : q.prompt || t("studio.desk.noText"));
}

/** A question folded to what someone scans for: its kind, where it is from, its answer, whether it has a voice. */
export function QuestionLine({ q, language, page, bad, onOpen }: { q: Question; language: Draft["language"]; page: number | null; bad?: boolean; onOpen(): void }) {
  const { t } = useT();
  const title = useQuestionTitle();
  const font = language === "km" ? KHMER : "";
  const answer = q.kind === "comprehension" ? q.options[q.answer] : "";
  return (
    <button type="button" onClick={onOpen} className={`grid w-full content-start gap-1 rounded-2xl border bg-surface p-3 text-left transition-colors hover:border-indigo-400 ${bad ? "border-rose-300 dark:border-rose-800" : "border-line"}`}>
      <span className="flex items-center justify-between gap-2 text-xs text-muted">
        <span><b>{t(`library.part.${sectionOf(q)}`)}</b>{page !== null && ` · ${t("studio.pages.page", { n: page })}`}</span>
        <span className={`inline-flex items-center gap-1 ${q.audio ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}`}><Mic className="h-3.5 w-3.5" aria-hidden="true" />{t(q.audio ? "studio.desk.recorded" : "studio.desk.noVoice")}</span>
      </span>
      <span lang={language} className={`font-bold text-ink [overflow-wrap:anywhere] ${font}`}>{title(q)}</span>
      {answer && <span lang={language} className={`flex items-start gap-1 text-sm text-emerald-700 dark:text-emerald-400 ${font}`}><Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{answer}</span>}
      {q.kind === "match" && <span className="text-sm text-muted">{t("studio.desk.pairs", { count: q.pairs.length })}</span>}
      {bad && <span className="text-sm font-semibold text-rose-700 dark:text-rose-300">{t("studio.desk.toFix")}</span>}
    </button>
  );
}

/** A question opened where it stands. Changes are kept as they are made; Cancel puts it back as it was. */
export function QuestionEditor({ book, q, onClose, onRecord, onDeleted }: {
  book: OpenBook; q: Question; onClose(): void; onRecord?(key: string): void;
  /** Told what to do to bring it back. */
  onDeleted(undo: () => void): void;
}) {
  const { t } = useT();
  const { draft } = book;
  const before = useRef(draft);
  const checks = book.verdict.checks.filter((c) => c.question === q.id);
  const [correcting, setCorrecting] = useState(false);
  const [idea, setIdea] = useState<{ question: Question; why: string } | null>(null);
  const put = (patch: Partial<Question>) => book.edit((d) => ({ ...d, questions: d.questions.map((x) => (x.id === q.id ? ({ ...x, ...patch } as Question) : x)) }));
  const fix = async () => {
    setCorrecting(true);
    try {
      const got = await requestAiCorrection({
        language: draft.language, band: draft.band, sentences: draft.sentences.map((s) => ({ id: s.id, text: s.text })), question: q,
        checks: checks.map((c) => ({ message: c.message, status: c.status })), easyWords: readingWordsFor(draft.band, draft.language, draft.ages),
      });
      const question = correctedQuestion(got.question, q, draft.sentences);
      if (!question) throw new Error(t("studio.ai.badFormat"));
      setIdea({ question, why: got.explanation });
    } catch (e) {
      setIdea({ question: q, why: e instanceof Error ? e.message : t("studio.ai.failed") });
    } finally {
      setCorrecting(false);
    }
  };
  const remove = () => {
    const was = book.current();
    const at = was.questions.findIndex((x) => x.id === q.id);
    book.edit((d) => ({ ...d, questions: d.questions.filter((x) => x.id !== q.id) }));
    onClose();
    onDeleted(() => {
      const now = book.current();
      if (now.questions.some((x) => x.id === q.id)) return;
      book.restore({ ...now, questions: [...now.questions.slice(0, at), was.questions[at], ...now.questions.slice(at)] });
    });
  };
  const said = (x: Question) => (x.kind === "comprehension" ? `${x.prompt} — ${x.options.map((o, i) => (i === x.answer ? `✓ ${o}` : o)).join(" · ")}` : x.kind === "vocab" || x.kind === "spell" ? x.word : x.prompt);
  const changed = idea && JSON.stringify(idea.question) !== JSON.stringify(q);

  return (
    <section aria-label={t(`library.part.${sectionOf(q)}`)} className="@container grid grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl border-2 border-indigo-400 bg-surface p-4">
      <p className="text-xs font-bold text-muted">{t(`library.part.${sectionOf(q)}`)}</p>
      <div>
        {q.kind === "comprehension" && <UnderstandFields q={q} draft={draft} onChange={put} />}
        {q.kind === "vocab" && <WordsFields q={q} draft={draft} onChange={(next) => book.edit((d) => ({ ...d, pictures: next.pictures, confirmedPictures: next.confirmedPictures, questions: d.questions.map((x) => (x.id === q.id ? { ...next.question, difficulty: x.difficulty } : x)) }))} />}
        {q.kind === "spell" && <SpellFields q={q} draft={draft} onChange={put} />}
        {q.kind === "match" && <MatchFields q={q} draft={draft} onChange={put} />}
      </div>
      <CheckLines checks={checks.filter((c) => c.status === "fail")} />
      {idea && (
        <div className="grid gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-100">
          <p><b>{t("studio.ai.says")}</b> {idea.why}</p>
          {changed ? (
            <>
              <p lang={draft.language} className={draft.language === "km" ? KHMER : ""}>{said(idea.question)}</p>
              <div className="flex flex-wrap gap-2">
                <UIButton type="button" size="sm" onClick={() => { put(idea.question); setIdea(null); }}>{t("studio.ai.apply")}</UIButton>
                <UIButton type="button" size="sm" variant="secondary" onClick={() => setIdea(null)}>{t("studio.ai.keep")}</UIButton>
              </div>
            </>
          ) : <p className="font-bold">{t("studio.ai.unchanged")}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <UIButton type="button" size="sm" onClick={onClose}>{t("studio.desk.done")}</UIButton>
        <UIButton type="button" size="sm" variant="secondary" onClick={() => { if (book.current() !== before.current) book.restore(before.current); onClose(); }}>{t("common.cancel")}</UIButton>
        {onRecord && <UIButton type="button" size="sm" variant="secondary" icon={<Mic aria-hidden="true" />} onClick={() => onRecord(`q:${q.id}`)}>{t(q.audio ? "studio.desk.recordAgain" : "studio.desk.record")}</UIButton>}
        {q.kind !== "match" && <UIButton type="button" size="sm" variant="secondary" icon={<Sparkles aria-hidden="true" />} isLoading={correcting} disabled={correcting} onClick={() => void fix()}>{t("studio.desk.askAi")}</UIButton>}
        <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" icon={<Trash2 aria-hidden="true" />} onClick={remove}>{t("studio.publish.delete")}</UIButton>
        {draft.band === "B" && (
          <label className="flex items-center gap-2 text-sm text-muted">
            {t("studio.q.difficulty.label")}
            <UISelect className="!w-auto" value={q.difficulty ?? ""} onChange={(e) => put({ difficulty: (e.target.value || undefined) as QuestionDifficulty | undefined })}>
              <option value="">{t("studio.q.difficulty.unset")}</option>
              {QUESTION_DIFFICULTIES.map((d) => <option key={d} value={d}>{t(`studio.q.difficulty.${d}`)}</option>)}
            </UISelect>
          </label>
        )}
      </div>
    </section>
  );
}
