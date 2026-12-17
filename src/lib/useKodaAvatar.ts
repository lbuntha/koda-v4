import { useSyncExternalStore } from "react";
import { ChildSettingsAPI } from "./childSettings";
import type { KodaAvatarId } from "./kodaAvatarIds";
import { currentLearnerId } from "./learnerProgress";
import { SessionAPI } from "./sync/session";
import { companionAvatar, companionKey, companionProfile, saveCompanion } from "./companionProfile";

export function currentAvatar(): KodaAvatarId {
  return companionAvatar(currentLearnerId()) ?? ChildSettingsAPI.current().kodaAvatar;
}

function subscribe(notify: () => void) {
  const stopSettings = ChildSettingsAPI.subscribe(notify);
  const stopSession = SessionAPI.subscribe(notify);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === companionKey(currentLearnerId())) notify();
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

export function chooseKodaAvatar(avatar: KodaAvatarId) {
  const id = currentLearnerId();
  saveCompanion(id, avatar, companionProfile(id)?.intro ?? "returning");
}
