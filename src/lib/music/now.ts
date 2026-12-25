import { useEffect, useSyncExternalStore } from "react";
import { ChildSettingsAPI } from "../childSettings";
import { voiceSpeaking } from "../voiceActivity";
import { nextSong } from "./files";
import { createMusicPlayer, openOutput } from "./player";
import type { MusicScene } from "./scenes";
import { currentTracks, tracksOf } from "./tracks";

/**
 * Where the child is, for the music: the app says which place is open, and
 * something inside it may say otherwise for as long as it is up (a practice
 * lesson). The last one to say so wins.
 */
export interface MusicPlace {
  learner: string | null;
  scene: MusicScene | null;
}

let app: MusicPlace = { learner: null, scene: null };
let inside: { scene: MusicScene }[] = [];
let place = app;
const listeners = new Set<() => void>();

const settle = () => {
  const scene = app.scene && (inside.at(-1)?.scene ?? app.scene);
  if (place.scene === scene && place.learner === app.learner) return;
  place = { learner: app.learner, scene };
  listeners.forEach((changed) => changed());
};
const subscribe = (changed: () => void) => {
  listeners.add(changed);
  return () => void listeners.delete(changed);
};
export const usePlace = (): MusicPlace => useSyncExternalStore(subscribe, () => place, () => place);

export function setAppPlace(next: MusicPlace): void {
  app = next;
  settle();
}

/** This screen has its own music while it is up; null leaves the app's. */
export function useMusicScene(scene: MusicScene | null): void {
  useEffect(() => {
    if (!scene) return;
    const mine = { scene };
    inside = [...inside, mine];
    settle();
    return () => {
      inside = inside.filter((x) => x !== mine);
      settle();
    };
  }, [scene]);
}

/** The app's one music player: two songs can never play over each other. */
export const musicPlayer = createMusicPlayer({
  open: openOutput,
  speaking: voiceSpeaking,
  next: (mood, last) => nextSong(tracksOf(mood), currentTracks(), last, app.learner !== null && ChildSettingsAPI.for(app.learner).musicOnMobileData),
});
