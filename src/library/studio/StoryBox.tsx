import { useState } from "react";
import { Sparkles } from "lucide-react";
import { requestAiStory } from "../api";
import { LEVELS, type Band, type Language } from "../data/passage";
import { baseOf, withStoryPictures } from "../draft";
import { PICTURE_KEYS } from "../Picture";
import { saveDraft } from "../api";
import { UIButton, UIFlashMessage, UIInput, UIModal, UISelect, UITextarea } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { fontOf, useGrade } from "./desk";
import { PROVIDERS, libraryDefault, providerName, providerOf, type Source } from "./drafters";

/** Which AI writes, in one small box. "No AI" is offered only where something can be drafted without one. */
export function DrafterSelect({ source, onSource, offline = false }: { source: Source; onSource(s: Source): void; offline?: boolean }) {
  const { t } = useT();
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      {t("studio.desk.aiBy")}
      <UISelect className="!w-auto" value={source} onChange={(e) => onSource(e.target.value as Source)}>
        {PROVIDERS.filter((p) => offline || p.id !== "offline").map((p) => <option key={p.id} value={p.id}>{providerName(p)}</option>)}
      </UISelect>
    </label>
  );
}

/** The story in one box, and an AI that can write or revise it. What it writes lands in the box to be read first. */
export function StoryText({ language, band, text, onText, onTitle, aiFirst = false }: {
  language: Language; band: Band; text: string; onText(s: string): void; onTitle?(s: string): void; aiFirst?: boolean;
}) {
  const { t } = useT();
  const [source, setSource] = useState<Source>(() => { const d = libraryDefault(); return d === "offline" ? "gemini" : d; });
  const [asking, setAsking] = useState(aiFirst);
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [was, setWas] = useState<string | null>(null);
  const has = Boolean(text.trim());
  const write = async () => {
    setBusy(true);
    setProblem("");
    try {
      const got = await requestAiStory({ provider: providerOf(source), language, band, idea: idea.trim(), story: text.trim() || undefined });
      setWas(text);
      onText(got.story);
      if (got.title) onTitle?.(got.title);
      setIdea("");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t("studio.error.storyWriterFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-3">
      {asking ? (
        <div className="grid gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-800 dark:bg-indigo-950/50">
          <label className="grid gap-1 text-sm font-semibold text-ink">{t(has ? "studio.desk.howToChange" : "studio.desk.theIdea")}
            <UITextarea rows={2} className={fontOf(language)} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder={t(has ? "studio.storyAi.revisePlaceholder" : language === "km" ? "studio.storyAi.placeholderKm" : "studio.storyAi.placeholder")} /></label>
          <div className="flex flex-wrap items-center gap-3">
            <UIButton type="button" size="sm" icon={<Sparkles aria-hidden="true" />} isLoading={busy} disabled={busy || (!has && !idea.trim())} onClick={() => void write()}>{t(has ? "studio.desk.changeIt" : "studio.desk.writeIt")}</UIButton>
            <DrafterSelect source={source} onSource={setSource} />
          </div>
        </div>
      ) : <div><UIButton type="button" size="sm" variant="secondary" icon={<Sparkles aria-hidden="true" />} onClick={() => setAsking(true)}>{t("studio.storyAi.open")}</UIButton></div>}
      {problem && <UIFlashMessage type="error" message={problem} />}
      {(has || !aiFirst) && (
        <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.desk.theStory")}
          <UITextarea rows={10} lang={language} className={language === "km" ? `${fontOf(language)} text-lg leading-loose` : ""} value={text} onChange={(e) => onText(e.target.value)} placeholder={t(language === "km" ? "studio.field.storyHintKm" : "studio.field.storyHint")} />
        </label>
      )}
      {was !== null && was !== text && <div><UIButton type="button" size="sm" variant="ghost" onClick={() => { onText(was); setWas(null); }}>{t("studio.desk.undo")}</UIButton></div>}
    </div>
  );
}

const WAYS = ["paste", "ai", "empty"] as const;
type Way = (typeof WAYS)[number];

const fresh = (title: string) => {
  const words = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48).replace(/-+$/, "");
  return words || `book-${Date.now().toString(36)}`;
};

/** A new book: how to start, then only what cannot be guessed. Typing is kept on this device until the book is made. */
export function NewBook({ account, band: first = "A", onClose, onMade }: { account?: string; band?: Band; onClose(): void; onMade(id: string): void }) {
  const { t } = useT();
  const grade = useGrade();
  const key = account ? `koda-studio-recovery:${account}:new` : null;
  const [kept] = useState(() => {
    try { return (JSON.parse((key && localStorage.getItem(key)) || "null") as { input?: { title?: string; language?: Language; band?: Band; text?: string } } | null)?.input; } catch { return undefined; }
  });
  const [way, setWay] = useState<Way | null>(kept?.text?.trim() ? "paste" : null);
  const [input, setInput] = useState({ title: kept?.title ?? "", language: kept?.language ?? ("en" as Language), band: kept?.band && LEVELS.includes(kept.band) ? kept.band : first, text: kept?.text ?? "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const set = (patch: Partial<typeof input>) => {
    const next = { ...input, ...patch };
    setInput(next);
    try { if (key) localStorage.setItem(key, JSON.stringify({ input: next, dirty: true })); } catch { /* typing it again is the worst case */ }
  };
  const ready = input.title.trim() && (way === "empty" || input.text.trim());
  const make = async () => {
    setBusy(true);
    setProblem("");
    const draft = withStoryPictures(baseOf({ ...input, id: "", category: "", text: way === "empty" ? "" : input.text }), PICTURE_KEYS);
    const { id: _none, ...passage } = draft;
    let id = fresh(input.title);
    try {
      for (let tries = 0; ; tries++) {
        try {
          await saveDraft(id, passage, input.language !== "km", undefined, -1);
          break;
        } catch (e) {
          // Another book has this name already: the address gets an ending of its own.
          if (tries || (e as { code?: string }).code !== "draft_conflict") throw e;
          id = `${id}-${Date.now().toString(36)}`;
        }
      }
      try { if (key) localStorage.removeItem(key); } catch { /* it is offered again next time */ }
      onMade(id);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t("studio.error.save"));
      setBusy(false);
    }
  };
  return (
    <UIModal isOpen onClose={onClose} title={way ? t(`studio.desk.way.${way}`) : t("studio.desk.howStart")} maxWidth="max-w-2xl" tone="plain"
      footer={way ? <><UIButton type="button" variant="secondary" onClick={() => setWay(null)}>{t("reader.back")}</UIButton><UIButton type="button" isLoading={busy} disabled={!ready || busy} onClick={() => void make()}>{t("studio.desk.makeBook")}</UIButton></> : undefined}>
      {!way ? (
        <div className="grid gap-2">
          {WAYS.map((w) => (
            <button key={w} type="button" onClick={() => setWay(w)} className="grid gap-0.5 rounded-2xl border border-line bg-surface p-4 text-left hover:border-indigo-400">
              <b className="text-ink">{t(`studio.desk.way.${w}`)}</b><span className="text-sm text-muted">{t(`studio.desk.wayNote.${w}`)}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid gap-4">
          {kept?.text?.trim() && <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{t("studio.desk.keptTyping")}</p>}
          <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.field.title")}<UIInput className={fontOf(input.language)} value={input.title} onChange={(e) => set({ title: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.col.language")}
              <UISelect value={input.language} onChange={(e) => set({ language: e.target.value as Language })}><option value="en">English</option><option value="km">ភាសាខ្មែរ</option></UISelect></label>
            <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.desk.grade")}
              <UISelect value={input.band} onChange={(e) => set({ band: e.target.value as Band })}>{LEVELS.map((b) => <option key={b} value={b}>{grade(b)}</option>)}</UISelect></label>
          </div>
          {way !== "empty" && <StoryText language={input.language} band={input.band} text={input.text} onText={(text) => set({ text })} onTitle={(title) => { if (!input.title.trim()) setInput((i) => ({ ...i, title })); }} aiFirst={way === "ai"} />}
          <p className="text-sm text-muted">{t("studio.desk.fromGrade")}</p>
          {problem && <UIFlashMessage type="error" message={problem} />}
        </div>
      )}
    </UIModal>
  );
}
