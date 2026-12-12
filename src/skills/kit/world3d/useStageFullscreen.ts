import { useCallback, useEffect, useState, type RefObject } from "react";

type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDocument = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };

/**
 * Full screen for a 3D stage on every phone. Where the browser has real
 * fullscreen for elements it is used; where it has not (iPhone Safari only
 * allows it for video) the stage fills the screen itself: `filling` is true
 * and the stage should draw as a fixed layer over the whole viewport.
 */
export function useStageFullscreen(stage: RefObject<HTMLElement | null>) {
  const [native, setNative] = useState(false);
  const [filling, setFilling] = useState(false);

  useEffect(() => {
    const doc = document as FsDocument;
    const sync = () => setNative(Boolean(stage.current) && (doc.fullscreenElement ?? doc.webkitFullscreenElement) === stage.current);
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, [stage]);

  useEffect(() => {
    if (!filling) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFilling(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("keydown", onKey);
    };
  }, [filling]);

  const toggle = useCallback(() => {
    const doc = document as FsDocument;
    if (filling) return setFilling(false);
    if (doc.fullscreenElement ?? doc.webkitFullscreenElement) {
      void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
      return;
    }
    const el = stage.current as FsElement | null;
    if (!el) return;
    const ask = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el);
    if (!ask) return setFilling(true);
    try {
      const result = ask();
      if (result && typeof result.catch === "function") result.catch(() => setFilling(true));
    } catch {
      setFilling(true);
    }
  }, [filling, stage]);

  return { full: native || filling, filling, toggle };
}
