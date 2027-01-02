import { CHOICES, type Question, type QuestionCounts, meetsTarget, minimumQuestions } from "../../data/passage";
import { RULES, type Verdict } from "../../data/verifyPassage";
import { sentenceIdFor } from "../../draft";
import { useT } from "../../../lib/i18n";
import type { Draft } from "./shared";

/** What Koda's checks say: about one question, and about the whole book. */

/** A harder word than the level expects is advice: it never stops a book. */
export const stopsBook = (c: Verdict["checks"][number]) => c.status === "fail" && c.rule !== 4;

export function CheckLines({ checks }: { checks: Verdict["checks"] }) {
  return (
    <ul className="mt-2 grid gap-0.5 text-xs">
      {checks.map((c, i) => (
        <li key={i} className={stopsBook(c) ? "font-bold text-rose-700 dark:text-rose-400" : c.status === "pass" ? "text-emerald-700 dark:text-emerald-400" : "text-muted"}>
          {stopsBook(c) ? "✕" : c.status === "pass" ? "✓" : "ⓘ"} {c.message}
        </li>
      ))}
    </ul>
  );
}

export function correctedQuestion(value: unknown, current: Question, sentences: Draft["sentences"]): Question | null {
  if (!value || typeof value !== "object") return null;
  const next: Record<string, unknown> = { ...value, difficulty: current.difficulty };
  if (next.id !== current.id || next.kind !== current.kind) return null;
  // A model that copied the sentence instead of its id still means a sentence; one that matches none keeps the current one.
  if (current.kind === "comprehension" && Array.isArray(next.options) && next.options.length === CHOICES && typeof next.prompt === "string" && typeof next.evidence === "string" && Number.isInteger(next.answer))
    return { ...next, evidence: sentenceIdFor(sentences, next.evidence) ?? current.evidence } as unknown as Question;
  if (current.kind === "vocab" && Array.isArray(next.options) && next.options.length === CHOICES && typeof next.word === "string" && Number.isInteger(next.answer)) return next as unknown as Question;
  if (current.kind === "spell" && typeof next.sentence === "string" && typeof next.word === "string")
    return { ...next, sentence: sentenceIdFor(sentences, next.sentence) ?? current.sentence } as unknown as Question;
  return null;
}

export function RuleList({ verdict }: { verdict: Verdict }) {
  const { t } = useT();
  const rules = (Object.keys(RULES) as unknown as Array<keyof typeof RULES>).map((k) => {
    const n = Number(k) as keyof typeof RULES;
    const list = verdict.checks.filter((c) => c.rule === n);
    const bad = list.some((c) => c.status === "fail");
    const skip = list.some((c) => c.status === "skipped");
    // The check's title is the studio's label; `RULES` keeps the English the checks are defined in.
    return { n, title: t(`studio.rule.${n}`), status: bad ? "fail" : skip ? "skipped" : "pass" };
  });
  const zero = verdict.checks.filter((c) => c.rule === 0 && c.status === "fail");
  return (
    <div className="rounded-2xl border border-line p-3">
      <h3 className="mb-2 font-extrabold text-ink">{t("studio.rules")}</h3>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {rules.map((r) => (
          <li key={r.n} className={r.status === "fail" ? "font-bold text-rose-700 dark:text-rose-400" : r.status === "pass" ? "text-ink" : "text-muted"}>
            {r.status === "fail" ? "✕" : r.status === "pass" ? "✓" : "ⓘ"} {r.n} · {r.title}{r.status === "skipped" ? ` — ${t("studio.notRunYet")}` : ""}
          </li>
        ))}
      </ul>
      {zero.length > 0 && <p className="mt-2 text-sm font-bold text-rose-700 dark:text-rose-400">{t("studio.malformed")} {zero.map((c) => `${c.question}: ${c.message}`).join(" · ")}</p>}
    </div>
  );
}


export function PublishChecklist({ verdict, need, draft, confirmed }: { verdict: Verdict; need: QuestionCounts; draft: Draft; confirmed: boolean }) {
  const { t } = useT();
  const part = meetsTarget;
  const matchIds = new Set(draft.questions.filter((q) => q.kind === "match").map((q) => q.id));
  const matchFails = verdict.checks.filter((c) => matchIds.has(c.question) && c.status === "fail").length;
  const rows: Array<{ ok: boolean | "info"; text: string }> = [
    { ok: part(verdict.counts.comprehension, need.understand), text: t("studio.checklist.part", { part: t("library.part.understand"), have: verdict.counts.comprehension, min: minimumQuestions(need.understand), max: need.understand }) },
    { ok: part(verdict.counts.vocab, need.words), text: t("studio.checklist.part", { part: t("library.part.words"), have: verdict.counts.vocab, min: minimumQuestions(need.words), max: need.words }) },
    { ok: part(verdict.counts.spell, need.spell), text: t("studio.checklist.part", { part: t("library.part.spell"), have: verdict.counts.spell, min: minimumQuestions(need.spell), max: need.spell }) },
    // A book with a matching target is held to it like any section; without one, matching stays optional.
    ...(need.match !== undefined && (need.match > 0 || verdict.counts.match > 0)
      ? [{ ok: part(verdict.counts.match, need.match), text: t("studio.checklist.part", { part: t("library.part.match"), have: verdict.counts.match, min: minimumQuestions(need.match), max: need.match }) }]
      : []),
    verdict.counts.match === 0
      ? { ok: "info", text: t("studio.checklist.noMatch") }
      : { ok: matchFails === 0, text: t("studio.checklist.match", { count: verdict.counts.match }) },
    ...verdict.rules.map((r) => ({ ok: r.status === "skipped" ? ("info" as const) : r.status === "pass" || r.rule === 4, text: `${r.title} — ${r.message}` })),
    ...(draft.language === "km" ? [{ ok: confirmed, text: t("studio.review.confirmSplits") }] : []),
  ];
  return (
    <details className="mt-2 rounded-xl border border-line px-3 py-2" open={!verdict.publishable}>
      <summary className="cursor-pointer text-sm font-bold text-ink">{t("studio.checklist.title", { failing: rows.filter((r) => r.ok === false).length })}</summary>
      <ul className="mt-2 grid gap-1 text-xs">
        {rows.map((r, i) => (
          <li key={i} className={r.ok === false ? "font-bold text-rose-700 dark:text-rose-400" : r.ok === "info" ? "text-muted" : "text-emerald-700 dark:text-emerald-400"}>
            {r.ok === false ? "✕" : r.ok === "info" ? "ⓘ" : "✓"} {r.text}
          </li>
        ))}
      </ul>
    </details>
  );
}
