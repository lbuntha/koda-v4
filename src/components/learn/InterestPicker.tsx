import { useEffect, useId, useRef, useState } from "react";
import { Check, Pencil, Volume2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { INTERESTS, saveInterests, useInterests, type Interest } from "../../lib/interests";
import { themeSystem } from "../../lib/themeSystem";
import { isVoiceEnabled, speakKhmer, speakWebSpeech } from "../../utils/audio";
import type { SvgAssetId } from "../../assets/svg";
import { UIButton, UIArtIcon } from "../ui";

const pictures: Record<Exclude<Interest, "numbers">, SvgAssetId> = {
  animals: "critter-bun-trail-bunny",
  nature: "sund-flower",
  food: "apple",
  drawing: "kit-palette",
  shapes: "cube",
  family: "kit-family",
  places: "kit-globe",
};

function InterestArt({ topic, className }: { topic: Interest; className: string }) {
  const id = useId();
  if (topic !== "numbers") return <UIArtIcon id={pictures[topic]} className={className} />;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#a78bfa" /><stop offset="1" stopColor="#6536d5" />
        </linearGradient>
      </defs>
      <rect x="5" y="10" width="54" height="48" rx="14" fill="#452693" />
      <rect x="5" y="6" width="54" height="48" rx="14" fill={`url(#${id})`} />
      <path d="M15 25l7-6v22m11-16c1-9 16-8 15 1 0 5-9 9-15 15h16"
        fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function readInterest(text: string, language: string) {
  if (!isVoiceEnabled()) return;
  if (language === "km") speakKhmer(text);
  else speakWebSpeech(text);
}

export function InterestPicker({ learner, young = false, onContinue }: {
  learner: string;
  young?: boolean;
  onContinue?(): void;
}) {
  const { t, language } = useT();
  const saved = useInterests(learner);
  const [draft, setDraft] = useState<Interest[] | null>(null);
  const selected = draft ?? saved ?? [];
  const editor = useRef<HTMLDivElement>(null);
  const editing = draft !== null;
  useEffect(() => {
    if (editing && !onContinue) editor.current?.scrollIntoView?.({ block: "start" });
  }, [editing, onContinue]);
  const prompt = t("routine.interests");
  const title = t("routine.editInterests");
  const onboarding = Boolean(onContinue);

  if (!onboarding && !draft) return (
    <button type="button" onClick={() => setDraft(saved ?? [])} aria-label={title}
      className={themeSystem.card("default") + " flex w-full cursor-pointer items-center gap-3 p-4 text-left hover:border-violet-400"}>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-extrabold text-ink">{title}</span>
        {selected.length ? (
          <span className="mt-2 flex flex-wrap gap-2">
            {selected.map(id => <span key={id} className="inline-flex items-center gap-1 rounded-xl bg-surface-muted px-2 py-1 font-semibold text-ink">
              <InterestArt topic={id} className={young ? "size-9" : "size-6"} />{t(`topics.name.${id}`)}
            </span>)}
          </span>
        ) : <span className="block text-sm text-muted">{prompt}</span>}
      </span>
      <Pencil aria-hidden className="size-5 shrink-0 text-muted" />
    </button>
  );

  return (
    <div ref={editor} className={themeSystem.card("default") + " w-full scroll-mt-2 space-y-3 p-4"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
        <span aria-live="polite" className="ml-auto font-bold text-muted">{selected.length} / 5</span>
        {isVoiceEnabled() && <button type="button" aria-label={t("round.readAloud")} onClick={() => readInterest(prompt, language)}
          className="grid size-11 place-items-center rounded-full bg-surface-muted text-ink"><Volume2 aria-hidden /></button>}
      </div>
      <fieldset>
        <legend className="mb-3 text-left font-semibold text-ink">{prompt}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {INTERESTS.map(id => {
            const active = selected.includes(id);
            const label = t(`topics.name.${id}`);
            return (
              <button key={id} type="button" aria-pressed={active} disabled={!active && selected.length >= 5}
                className={`relative flex min-h-12 items-center justify-center gap-1 rounded-2xl border-2 p-2 font-bold text-ink disabled:opacity-45 ${young ? "min-h-16 sm:flex-col" : "sm:flex-col"} ${active ? "border-violet-500 bg-violet-100 dark:bg-violet-900" : "border-line bg-surface hover:border-violet-300"}`}
                onClick={() => {
                  setDraft(active ? selected.filter(item => item !== id) : [...selected, id]);
                  if (!active && young) readInterest(label, language);
                }}>
                <InterestArt topic={id} className={young ? "size-9 sm:size-11" : "size-8"} />
                {label}
                {active && <Check aria-hidden className="absolute right-1 top-1 size-4 rounded-full bg-violet-600 text-white" />}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 rounded-xl bg-surface py-1">
        <UIButton variant="secondary" onClick={() => onContinue ? onContinue() : setDraft(null)}>
          {t(onboarding ? "routine.skip" : "common.cancel")}
        </UIButton>
        <UIButton variant="primary" disabled={onboarding && !selected.length} onClick={() => {
          saveInterests(learner, selected);
          setDraft(null);
          onContinue?.();
        }}>{t("skillCard.done")}</UIButton>
      </div>
    </div>
  );
}
