import { useSyncExternalStore } from "react";
import { ChildSettingsAPI } from "./childSettings";
import { KODA_AVATAR_IDS, type KodaAvatarId } from "./kodaAvatarIds";
import { currentLearnerId } from "./learnerProgress";
import { SessionAPI } from "./sync/session";

const PREFIX = "koda_avatar_choice__";
const temporaryChoices = new Map<string, KodaAvatarId>();

function currentAvatar(): KodaAvatarId {
  const key = PREFIX + currentLearnerId();
  const temporary = temporaryChoices.get(key);
  if (temporary) return temporary;
  try {
    const saved = localStorage.getItem(key);
    const avatar = KODA_AVATAR_IDS.find((id) => id === saved);
    if (avatar) return avatar;
  } catch {
    // The profile's avatar is also available when storage is blocked.
  }
  return ChildSettingsAPI.current().kodaAvatar;
}

function subscribe(notify: () => void) {
  const stopSettings = ChildSettingsAPI.subscribe(notify);
  const stopSession = SessionAPI.subscribe(notify);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === PREFIX + currentLearnerId()) notify();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    stopSettings();
    stopSession();
    window.removeEventListener("storage", onStorage);
  };
}

export function useKodaAvatar(): KodaAvatarId {
  return useSyncExternalStore(subscribe, currentAvatar, () => "bear");
}

/** A cosmetic choice on this device, available to child accounts. */
export function chooseKodaAvatar(avatar: KodaAvatarId) {
  const key = PREFIX + currentLearnerId();
  try {
    localStorage.setItem(key, avatar);
    temporaryChoices.delete(key);
  } catch {
    temporaryChoices.set(key, avatar);
  }
  window.dispatchEvent(new StorageEvent("storage", { key, newValue: avatar }));
}
