import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Maximize2, Minimize2 } from "lucide-react";
import { useT } from "../lib/i18n";
import { UIButton } from "../components/ui";
import { canGoFullscreen, enterWorldFullscreen, exitWorldFullscreen, useWorldFullscreen } from "./worldFullscreen";

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * The frame every Koda World place draws in: the whole screen, over the app's
 * bars (as a lesson's full-screen stage, under every popup), a header with
 * Back, the title and full screen, and a soft fade in and out between places.
 */
export function WorldScreen({ title, hideTitle = false, onBack, backLabel, action, tint, testId, children }: {
  title: string;
  /** Keep the title for screen readers only: the scene speaks for itself. */
  hideTitle?: boolean;
  onBack(): void;
  backLabel: string;
  /** A button on the right of the header (Go outside). */
  action?: ReactNode;
  /** The colour the screen fades from and to. */
  tint: string;
  testId: string;
  children(leave: (then: () => void) => void): ReactNode;
}) {
  const { t } = useT();
  const full = useWorldFullscreen();
  const [veil, setVeil] = useState(!reduced());
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!veil) return;
    const frame = requestAnimationFrame(() => setVeil(false));
    return () => cancelAnimationFrame(frame);
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => {
    if (leaving.current) clearTimeout(leaving.current);
  }, []);

  /** Fade the place out, then go on (through a door, into a portal). */
  const leave = useCallback((then: () => void) => {
    if (reduced()) return then();
    setVeil(true);
    leaving.current = setTimeout(then, 380);
  }, []);

  return (
    <div className="fixed inset-0 z-[45] flex h-[100dvh] w-screen flex-col bg-violet-50" data-testid={testId}>
      {/* The scene fills the screen; the header floats over it as small chips. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3" style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}>
        <UIButton variant="secondary" size="sm" icon={<ArrowLeft aria-hidden />} aria-label={backLabel} onClick={onBack} className="pointer-events-auto koda-glass rounded-full">
          <span className="hidden sm:inline">{backLabel}</span>
        </UIButton>
        <h1 className={hideTitle ? "sr-only" : "koda-glass min-w-0 truncate rounded-full px-4 py-1.5 text-center text-base font-black text-ink"}>{title}</h1>
        <div className="pointer-events-auto flex items-center gap-1.5">
          {action}
          {canGoFullscreen() && (
            <UIButton variant="secondary" size="icon" icon={full ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
              aria-label={full ? t("round.exitFullscreen") : t("round.fullscreen")}
              className="koda-glass rounded-full"
              onClick={() => (full ? exitWorldFullscreen() : enterWorldFullscreen())} />
          )}
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {children(leave)}
        <div aria-hidden className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-[380ms] ease-out"
          style={{ background: tint, opacity: veil ? 1 : 0 }} />
      </div>
    </div>
  );
}
