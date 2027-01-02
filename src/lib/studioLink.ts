/**
 * From one studio to the same thing in another: a skill's page to its text in
 * Translations, a text children hear to its recording in Voice Studio.
 *
 * The page asked for is not on screen yet, so what to open waits here until it
 * is; App only needs to know which tab to show.
 */
export interface StudioLink {
  tab: "translations" | "voice-studio";
  skill: string;
  /** The sentence to open, in Voice Studio. */
  line?: string;
}

const EVENT = "koda:studio-link";
let waiting: StudioLink | null = null;

export function openStudio(link: StudioLink): void {
  waiting = link;
  window.dispatchEvent(new Event(EVENT));
}

/** What the page that just opened was opened for. Left in place: React may ask twice. */
export const studioLinkFor = (tab: StudioLink["tab"]): StudioLink | null => (waiting?.tab === tab ? waiting : null);
/** Shown: opening the page from the menu next time starts at the beginning. */
export const studioLinkUsed = (): void => {
  waiting = null;
};

/** For App: show the tab a link asks for. */
export function onStudioLink(show: (tab: StudioLink["tab"]) => void): () => void {
  const go = () => waiting && show(waiting.tab);
  window.addEventListener(EVENT, go);
  return () => window.removeEventListener(EVENT, go);
}
