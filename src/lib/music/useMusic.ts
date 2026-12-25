import { useEffect, useMemo, useSyncExternalStore } from "react";
import { calmChoiceText, calmChoiceWith } from "../calmSounds/choice";
import { ChildSettingsAPI } from "../childSettings";
import { PreferencesAPI } from "../preferences";
import { System } from "../sync/system";
import { musicChoiceText, parseMusicChoice, saveMusicChoice, useStoredText } from "./choice";
import { musicPlayer, setAppPlace, usePlace } from "./now";
import { parseScenes, SCENES_SETTING, type Mood, type MusicScene } from "./scenes";
import { refreshTracks, useTracks } from "./tracks";

/** Whether a place has songs for this child: the owner gave it a mood with songs, and the parent allows music there. */
export function useSceneMusic(scene: MusicScene | null, learner: string | null): { has: boolean; mood: Mood | null } {
  const system = useSyncExternalStore(System.subscribe, System.snapshot, System.snapshot);
  const moods = useMemo(() => parseScenes(system[SCENES_SETTING]), [system]);
  const tracks = useTracks();
  useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version, ChildSettingsAPI.version);
  if (!scene || !learner) return { has: false, mood: null };
  const rules = ChildSettingsAPI.for(learner);
  const mood = moods[scene];
  const allowed = rules.musicEnabled && (scene !== "practice" || rules.musicInPractice);
  const has = allowed && mood !== "off" && tracks.some((t) => t.mood === mood);
  return { has, mood: has ? (mood as Mood) : null };
}

/** The music where the child is now, and its switch. For any button that turns it on or off. */
export function useMusic() {
  const { scene, learner } = usePlace();
  const { has, mood } = useSceneMusic(scene, learner);
  const allowed = useSyncExternalStore(PreferencesAPI.subscribe, () => PreferencesAPI.current().soundEnabled, () => false);
  const mine = parseMusicChoice(useStoredText(() => (learner ? musicChoiceText(learner) : null)));
  /* In the library songs are one of the calm sounds, with that place's own picker and loudness. */
  const calm = calmChoiceWith(useStoredText(() => (learner ? calmChoiceText(learner) : null)), has);
  const inLibrary = scene === "library";
  const on = has && allowed && (inLibrary ? calm.sound === "music" : mine.on);
  return {
    scene,
    /** There are songs for this place at all; no songs, no button. */
    has,
    on,
    mood: on ? mood : null,
    volume: inLibrary ? calm.volume : mine.volume,
    /** Turning it on also turns the family's sound on, as in the Shop: nothing else would be heard. */
    toggle() {
      if (!learner) return;
      if (!on && !allowed) PreferencesAPI.update({ soundEnabled: true });
      saveMusicChoice(learner, { on: !on });
    },
  };
}

/** Plays the music of the place the child is in. Mounted once, by the app. */
export function LearningMusic({ learner, scene }: { learner: string | null; scene: MusicScene | null }): null {
  useEffect(() => setAppPlace({ learner, scene }), [learner, scene]);
  useEffect(() => () => setAppPlace({ learner: null, scene: null }), []);
  useEffect(() => { if (learner && scene) void refreshTracks(); }, [learner, scene]);
  const { mood, volume } = useMusic();
  const tracks = useTracks();
  useEffect(() => musicPlayer.setVolume(volume), [volume]);
  useEffect(() => musicPlayer.play(mood), [mood]);
  useEffect(() => () => musicPlayer.play(null), []);
  useEffect(() => musicPlayer.retry(), [tracks]);
  useEffect(() => {
    const back = () => {
      void refreshTracks();
      musicPlayer.retry();
    };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, []);
  return null;
}
