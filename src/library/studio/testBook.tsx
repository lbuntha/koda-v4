import type { ReactNode } from "react";
import { useEffect } from "react";
import { PICTURE_KEYS } from "../Picture";
import type { BookRow } from "../api";
import { baseOf, draftLocally, fromModel, withStoryPictures } from "../draft";
import { NotifyProvider } from "./desk";
import type { Draft } from "./questions/shared";
import { useOpenBook, type OpenBook } from "./useOpenBook";

/** For the Studio's tests: a small book that passes every check, and a page that holds one book open. */

// Three words the picture library can draw (market, mango, bananas), so a Words part can be made.
export const STORY = "Sokha goes to the market with her mother.\nShe buys a mango and two bananas.\nThe mango is sweet.\nThey walk home under the hot sun.";

export function marketDraft(over: Partial<Draft> = {}): Draft {
  const base = withStoryPictures(baseOf({ id: "market", title: "Market Day", language: "en", band: "A", category: "Food", questionCounts: { understand: 2, words: 2, spell: 3 }, text: STORY }), PICTURE_KEYS);
  return { ...fromModel(base, draftLocally(base, PICTURE_KEYS), PICTURE_KEYS), ...over };
}

export const rowOf = (draft: Draft, over: Partial<BookRow> = {}): BookRow & { draft: Draft } => ({
  id: draft.id, rev: 0, title: draft.title, language: draft.language, band: draft.band, questionCounts: draft.questionCounts!, category: draft.category,
  status: "draft", published: null, confirmedSplit: draft.language !== "km", draftVersion: 1, ...over, draft,
} as BookRow & { draft: Draft });

/** Holds a book open and hands out the latest one. */
export function Host({ row, onBook, children, account }: { row: BookRow & { draft: Draft }; account?: string; onBook?(book: OpenBook): void; children?(book: OpenBook): ReactNode }) {
  const book = useOpenBook(row, account);
  useEffect(() => onBook?.(book));
  return <NotifyProvider>{children?.(book)}</NotifyProvider>;
}

/** A microphone that hears something at once. Returns how to put the real one back. */
export function fakeMicrophone(stopTrack: () => void = () => undefined): () => void {
  const was = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  const wasRecorder = globalThis.MediaRecorder;
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop: stopTrack }] }) } });
  class TestRecorder {
    state = "inactive";
    mimeType = "audio/webm";
    ondataavailable?: (event: { data: Blob }) => void;
    onstop?: () => void;
    start() { this.state = "recording"; }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["a voice"]) });
      this.onstop?.();
    }
  }
  globalThis.MediaRecorder = TestRecorder as unknown as typeof MediaRecorder;
  return () => {
    globalThis.MediaRecorder = wasRecorder;
    if (was) Object.defineProperty(navigator, "mediaDevices", was);
    else Reflect.deleteProperty(navigator, "mediaDevices");
  };
}
