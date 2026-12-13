import type { SpotId } from "./spots";

/**
 * Any screen can send the child to Koda's Home (the paw buttons on Home, in
 * Ask Koda and the voice coach) without the app shell being passed down to it.
 */
const EVENT = "koda:open-home";

export function openKodaHome(spot?: SpotId): void {
  window.dispatchEvent(new CustomEvent<SpotId | undefined>(EVENT, { detail: spot }));
}

export function onOpenKodaHome(listener: (spot?: SpotId) => void): () => void {
  const handle = (event: Event) => listener((event as CustomEvent<SpotId | undefined>).detail);
  window.addEventListener(EVENT, handle);
  return () => window.removeEventListener(EVENT, handle);
}
