/**
 * The parts every drawing screen is made of — writing a letter, a drawing
 * lesson, colouring, free drawing — so a child learns one screen and knows them
 * all: the way back and the voice in the same corners, Koda saying what to do
 * in the same place, the same round tools and the same crayons.
 */

import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode, type Ref, type RefObject } from "react";
import { ArrowLeft, Brush, Check, Eraser, MoreHorizontal, PaintBucket, Undo2, Volume2, VolumeX } from "lucide-react";
import { UIButton } from "../../components/ui";
import { MyKodaBody } from "../../components/MyKodaBody";
import { stop as stopVoice } from "../../library/voice";
import { useT } from "../../lib/i18n";
import { PreferencesAPI } from "../../lib/preferences";

/** Whether Koda speaks: the same choice as in lessons and Settings. */
export function useVoiceOn(): boolean {
  return useSyncExternalStore(PreferencesAPI.subscribe, () => PreferencesAPI.current().voiceEnabled, () => true);
}

/** A round tool, a finger wide. `on` makes it a switch. */
export function RoundTool({ label, disabled, on, onClick, children }: { label: string; disabled?: boolean; on?: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onClick}
      disabled={disabled}
      className={`grid size-11 shrink-0 place-items-center rounded-full ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-40 [&>svg]:size-5 ${
        on ? "bg-indigo-600 text-white ring-indigo-600" : "bg-surface text-body ring-line hover:text-ink hover:ring-indigo-300"
      }`}
    >
      {children}
    </button>
  );
}

function VoiceSwitch() {
  const { t } = useT();
  const on = useVoiceOn();
  return (
    <RoundTool
      label={t(on ? "round.voiceOff" : "round.voiceOn")}
      onClick={() => {
        if (on) stopVoice();
        PreferencesAPI.update({ voiceEnabled: !on });
      }}
    >
      {on ? <Volume2 /> : <VolumeX />}
    </RoundTool>
  );
}

/** The way back, what is open, where the child is in it, and the voice. */
export function DrawHeader({
  title,
  lang,
  steps,
  at = 0,
  allDone = false,
  beside,
  backDisabled,
  onBack,
  children,
}: {
  title: string;
  lang?: string;
  /** The names of the steps; the bar under the title shows how far along `at` is. */
  steps?: readonly string[];
  at?: number;
  allDone?: boolean;
  /** Next to the title: a badge, coins, "listen". */
  beside?: ReactNode;
  backDisabled?: boolean;
  onBack(): void;
  /** More buttons, before the voice. */
  children?: ReactNode;
}) {
  const { t } = useT();
  return (
    <header className="flex items-center gap-2 @lg:gap-3">
      <RoundTool label={t("trace.action.backToList")} onClick={onBack} disabled={backDisabled}>
        <ArrowLeft />
      </RoundTool>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="truncate text-lg font-bold leading-tight text-ink @lg:text-xl" lang={lang}>
            {title}
          </h1>
          {beside}
        </div>
        {steps && (
          <div className="flex flex-col gap-1" role="group" aria-label={t("trace.stepProgress", { n: at + 1, total: steps.length })}>
            <div className="flex gap-1">
              {steps.map((s, i) => (
                <span key={s} title={s} className={`h-1.5 flex-1 rounded-full ${allDone || i < at ? "bg-emerald-500" : i === at ? "bg-indigo-600" : "bg-line"}`} />
              ))}
            </div>
            <span className="text-xs font-semibold text-body">
              {at + 1}/{steps.length} · {steps[Math.max(0, at)]}
            </span>
          </div>
        )}
      </div>
      {children}
      <VoiceSwitch />
    </header>
  );
}

