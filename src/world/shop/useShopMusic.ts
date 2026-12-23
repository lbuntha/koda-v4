import { useEffect, useState, useSyncExternalStore } from "react";
import { calmPlayer } from "../../lib/calmSounds";
import { PreferencesAPI } from "../../lib/preferences";
import type { StoreMusic } from "../../lib/storeDesign";

const KEY = "koda_shop_music_off";
/** Background music: under Koda's voice and the taps, never over them. */
const VOLUME = 0.35;

const readOff = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * The shop's music while the shop is open: the tune the owner chose, unless
 * this phone turned it off. The family's sound switch always wins; the button
 * then turns that back on, as in the Reading Room.
 */
export function useShopMusic(tune: StoreMusic) {
  const allowed = useSyncExternalStore(PreferencesAPI.subscribe, () => PreferencesAPI.current().soundEnabled, () => false);
  const [off, setOff] = useState(readOff);
  useEffect(() => {
    if (tune === "off" || off) return;
    calmPlayer.setVolume(VOLUME);
    calmPlayer.play(tune);
    return () => calmPlayer.stop();
  }, [tune, off]);
  const on = allowed && !off;
  return {
    /** The owner chose music at all. */
    has: tune !== "off",
    on,
    toggle() {
      const next = on;
      if (!next && !allowed) PreferencesAPI.update({ soundEnabled: true });
      setOff(next);
      try {
        localStorage.setItem(KEY, next ? "1" : "0");
      } catch {
        /* remembered for this visit only */
      }
    },
  };
}
