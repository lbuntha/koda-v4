import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { PreferencesAPI } from "../preferences";
import { musicPlayer } from "../music/now";
import { useSceneMusic } from "../music/useMusic";
import { calmChoiceText, calmChoiceWith, parseCalmChoice, saveCalmChoice, subscribeCalmChoice, type CalmChoice } from "./choice";
import { calmPlayer } from "./player";
import type { CalmPick } from "./sounds";

/** Dragging the loudness is heard at once but saved once, when the finger rests. */
const SAVE_AFTER_MS = 500;

/**
 * A place's calm sound: plays this child's choice while the place is open,
 * stops when they leave. `allowed` is the family's sound switch; when it is
 * off nothing plays, and a picker should say so.
 */
export function useCalmSound(learner: string) {
  const saved = useSyncExternalStore(subscribeCalmChoice, () => calmChoiceText(learner), () => null);
  const allowed = useSyncExternalStore(PreferencesAPI.subscribe, () => PreferencesAPI.current().soundEnabled, () => false);
  const songs = useSceneMusic("library", learner).has;
  const stored = useMemo(() => calmChoiceWith(saved, songs), [saved, songs]);
  const [dragged, setDragged] = useState<number | null>(null);
  const choice: CalmChoice = { sound: stored.sound, volume: dragged ?? stored.volume };
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; save(): void } | null>(null);

  const flush = useCallback(() => {
    const w = waiting.current;
    if (!w) return;
    waiting.current = null;
    clearTimeout(w.timer);
    w.save();
  }, []);

  const playing = useRef(choice.sound);
  playing.current = choice.sound;

  useEffect(() => calmPlayer.setVolume(choice.volume), [choice.volume]);
  useEffect(() => calmPlayer.play(choice.sound), [choice.sound]);
  useEffect(() => {
    /* Also on a remount, where the choice itself has not changed. */
    calmPlayer.play(playing.current);
    return () => {
      flush();
      calmPlayer.stop();
    };
  }, [learner, flush]);

  const pick = useCallback((sound: CalmPick) => {
    flush();
    /* Played here, inside the tap: a phone only lets sound start on a touch. */
    calmPlayer.play(sound);
    saveCalmChoice(learner, { ...parseCalmChoice(calmChoiceText(learner)), sound });
  }, [learner, flush]);

  const setVolume = useCallback((volume: number) => {
    setDragged(volume);
    if (playing.current === "music") musicPlayer.setVolume(volume);
    if (waiting.current) clearTimeout(waiting.current.timer);
    const save = () => {
      saveCalmChoice(learner, { ...parseCalmChoice(calmChoiceText(learner)), volume });
      setDragged(null);
    };
    waiting.current = { save, timer: setTimeout(flush, SAVE_AFTER_MS) };
  }, [learner, flush]);

  /** The family's sound switch, turned on from here (the same one as in Settings). */
  const turnOn = useCallback(() => PreferencesAPI.update({ soundEnabled: true }), []);

  return { ...choice, allowed, songs, pick, setVolume, turnOn };
}
