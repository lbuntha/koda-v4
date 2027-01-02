/**
 * A new set: what children will do comes first, and decides what is asked next.
 */

import { useState } from "react";
import { Palette, PenLine, Plus, Shapes } from "lucide-react";
import { UIButton, UIModal } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { saveStudioCollection } from "../data/api";
import type { TraceItem } from "../geometry/types";
import { itemFor, parseList } from "./batch";
import { TraceDrafts, blankItem, newDraft } from "./drafts";
import { PicturesImport } from "./PicturesImport";
import type { SetKind } from "./standing";
import { Field, inputCls } from "./ui";

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Ready-made sets: pick one and every item is created with its guide letter. */
const PRESETS: { id: string; list: string; grid: TraceItem["grid"]; language: string }[] = [
  { id: "kmConsonants", list: "ក-អ", grid: "4x3-moeys", language: "km" },
  { id: "kmNumbers", list: "០-៩", grid: "4x3-moeys", language: "km" },
  { id: "enUpper", list: "A-Z", grid: "baseline-4-lines", language: "en" },
  { id: "enLower", list: "a-z", grid: "baseline-4-lines", language: "en" },
  { id: "numbers", list: "0-9", grid: "baseline-4-lines", language: "en" },
];

const KINDS: { id: SetKind; icon: React.ReactNode }[] = [
  { id: "writing", icon: <PenLine /> },
  { id: "drawing", icon: <Shapes /> },
  { id: "colour", icon: <Palette /> },
];

export function NewSet({ taken, onCreated, onImported, onClose }: { /** Names already used: a new set may not repeat one. */ taken: string[]; onCreated(id: string): void; onImported(): void; onClose(): void }) {
  const { t } = useT();
  const [kind, setKind] = useState<SetKind | null>(null);
  return (
    <UIModal isOpen onClose={onClose} title={kind ? t("traceStudio.col.new") : t("traceStudio.newCol.what")} tone="plain">
      {!kind ? (
        <div className={themeSystem.list.group}>
          {KINDS.map((k) => (
            <button key={k.id} type="button" className={themeSystem.list.rowTap} onClick={() => setKind(k.id)}>
              <span className={themeSystem.list.rowIcon} aria-hidden="true">{k.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{t(`traceStudio.newCol.kind.${k.id}`)}</span>
                <span className="block text-sm text-body">{t(`traceStudio.newCol.kindNote.${k.id}`)}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <SetForm kind={kind} taken={taken} onCreated={onCreated} onImported={onImported} onCancel={() => setKind(null)} />
      )}
    </UIModal>
  );
}

/** Its name, and for writing, the letters to start from. */
function SetForm({ kind, taken, onCreated, onImported, onCancel }: { kind: SetKind; taken: string[]; onCreated(id: string): void; onImported(): void; onCancel(): void }) {
  const { t, language } = useT();
  const [name, setName] = useState("");
  const [named, setNamed] = useState(false); // the author typed a name: presets stop filling it in
  const [start, setStart] = useState<string>(kind === "writing" ? "custom" : "empty");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const preset = PRESETS.find((p) => p.id === start);
  const entries = preset ? parseList(preset.list) : start === "custom" ? parseList(custom) : [];

  const pick = (id: string) => {
    setStart(id);
    const p = PRESETS.find((x) => x.id === id);
    if (p && !named) setName(t(`traceStudio.newCol.preset.${p.id}`));
  };

  const clash = name.trim() !== "" && taken.some((x) => x.trim().toLowerCase() === name.trim().toLowerCase());
  const create = async () => {
    if (clash) return;
    setBusy(true);
    setFailed(false);
    try {
      const grid = preset?.grid ?? "4x3-moeys";
      // A set of pictures starts with one empty page, which also says what kind of set it is.
      const blank = (): TraceItem => ({ ...blankItem(uid("t-")), kind: "drawing", script: "latin", grid: "none", ...(kind === "colour" ? { activity: "color" as const, paint: { steps: [] } } : {}) });
      const made = kind === "writing" ? entries.map((e) => newDraft(itemFor(e, uid("t-"), { grid, sensitivity: "balanced" }))) : [newDraft(blank())];
      for (const d of made) TraceDrafts.save(d);
      const c = await saveStudioCollection({
        id: uid("c-"),
        title: name.trim() || t("traceStudio.col.untitled"),
        description: "",
        language: preset?.language ?? (entries.length ? (entries.some((e) => /[\u1780-\u17ff]/.test(e)) ? "km" : "en") : language),
        itemIds: made.map((d) => d.item.id),
        order: 100,
      });
      onCreated(c.id);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const option = (id: string, label: string, sample?: string) => (
    <button
      key={id}
      type="button"
      role="radio"
      aria-checked={start === id}
      onClick={() => pick(id)}
      className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition ${start === id ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200 dark:bg-indigo-950/40 dark:ring-indigo-900" : "border-line bg-surface hover:border-indigo-300"}`}
    >
      <span className="text-sm font-semibold text-ink">{label}</span>
      {sample && (
        <span className="text-xs text-muted" lang="km">
          {sample}
        </span>
      )}
    </button>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void create();
      }}
      className="flex flex-col gap-4"
    >
      <Field label={t("traceStudio.newCol.name")}>
        <input
          id="trace-new-collection-name"
          autoFocus
          className={`${inputCls} text-lg`}
          maxLength={80}
          placeholder={t("traceStudio.newCol.namePlaceholder")}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNamed(e.target.value.trim().length > 0);
          }}
        />
      </Field>
      {kind === "writing" && <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("traceStudio.newCol.startWith")}</span>
        <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
          {PRESETS.map((p) => {
            const list = parseList(p.list);
            return option(p.id, t(`traceStudio.newCol.preset.${p.id}`), `${list.slice(0, 5).join(" ")} … · ${t("traceStudio.col.itemCount", { count: list.length })}`);
          })}
          {option("custom", t("traceStudio.newCol.custom"), t("traceStudio.newCol.customSample"))}
          {option("empty", t("traceStudio.newCol.empty"), t("traceStudio.newCol.emptySample"))}
        </div>
      </div>}
      {start === "custom" && (
        <Field label={t("traceStudio.col.characters")}>
          <input className={`${inputCls} text-lg`} lang="km" value={custom} placeholder="A-Z · 0-9 · ក-អ · cat dog" onChange={(e) => setCustom(e.target.value)} />
        </Field>
      )}
      {clash && <p className="-mt-2 text-sm text-rose-700 dark:text-rose-300">{t("traceStudio.newCol.nameTaken")}</p>}
      {failed && <p className="text-sm text-rose-700 dark:text-rose-300">{t("traceStudio.col.offline")}</p>}
      {kind === "drawing" && <div className="flex flex-col items-start gap-2"><p className="text-sm text-body">{t("traceStudio.newCol.orFile")}</p><PicturesImport onDone={onImported} /></div>}
      <div className="flex flex-wrap items-center gap-2">
        <UIButton type="submit" icon={<Plus className="h-4 w-4" />} isLoading={busy} disabled={clash}>
          {entries.length ? t("traceStudio.newCol.createWith", { count: entries.length }) : t("traceStudio.newCol.create")}
        </UIButton>
        <UIButton type="button" variant="secondary" onClick={onCancel}>
          {t("traceStudio.newCol.back")}
        </UIButton>
      </div>
    </form>
  );
}

