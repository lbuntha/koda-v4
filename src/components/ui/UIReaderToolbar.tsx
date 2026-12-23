import React, { useState } from "react";
import { ChevronsRight, Pause, Volume2, X } from "lucide-react";
import { useT } from "../../lib/i18n";
import { UIArtIcon } from "./UIArtIcon";

export interface UIReaderToolbarProps {
  onBack(): void;
  smallerDisabled?: boolean;
  largerDisabled?: boolean;
  onSmallerText(): void;
  onLargerText(): void;
  audio?: { playing: boolean; onToggle(): void; disabled?: boolean; disabledTitle?: string; retryTitle?: string };
  /** Turn to the next page by itself when a page's recording ends. */
  autoTurn?: { on: boolean; onToggle(): void };
  dark: boolean;
  onToggleDark(): void;
  backLabel?: string;
  className?: string;
  children?: React.ReactNode;
  /** For a book held up in a scene: one close button on the right, and letter size and night page behind "Aa". */
  asCard?: boolean;
}

/**
 * One quiet control: no border, no pushed-button edge, a soft fill on hover.
 *
 * The reader's controls sit around a page of a book, and a row of chunky
 * bordered buttons pulled the eye off the page and onto the chrome. They are
 * grouped in one pill instead, so they read as a single tool, and each keeps a
 * 44px target for a finger.
 */
const tool = "grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-full text-ink transition-[background-color,color,transform] duration-150 hover:bg-surface-muted active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:active:scale-100 motion-reduce:transition-none [&>svg]:h-[1.15rem] [&>svg]:w-[1.15rem]";

export function UIReaderBackButton({ onBack, label, ariaLabel }: { onBack(): void; label?: string; ariaLabel: string }) {
  const { t } = useT();
  return (
    <button type="button" onClick={onBack} aria-label={label ?? ariaLabel} className={`-ml-2 inline-flex h-11 min-w-0 items-center gap-1.5 rounded-full px-2.5 text-sm font-bold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:pr-4 ${label ? "" : "shrink-0"}`}>
      <UIArtIcon id="kit-reader-back" className="h-6 w-6 sm:h-7 sm:w-7" />
      <span className={label ? "min-w-0 text-left leading-tight [overflow-wrap:anywhere]" : "hidden sm:inline"}>{label ?? t("reader.back")}</span>
    </button>
  );
}

/** Shared reader controls: one mobile-safe toolbar for books and other readers. */
export const UIReaderToolbar: React.FC<UIReaderToolbarProps> = ({
  onBack,
  smallerDisabled = false,
  largerDisabled = false,
  onSmallerText,
  onLargerText,
  audio,
  autoTurn,
  dark,
  onToggleDark,
  backLabel,
  className = "",
  children,
  asCard = false,
}) => {
  const { t } = useT();
  const [looks, setLooks] = useState(false);
  const letters = (
    <div role="group" aria-label={t("reader.textSize")} className="flex items-center">
      <button type="button" onClick={onSmallerText} disabled={smallerDisabled} aria-label={t("reader.smaller")} title={t("reader.smaller")} className={tool}>
        <UIArtIcon id="kit-reader-small-text" className="h-7 w-7" />
      </button>
      <button type="button" onClick={onLargerText} disabled={largerDisabled} aria-label={t("reader.larger")} title={t("reader.larger")} className={tool}>
        <UIArtIcon id="kit-reader-large-text" className="h-7 w-7" />
      </button>
    </div>
  );
  const listen = audio && (
    <button
      type="button"
      onClick={audio.onToggle}
      disabled={audio.disabled}
      aria-label={audio.playing ? t("reader.stop") : t("reader.play")}
      title={audio.disabled ? audio.disabledTitle ?? t("reader.preparingAudio") : audio.retryTitle ?? (audio.playing ? t("reader.stop") : t("reader.play"))}
      aria-pressed={audio.playing}
      className={`${tool} ${audio.playing ? "!bg-indigo-600 !text-white" : ""}`}
    >
      {audio.playing ? <Pause aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
    </button>
  );
  const byItself = autoTurn && (
    <button
      type="button"
      onClick={autoTurn.onToggle}
      aria-pressed={autoTurn.on}
      aria-label={t("reader.autoTurn")}
      title={autoTurn.on ? t("reader.autoTurnOn") : t("reader.autoTurnOff")}
      className={`${tool} ${autoTurn.on ? "!bg-indigo-100 !text-indigo-700 dark:!bg-indigo-950 dark:!text-indigo-200" : "text-muted"}`}
    >
      <ChevronsRight aria-hidden="true" />
    </button>
  );
  const night = (
    <button type="button" onClick={onToggleDark} aria-label={dark ? t("reader.lightMode") : t("reader.darkMode")} aria-pressed={dark} title={dark ? t("reader.lightMode") : t("reader.darkMode")} className={tool}>
      <UIArtIcon id={dark ? "kit-reader-light-mode" : "kit-reader-dark-mode"} className="h-7 w-7" />
    </button>
  );
  if (asCard) {
    const round = `${tool} !h-11 !w-11 bg-surface-muted`;
    return (
      <div className={`relative flex items-center justify-between gap-2 p-1.5 ${className}`}>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setLooks(!looks)} aria-expanded={looks} aria-label={t("reader.look")} title={t("reader.look")} className={`${round} text-base font-bold`}>Aa</button>
          {listen}
          {children}
        </div>
        <button type="button" onClick={onBack} aria-label={backLabel ?? t("reader.closeBook")} title={backLabel ?? t("reader.closeBook")} className={`${round} [&>svg]:!h-6 [&>svg]:!w-6`}>
          <X aria-hidden="true" strokeWidth={2.6} />
        </button>
        {looks && (
          <>
            <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => setLooks(false)} className="fixed inset-0 z-20 cursor-default" />
            <div className="absolute left-1.5 top-full z-30 flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-xl">
              {letters}
              {byItself}
              {night}
            </div>
          </>
        )}
      </div>
    );
  }
  return (
  <div className={`mobile-reader-toolbar ${className}`}>
    <div className="mobile-reader-toolbar-row flex items-center justify-between gap-2 py-1">
      <UIReaderBackButton onBack={onBack} label={backLabel} ariaLabel={t("reader.backToBook")} />
      <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface-muted/60 p-0.5 dark:bg-surface-muted/50">
        {letters}
        <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-line" />
        {listen}
        {byItself}
        {night}
        {children}
      </div>
    </div>
  </div>
  );
};
