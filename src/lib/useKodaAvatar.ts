import { useSyncExternalStore } from "react";
import { availableCharacters, resetStarterClothes, starterItems, subscribeShopAndCoins } from "./shop";
import { ChildSettingsAPI } from "./childSettings";
import type { KodaAvatarId } from "./kodaAvatarIds";
import { currentLearnerId } from "./learnerProgress";
import { SessionAPI } from "./sync/session";
import { companionAvatar, companionKey, companionProfile, saveCompanion } from "./companionProfile";

export function currentAvatar(): KodaAvatarId {
  const learner = currentLearnerId();
  const selected = companionAvatar(learner);
  const starter = starterItems(learner).find(it => it.kind === "companion");
  const allowed = availableCharacters(learner);
  if (selected && allowed.includes(selected)) return selected;
  if (starter) return starter.value as KodaAvatarId;
  const fallback = ChildSettingsAPI.current().kodaAvatar;
  return allowed.includes(fallback) ? fallback : "bear";
}

function subscribe(notify: () => void) {
  const stopShop = subscribeShopAndCoins(notify);
  const stopSettings = ChildSettingsAPI.subscribe(notify);
  const stopSession = SessionAPI.subscribe(notify);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === companionKey(currentLearnerId())) notify();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    stopShop();
    stopSettings();
    stopSession();
    window.removeEventListener("storage", onStorage);
  };
}

export function useKodaAvatar(): KodaAvatarId {
  return useSyncExternalStore(subscribe, currentAvatar, () => "bear");
}

export function resetStarterAppearance(id = currentLearnerId()) {
  const character = starterItems(id).find(it => it.kind === "companion");
  if (!character) return;
  resetStarterClothes(id);
  chooseKodaAvatar(character.value as KodaAvatarId, id);
}

export function chooseKodaAvatar(avatar: KodaAvatarId, id = currentLearnerId()) {
  if (!availableCharacters(id).includes(avatar)) return;
  saveCompanion(id, avatar, companionProfile(id)?.intro ?? "returning");
}
