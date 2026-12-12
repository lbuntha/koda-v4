import { useCallback, useEffect, useRef, useState } from "react";

type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDocument = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };

const active = () => document.fullscreenElement ?? (document as FsDocument).webkitFullscreenElement ?? null;
const leave = () => {
  const doc = document as FsDocument;
  if (!active()) return;
  const result = doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.();
  if (result && typeof result.catch === "function") result.catch(() => {});
};

/**
 * Where a full-screen stage sits: over the lesson's bars and the app's tab bar
 * (40 and below), under every popup (50 and up). Use with `full`.
 */
export const FULL_STAGE = "fixed inset-0 z-[45] h-[100dvh] w-screen";

/**
 * Full screen for a 3D stage on every phone. While `full`, the stage draws as
 * a fixed layer over the whole viewport (`FULL_STAGE`), and where the browser
 * has real fullscreen the *page* goes into it, which hides the browser's bars.
 *
 * The page and never the stage: a browser shows only what is inside the
 * fullscreen element, so a stage in fullscreen by itself hides the results
 * card, How to play, and any other popup the app opens.
 */
export function useStageFullscreen() {
  const [full, setFull] = useState(false);
  /** This stage put the page in fullscreen, so it takes it out again. */
  const native = useRef(false);

  useEffect(() => {
    const sync = () => {
      if (active() || !native.current) return;
      native.current = false;
      setFull(false);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
      if (native.current) leave();
      native.current = false;
    };
  }, []);

  useEffect(() => {
    if (!full) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !native.current && setFull(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("keydown", onKey);
    };
  }, [full]);

  const toggle = useCallback(() => {
    if (full) {
      setFull(false);
      if (native.current) leave();
      native.current = false;
      return;
    }
    setFull(true);
    if (active()) return;
    const page = document.documentElement as FsElement;
    const ask = page.requestFullscreen?.bind(page) ?? page.webkitRequestFullscreen?.bind(page);
    if (!ask) return;
    native.current = true;
    const refused = () => void (native.current = false);
    try {
      const result = ask();
      if (result && typeof result.catch === "function") result.catch(refused);
    } catch {
      refused();
    }
  }, [full]);

  return { full, toggle };
}
