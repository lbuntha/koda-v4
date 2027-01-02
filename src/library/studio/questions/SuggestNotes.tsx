import { useState } from "react";
import { Sparkles } from "lucide-react";
import type { WordNote } from "../../data/passage";
import { core } from "../../data/text";
import { requestAiWordNotes } from "../../api";
import { UIButton } from "../../../components/ui";
import { libraryDefault, providerOf } from "../drafters";
import { KHMER, type Draft } from "./shared";
import { useT } from "../../../lib/i18n";

/** Every distinct word in the story, as it is keyed: Khmer as written, English in lower case. */
function storyWordList(draft: Draft): string[] {
  const km = draft.language === "km";
  return [...new Set(draft.sentences.flatMap((s) => s.words.map((w) => (km ? core(w) : core(w).toLowerCase())).filter(Boolean)))];
}

/** How words are read, and their opposites, offered by AI. A person ticks the ones to keep; nothing written is replaced. */
export function SuggestNotes({ draft, onUse }: { draft: Draft; onUse(notes: Record<string, WordNote>): void }) {
  const { t } = useT();
  const km = draft.language === "km";
  const provider = providerOf(libraryDefault());
  const notes = draft.wordNotes ?? {};
  const words = storyWordList(draft);
  const font = km ? KHMER : "";
  const [asking, setAsking] = useState(false);
  const [aiError, setAiError] = useState("");
  const [offered, setOffered] = useState<Array<{ word: string; reading?: string; opposite?: string; use: boolean }> | null>(null);
  const suggest = async () => {
    setAsking(true);
    setAiError("");
    setOffered(null);
    try {
      const gaps = Object.entries(notes).filter(([, n]) => !n.reading || !n.opposite).map(([w]) => w);
      const made = await requestAiWordNotes({ provider, language: draft.language, band: draft.band, sentences: draft.sentences.map((s) => s.text), words: gaps, have: Object.keys(notes) });
      // Only what is new: a story word, and a part the author has not written.
      const fresh = made.flatMap((n) => {
        const word = km ? n.word : n.word.toLowerCase();
        if (!words.includes(word)) return [];
        const had = notes[word] ?? {};
        const reading = had.reading ? undefined : n.reading;
        const opposite = had.opposite ? undefined : n.opposite;
        return reading || opposite ? [{ word, reading, opposite, use: true }] : [];
      });
      if (fresh.length) setOffered(fresh);
      else setAiError(t("studio.notes.aiNothing"));
    } catch (error) {
      setAiError(error instanceof Error ? error.message : t("studio.notes.aiFailed"));
    } finally {
      setAsking(false);
    }
  };
  const useOffered = () => {
    const next = { ...notes };
    for (const o of offered ?? []) {
      if (!o.use) continue;
      const had = next[o.word] ?? {};
      next[o.word] = { ...had, ...(o.reading && !had.reading ? { reading: o.reading } : {}), ...(o.opposite && !had.opposite ? { opposite: o.opposite } : {}) };
    }
    onUse(next);
    setOffered(null);
  };

  return (
    <div className="grid gap-2">
      <div><UIButton type="button" size="sm" variant="secondary" icon={<Sparkles aria-hidden="true" />} isLoading={asking} disabled={asking || !words.length} onClick={() => void suggest()}>{t("studio.desk.suggestReadings")}</UIButton></div>
        {aiError && <p role="status" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{aiError}</p>}
        {offered && (
          <div className="grid gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-800 dark:bg-indigo-950/50">
            <p className="text-sm font-extrabold text-ink">{t("studio.notes.aiTitle")}</p>
            <p className="text-xs text-muted">{t("studio.notes.aiCheck")}</p>
            {offered.map((o, i) => (
              <label key={o.word} className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl px-2 py-1.5 text-ink hover:bg-white/60 dark:hover:bg-indigo-900/40 ${font}`}>
                <input type="checkbox" className="h-4 w-4 self-center accent-indigo-600" checked={o.use}
                  onChange={(e) => setOffered(offered.map((x, j) => (j === i ? { ...x, use: e.target.checked } : x)))} />
                <b className="text-lg">{o.word}</b>
                {o.reading && <span className="text-sm"><span className="text-muted">{t("studio.notes.reading")}:</span> <b>{o.reading}</b></span>}
                {o.opposite && <span className="text-sm"><span className="text-muted">{t("studio.notes.opposite")}:</span> <b>{o.opposite}</b></span>}
              </label>
            ))}
            <div className="flex flex-wrap gap-2">
              <UIButton type="button" variant="primary" size="sm" disabled={!offered.some((o) => o.use)} onClick={useOffered}>{t("studio.notes.aiUse")}</UIButton>
              <UIButton type="button" variant="ghost" size="sm" onClick={() => setOffered(null)}>{t("studio.notes.aiDismiss")}</UIButton>
            </div>
          </div>
        )}
    </div>
  );
}
