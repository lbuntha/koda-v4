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
 *
 * `inPage`: the place is a page of the app (Koda's room as the child's Home),
 * so it fills the page's own area and leaves the app's bars and tab bar
 * reachable; without `onBack` there is no Back button.
 */

type Box = { top: number; left: number; right: number; bottom: number };

/**
 * The page's whole area on screen: under the top bar, above the tab bar, and
 * from the sidebar to the window's edge (not the page's reading width — a
 * place fills all of it).
 */
function pageBox(): Box {
  const main = document.querySelector("main");
  const column = main?.parentElement;
  const top = main?.getBoundingClientRect().top ?? 0;
  const left = column?.getBoundingClientRect().left ?? 0;
  const bar = document.querySelector<HTMLElement>("[data-tab-bar]");
  const barShown = bar && getComputedStyle(bar).display !== "none";
  return {
    top: Math.max(0, top),
    left: Math.max(0, left),
    right: 0,
    bottom: barShown ? bar!.getBoundingClientRect().height : 0,
  };
}

/** Follows the window, the sidebar folding and unfolding, and the tab bar. */
function usePageBox(on: boolean): Box | null {
  const [box, setBox] = useState<Box | null>(() => (on && typeof document !== "undefined" ? pageBox() : null));
  useEffect(() => {
    if (!on) return;
    const measure = () => setBox((was) => {
      const now = pageBox();
      return was && was.top === now.top && was.left === now.left && was.bottom === now.bottom ? was : now;
    });
    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    const main = document.querySelector("main");
    [main?.parentElement, document.querySelector("aside"), document.querySelector("[data-tab-bar]")].forEach((el) => el && observer?.observe(el));
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [on]);
  return on ? box : null;
}
export function WorldScreen({ title, hideTitle = false, onBack, backLabel, action, lead, tint, testId, inPage = false, open = false, children }: {
  /** Nothing to fade in from: the picture before it is still up. */
  open?: boolean;
  title: string;
  /** Keep the title for screen readers only: the scene speaks for itself. */
  hideTitle?: boolean;
  /** Without it there is no Back button (the place is a page of its own). */
  onBack?: () => void;
  /** Fill the page's area, keeping the app's bars, instead of the whole screen. */
  inPage?: boolean;
  backLabel: string;
  /** A button on the right of the header (Go outside). */
  action?: ReactNode;
  /** On the left of the header, after Back: the app's coins, XP and bell when the place is the child's Home. */
  lead?: ReactNode;
  /** The colour the screen fades from and to. */
  tint: string;
  testId: string;
  children(leave: (then: () => void) => void): ReactNode;
}) {
  const { t } = useT();
  const full = useWorldFullscreen();
  const box = usePageBox(inPage && !full);
  const [veil, setVeil] = useState(!open && !reduced());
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
    /* koda-world-light: the 3D world is always a bright place, so its glass keeps light colours in dark mode too (index.css). */
    <div className={box ? "koda-world-light fixed z-30 flex flex-col overflow-hidden bg-violet-50" : "koda-world-light fixed inset-0 z-[45] flex h-[100dvh] w-screen flex-col bg-violet-50"} style={box ?? undefined} data-testid={testId} data-world-screen>
      {/* The scene fills the screen; the header floats over it as small chips. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3" style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}>
        <div data-world-hud className="flex min-w-0 items-center gap-1.5">
          {onBack && (
            <UIButton variant="secondary" size="sm" icon={<ArrowLeft aria-hidden />} aria-label={backLabel} onClick={onBack} className="pointer-events-auto koda-glass rounded-full">
              <span className="hidden sm:inline">{backLabel}</span>
            </UIButton>
          )}
          {lead}
        </div>
        <h1 data-world-hud={hideTitle ? undefined : ""} className={hideTitle ? "sr-only" : "koda-glass min-w-0 truncate rounded-full px-4 py-1.5 text-center text-base font-black text-ink"}>{title}</h1>
        <div data-world-hud className="pointer-events-auto flex items-center gap-1.5">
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