/** Koda says what to do now. */
export function DrawHint({ words, how, count, onListen, picture, children, below, className = "" }: {
  words: ReactNode;
  /** How to do it, in smaller words under the first line. */
  how?: ReactNode;
  /** "2/5", which part this is. */
  count?: string;
  onListen?(): void;
  /** A small picture of what is being drawn, or the crayon to use. */
  picture?: ReactNode;
  children?: ReactNode;
  below?: ReactNode;
  className?: string;
}) {
  const { t } = useT();
  const voiceOn = useVoiceOn();
  return (
    <div className={`relative flex w-full flex-col gap-1 rounded-2xl bg-surface px-3 py-1.5 ring-1 ring-line ${className}`}>
      <div className="flex min-h-14 items-center gap-2">
        <span className="draw-extra shrink-0">
          <MyKodaBody size={52} />
        </span>
        <p aria-live="polite" className="min-w-0 flex-1 font-bold leading-snug text-ink">
          {count && <span className="mr-2 text-indigo-600 dark:text-indigo-300">{count}</span>}
          {words}
          {how && <span className="draw-extra mt-0.5 block text-sm font-medium leading-snug text-body">{how}</span>}
        </p>
        {picture}
        {onListen && voiceOn && (
          <button type="button" aria-label={t("trace.action.listen")} title={t("trace.action.listen")} onClick={onListen} className="grid size-11 shrink-0 place-items-center rounded-full text-indigo-600 hover:bg-surface-muted dark:text-indigo-300">
            <Volume2 className="size-5" />
          </button>
        )}
        {children}
      </div>
      {below}
    </div>
  );
}

export interface Crayon {
  id: string;
  hex: string;
  label: string;
}

/** The crayons: one row to swipe on a phone (a fade at the edge says there is more), rows that wrap on a larger screen. */
export function Crayons({ crayons, value, big, onPick, rowRef, children }: { crayons: readonly Crayon[]; value: string | null; big?: boolean; onPick(id: string): void; rowRef?: Ref<HTMLDivElement>; children?: ReactNode }) {
  const { t } = useT();
  return (
    <div
      ref={rowRef}
      className="flex gap-2 overflow-x-auto px-1.5 py-1.5 [mask-image:linear-gradient(to_right,black_88%,transparent)] [scrollbar-width:none] @lg:flex-wrap @lg:justify-center @lg:gap-1.5 @lg:overflow-visible @lg:[mask-image:none] [@media(orientation:landscape)_and_(max-height:540px)]:!flex-nowrap [@media(orientation:landscape)_and_(max-height:540px)]:!justify-start [@media(orientation:landscape)_and_(max-height:540px)]:!overflow-x-auto"
      role="radiogroup"
      aria-label={t("paint.crayons")}
    >
      {crayons.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={value === c.id}
          aria-label={c.label}
          title={c.label}
          data-crayon={c.id}
          onClick={() => onPick(c.id)}
          className={`${big ? "size-11" : "size-9"} shrink-0 rounded-full shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${value === c.id ? "scale-110 ring-[3px] ring-indigo-500 ring-offset-2 ring-offset-surface" : "ring-1 ring-black/10 hover:scale-105"}`}
          style={{ background: c.hex }}
        />
      ))}
      {children}
    </div>
  );
}

export type DrawTool = "brush" | "fill" | "eraser";
const TOOLS = [
  ["brush", "B", Brush],
  ["fill", "F", PaintBucket],
  ["eraser", "E", Eraser],
] as const;

/** Brush, fill, eraser: one switch. */
export function ToolSwitch({ value, fill = true, onChange }: { value: DrawTool; fill?: boolean; onChange(tool: DrawTool): void }) {
  const { t } = useT();
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface-muted p-0.5" role="radiogroup" aria-label={t("paint.tools")}>
      {TOOLS.filter(([id]) => id !== "fill" || fill).map(([id, key, Icon]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          aria-label={t(`paint.${id}`)}
          title={`${t(`paint.${id}`)} (${key})`}
          onClick={() => onChange(id)}
          className={`grid size-10 place-items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${value === id ? "bg-indigo-600 text-white shadow-sm" : "text-body hover:bg-surface hover:text-ink"}`}
        >
          <Icon className="size-[18px]" />
        </button>
      ))}
    </div>
  );
}

/** The height this page leaves for drawing: from where the stage starts to the bottom of the screen. */
function useRoom(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const top = Math.min(220, Math.max(0, el.getBoundingClientRect().top + window.scrollY));
      el.style.setProperty("--room", `${Math.max(300, window.innerHeight - top - 12)}px`);
    };
    measure();
    // The app takes its own bars away once a drawing is open, which moves the desk up.
    const settled = [50, 400].map((ms) => window.setTimeout(measure, ms));
    window.addEventListener("resize", measure);
    return () => {
      settled.forEach(window.clearTimeout);
      window.removeEventListener("resize", measure);
    };
  }, [ref]);
}

