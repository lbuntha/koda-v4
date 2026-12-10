import { useSyncExternalStore } from "react";
import { ChildSettingsAPI } from "./childSettings";

export function useKodaAvatar() {
  useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version, ChildSettingsAPI.version);
  return ChildSettingsAPI.current().kodaAvatar;
}
