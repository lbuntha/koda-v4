import { useSyncExternalStore } from "react";
import { System } from "../lib/sync";
import { supportsWebGL } from "../skills/kit/world3d/supportsWebGL";

/**
 * Which Home a child sees: Koda's 3D room or the usual Home page.
 *
 * The room when the operator has switched it on (Admin › System), the phone can
 * draw 3D, and this child has not chosen the plain view on this device.
 * Parents and staff always get the usual Home.
 */
export const HOME_3D_SETTING = "world.home3d";

export type HomeView = "room" | "plain";

export function homeIs3D(input: { childLayout: boolean; setting: unknown; webgl: boolean; choice: HomeView | null }): boolean {
  return input.childLayout && input.setting === true && input.webgl && input.choice !== "plain";
}

const keyFor = (learner: string) => `koda.home.view.${learner}`;
const listeners = new Set<() => void>();
let version = 0;

/** This child's choice on this device, or null when they have not chosen. */
export function homeViewChoice(learner: string): HomeView | null {
  try {
    const raw = localStorage.getItem(keyFor(learner));
    return raw === "room" || raw === "plain" ? raw : null;
  } catch {
    return null;
  }
}

export function chooseHomeView(learner: string, view: HomeView): void {
  try {
    localStorage.setItem(keyFor(learner), view);
  } catch {
    /* kept for this visit only */
  }
  version += 1;
  listeners.forEach((cb) => cb());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

let webgl: boolean | null = null;

/** Whether the switch is on and 3D works here (the room is on offer at all), whether it is shown now, and whether this device draws 3D. */
export function useHomeView(learner: string | undefined, childLayout: boolean): { offered: boolean; room: boolean; webgl: boolean } {
  useSyncExternalStore(System.subscribe, System.snapshot, System.snapshot);
  useSyncExternalStore(subscribe, () => version, () => version);
  webgl ??= supportsWebGL();
  const setting = System.snapshot()[HOME_3D_SETTING];
  const offered = homeIs3D({ childLayout: childLayout && Boolean(learner), setting, webgl, choice: null });
  return { offered, room: offered && homeViewChoice(learner!) !== "plain", webgl };
}
