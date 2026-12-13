import { useSyncExternalStore } from "react";

/**
 * The browser's own full screen for Koda World. Unlike a lesson's stage, it
 * stays on while the child walks from the room to the town (a new page each),
 * and the app turns it off when the child leaves Koda World.
 */
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDocument = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };

const current = () => document.fullscreenElement ?? (document as FsDocument).webkitFullscreenElement ?? null;
const quiet = (result: unknown) => {
  if (result && typeof (result as Promise<void>).catch === "function") (result as Promise<void>).catch(() => {});
};

/** Koda World asked for full screen (so only Koda World takes it away). */
let ours = false;

export function canGoFullscreen(): boolean {
  const page = document.documentElement as FsElement;
  return Boolean(page.requestFullscreen ?? page.webkitRequestFullscreen);
}

export function enterWorldFullscreen(): void {
  if (current()) return;
  const page = document.documentElement as FsElement;
  const ask = page.requestFullscreen?.bind(page) ?? page.webkitRequestFullscreen?.bind(page);
  if (!ask) return;
  ours = true;
  try {
    quiet(ask());
  } catch {
    ours = false;
  }
}

export function exitWorldFullscreen(): void {
  if (!ours) return;
  ours = false;
  if (!current()) return;
  const doc = document as FsDocument;
  try {
    quiet(doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
  } catch {
    /* already out */
  }
}

const subscribe = (change: () => void) => {
  document.addEventListener("fullscreenchange", change);
  document.addEventListener("webkitfullscreenchange", change);
  return () => {
    document.removeEventListener("fullscreenchange", change);
    document.removeEventListener("webkitfullscreenchange", change);
  };
};

export function useWorldFullscreen(): boolean {
  return useSyncExternalStore(subscribe, () => current() !== null, () => false);
}
