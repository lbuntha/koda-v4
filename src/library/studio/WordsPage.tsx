import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { fetchStudioWords, requestAiMeanings, saveWord, type StudioWord, type WordBook, type WordShow } from "../api";
import { LEVELS } from "../data/passage";
import { UIButton, UIFlashMessage, UIPagination, UIProgressBar, UISearchInput, UISpinner } from "../../components/ui";
import { themeSystem } from "../../lib/themeSystem";
import { useT } from "../../lib/i18n";
import { putBack } from "./BookParts";
import { Count, Back, useGrade, useNotify } from "./desk";
import { libraryDefault, providerOf } from "./drafters";
import { savesSettled } from "./useOpenBook";
import { WordEditor, WordLine, type Note } from "./WordEditor";

const keyOf = (w: StudioWord) => `${w.language}|${w.word}`;
const wants = (w: StudioWord) => w.books.some((b) => !b.meaning);

/** Words: a meaning written once, for every book that has the word. */
export function WordsPage({ band: first = "", onHome }: { band?: string; onHome(): void }) {
  const { t } = useT();
  const grade = useGrade();
  const notify = useNotify();
  const [q, setQ] = useState("");
  const [band, setBand] = useState(first);
  const [show, setShow] = useState<WordShow>("need");
  const [page, setPage] = useState(1);
  const [got, setGot] = useState<Awaited<ReturnType<typeof fetchStudioWords>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState("");
  const [again, setAgain] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [drafting, setDrafting] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        await savesSettled();
        const next = await fetchStudioWords({ q: q.trim(), band, show, page }, stop.signal);
        if (stop.signal.aborted) return;
        setProblem("");
        setGot(next);
        if (next.total && page > next.pages) setPage(next.pages);
      } catch (e) {
        if (!stop.signal.aborted) setProblem(e instanceof Error ? e.message : t("studio.error.load"));
      } finally {
        if (!stop.signal.aborted) setLoading(false);
      }
    }, q ? 300 : 0);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [q, band, show, page, again]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (fn: () => void) => { setOpen(null); setPage(1); fn(); };
  const words = got?.words ?? [];
  const reload = () => setAgain((n) => n + 1);

  /** The word as its books say it now. One that is finished leaves the "needs a meaning" list. */
  const changeHere = (key: string, ids: string[], patch: Partial<WordBook>) => {
    const now = words.map((w) => (keyOf(w) === key ? { ...w, books: w.books.map((b) => (ids.includes(b.id) ? { ...b, ...patch } : b)) } : w));
    const rest = show === "need" && patch.meaning !== undefined ? now.filter((w) => keyOf(w) !== key || wants(w)) : now;
    const gone = now.length - rest.length;
    setGot((g) => g && { ...g, words: rest, total: g.total - gone, counts: { ...g.counts, need: g.counts.need - gone, done: g.counts.done + gone } });
    return rest;
  };
  const save = async (w: StudioWord, patch: Partial<Note>, ids: string[]): Promise<string | void> => {
    const key = keyOf(w);
    try {
      const results = await saveWord(w.language, w.word, patch, ids);
      const done = results.filter((r) => r.ok).map((r) => r.id);
      const bad = results.find((r) => !r.ok);
      const i = words.findIndex((x) => keyOf(x) === key);
      const rest = changeHere(key, done, patch);
      if (bad) return bad.reason ?? t("studio.error.save");
      const next = [...words.slice(i + 1), ...words.slice(0, i)].find((x) => rest.some((r) => keyOf(r) === keyOf(x)) && wants(x));
      setOpen(next ? keyOf(next) : null);
      if (!rest.length) { setPage(1); reload(); }
      const was = w.books.filter((b) => done.includes(b.id));
      const live = was.filter((b) => b.live).length;
      notify(`${t("studio.desk.savedIn", { count: done.length })}${live ? ` ${t("studio.desk.publishToShow", { count: live })}` : ""}`, async () => {
        try {
          await putBack(w.language, w.word, Object.keys(patch) as Array<keyof Note>, was);
        } catch (e) {
          notify(e instanceof Error ? e.message : t("studio.error.save"));
        }
        setOpen(null);
        reload();
      });
    } catch (e) {
      return e instanceof Error ? e.message : t("studio.error.save");
    }
  };

  const empty = words.filter((w) => !w.books.some((b) => b.meaning) && !drafts[keyOf(w)]);
  /** Drafts for the words on this page. They only fill the box: nothing is kept until someone has read it and saved. */
  const draftAll = async () => {
    setDrafting(true);
    setProblem("");
    try {
      const groups = new Map<string, StudioWord[]>();
      for (const w of empty) groups.set(`${w.language}|${w.books[0].band}`, [...(groups.get(`${w.language}|${w.books[0].band}`) ?? []), w]);
      for (const group of groups.values()) {
        const made = await requestAiMeanings({
          provider: providerOf(libraryDefault()), language: group[0].language, band: group[0].books[0].band, words: group.map((w) => w.word),
          sentences: [...new Set(group.flatMap((w) => w.books.flatMap((b) => b.sentence ?? []).slice(0, 2)))],
        });
        setDrafts((d) => ({ ...d, ...Object.fromEntries(made.map((m) => [`${group[0].language}|${m.word}`, m.meaning])) }));
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t("studio.notes.aiFailed"));
    } finally {
      setDrafting(false);
    }
  };

  const counts = got?.counts;
  return (
    <div className="grid gap-4">
      <div><Back label={t("studio.desk.allBooks")} onClick={onHome} /></div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={themeSystem.typography("h1")}>{t("studio.desk.words")}</h1>
          <p className="mt-1 text-muted">{t("studio.desk.wordsNote")}</p>
        </div>
        {empty.length > 0 && <UIButton type="button" variant="secondary" icon={<Sparkles aria-hidden="true" />} isLoading={drafting} disabled={drafting} onClick={() => void draftAll()}>{t("studio.desk.draftMeanings", { count: empty.length })}</UIButton>}
      </div>
      {counts && <UIProgressBar value={counts.done} max={Math.max(1, counts.all)} tone="emerald" label={t("studio.desk.words")} caption={t("studio.desk.wordsDone", { done: counts.done, total: counts.all })} />}
      <div className="flex flex-col gap-2 sm:flex-row">
        <UISearchInput className="flex-1" label={t("studio.desk.searchWords")} placeholder={t("studio.desk.searchWordsHint")} value={q} onChange={(e) => pick(() => setQ(e.target.value))} />
        <select aria-label={t("studio.desk.grade")} value={band} onChange={(e) => pick(() => setBand(e.target.value))} className={themeSystem.field("lg", "sm:w-48")}>
          <option value="">{t("studio.desk.allGrades")}</option>
          {LEVELS.map((b) => <option key={b} value={b}>{grade(b)}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["need", "different", "done", "all"] as const).map((s) => <UIButton key={s} type="button" size="sm" variant={show === s ? "primary" : "secondary"} aria-pressed={show === s} onClick={() => pick(() => setShow(s))}>{t(`studio.desk.wordShow.${s}`)} {counts && <Count n={counts[s]} />}</UIButton>)}
      </div>
      {problem && <div className="flex items-center gap-3"><UIFlashMessage type="error" message={problem} /><UIButton type="button" size="sm" variant="secondary" onClick={reload}>{t("studio.tryAgain")}</UIButton></div>}
      {!got && loading && <div className="grid place-items-center py-16"><UISpinner /></div>}
      {got && !words.length && !loading && (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed border-line p-10 text-center">
          <b className="text-ink">{t(show === "need" && !q ? "studio.desk.everyWordDone" : "studio.desk.noWord")}</b>
          <UIButton type="button" variant="secondary" onClick={() => pick(() => { setQ(""); setBand(""); setShow("all"); })}>{t("studio.clearFilters")}</UIButton>
        </div>
      )}
      <div className={`grid gap-3 sm:grid-cols-2 xl:grid-cols-3 ${loading && got ? "opacity-60" : ""}`}>
        {words.map((w) => {
          const key = keyOf(w);
          return open === key ? (
            <WordEditor key={key} word={w.word} language={w.language} books={w.books} suggested={drafts[key]} saveLabel={t(show === "need" ? "studio.desk.saveNext" : "studio.desk.saveWord")}
              onSave={(patch, ids) => save(w, patch, ids)} onClose={() => setOpen(null)}
              onAudio={async (audio, ids) => {
                const bad = (await saveWord(w.language, w.word, { audio }, ids)).find((r) => !r.ok);
                if (bad) return bad.reason ?? t("studio.error.save");
                changeHere(key, ids, { audio });
              }} />
          ) : <WordLine key={key} word={w.word} language={w.language} books={w.books} suggested={drafts[key]} onOpen={() => setOpen(key)} />;
        })}
      </div>
      {got && <UIPagination page={page} pages={got.pages} disabled={loading} onPage={(n) => { setOpen(null); setPage(n); window.scrollTo?.(0, 0); }} />}
    </div>
  );
}