/** The desk every drawing screen sits on. Each piece has its own place and keeps it from the first step to the last. */
export function DrawStage({ header, hint, parts, paper, tools, children }: { header?: ReactNode; hint?: ReactNode; parts?: ReactNode; paper: ReactNode; tools: ReactNode; /** Windows that open over the desk. */ children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useRoom(ref);
  return (
    <div className="@container w-full">
      <div ref={ref} className="draw-stage">
        {header && <div className="[grid-area:head]">{header}</div>}
        {hint && <div className="min-w-0 [grid-area:say]">{hint}</div>}
        {parts && <div className="min-w-0 [grid-area:parts]">{parts}</div>}
        <div className="draw-paper">{paper}</div>
        <div className="flex min-w-0 flex-col gap-2.5 pb-[env(safe-area-inset-bottom)] [grid-area:tools]">{tools}</div>
      </div>
      {children}
    </div>
  );
}

/** The paper, as large as its place allows. `ratio` is width over height; `row` is a line of three squares, one square on a phone. */
export function FitBox({ ratio = 1, row, children }: { ratio?: number; row?: boolean; children: ReactNode }) {
  return (
    <div className="draw-fit">
      <div className="absolute inset-0 grid items-start justify-items-center">
        <div
          className={`relative ${row ? "aspect-square w-[min(100%,24rem)] @min-[36rem]:aspect-[3/1] @min-[36rem]:w-full" : ""}`}
          style={row ? undefined : { width: `min(100cqw, ${100 * ratio}cqh)`, aspectRatio: ratio }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** The tray the tools lie in. */
export function Dock({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 rounded-3xl bg-surface p-2 ring-1 ring-line">{children}</div>;
}

/** One tool: a picture and a word, a finger wide. */
export function DockButton({ icon, label, on, disabled, onClick }: { icon: ReactNode; label: string; on?: boolean; disabled?: boolean; onClick(): void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-center text-xs font-semibold leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-35 [&>svg]:size-6 [&>svg]:shrink-0 ${
        on ? "bg-indigo-600 text-white" : "text-body hover:bg-surface-muted hover:text-ink [&>svg]:text-indigo-600 dark:[&>svg]:text-indigo-300"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

/** Brush sizes as dots: the bigger the dot, the wider the line. */
export function SizeDots<T extends string | number>({ sizes, value, onChange }: { sizes: readonly { id: T; width: number; label: string }[]; value: T; onChange(id: T): void }) {
  const { t } = useT();
  return (
    <div className="flex shrink-0 items-center gap-0.5 self-center rounded-full bg-surface-muted p-0.5" role="radiogroup" aria-label={t("paint.size")}>
      {sizes.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={value === s.id} aria-label={s.label} title={s.label} onClick={() => onChange(s.id)} className={`grid size-10 place-items-center rounded-full transition ${value === s.id ? "bg-surface shadow-sm ring-1 ring-line" : ""}`}>
          <span className="rounded-full bg-ink" style={{ width: 4 + s.width / 4, height: 4 + s.width / 4 }} />
        </button>
      ))}
    </div>
  );
}

/** Colouring, the same everywhere: crayons, brush · fill · eraser, undo, more, and Done. */
export function PaintDock({ crayons, tool, fill, onTool, sizes, canUndo, onUndo, onMore, done }: {
  crayons: ReactNode;
  tool: DrawTool;
  fill?: boolean;
  onTool(tool: DrawTool): void;
  sizes: ReactNode;
  canUndo: boolean;
  onUndo(): void;
  onMore(): void;
  done: { label: string; ready?: boolean; disabled: boolean; onClick(): void };
}) {
  const { t } = useT();
  return (
    <Dock>
      {crayons}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <ToolSwitch value={tool} fill={fill} onChange={onTool} />
        {/* Wrapped, because a button's own display style would win over "hidden" */}
        <span className="hidden @3xl:block">{sizes}</span>
        <RoundTool label={t("paint.undo")} onClick={onUndo} disabled={!canUndo}>
          <Undo2 />
        </RoundTool>
        <RoundTool label={t("paint.more")} onClick={onMore}>
          <MoreHorizontal />
        </RoundTool>
        <UIButton icon={<Check />} disabled={done.disabled} onClick={done.onClick} className={`min-w-28 flex-1 ${done.ready ? "ring-4 ring-emerald-300 motion-safe:animate-pulse dark:ring-emerald-700" : ""}`}>
          {done.label}
        </UIButton>
      </div>
    </Dock>
  );
}
