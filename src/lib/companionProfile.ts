import { useEffect, useState } from "react";
import { KODA_AVATAR_IDS, type KodaAvatarId } from "./kodaAvatarIds";
import { request } from "./sync/api";
import { applyDoc, revisionOf, type SyncDoc } from "./sync/apply";
import { SyncEngine } from "./sync/engine";
import { nudgeKey, storageKeyFor } from "./sync/kinds";
import { accessToken, SessionAPI } from "./sync/session";

export type IntroResult = "completed" | "skipped" | "returning";
type Profile = { avatar: KodaAvatarId; intro: IntroResult };
const temporary = new Map<string, Profile>();
export const companionKey = (id: string) => storageKeyFor("companion", id)!;
const legacyKey = (id: string) => "koda_avatar_choice__" + id;

export function companionProfile(id: string): Profile | undefined {
  if (temporary.has(id)) return temporary.get(id);
  try {
    const saved = JSON.parse(localStorage.getItem(companionKey(id)) ?? "null");
    if (KODA_AVATAR_IDS.includes(saved?.avatar) && ["completed", "skipped", "returning"].includes(saved.intro)) return saved;
  } catch { /* Storage can be disabled on a shared tablet. */ }
  return undefined;
}

export function companionAvatar(id: string): KodaAvatarId | undefined {
  const saved = companionProfile(id);
  if (saved) return saved.avatar;
  try {
    const legacy = localStorage.getItem(legacyKey(id));
    return KODA_AVATAR_IDS.find(avatar => avatar === legacy);
  } catch { return undefined; }
}

export function saveCompanion(id: string, avatar: KodaAvatarId, intro: IntroResult) {
  const body = { avatar, intro };
  const key = companionKey(id);
  try {
    localStorage.setItem(key, JSON.stringify(body));
    temporary.delete(id);
    nudgeKey(key);
  } catch {
    temporary.set(id, body);
    window.dispatchEvent(new StorageEvent("storage", { key }));
    return;
  }
  if (SessionAPI.current()?.learnerId === id) SyncEngine.recordDoc("companion", id, body, { learnerId: id });
}

// A fresh tablet can have an empty cache for an experienced learner. Check only
// these small documents without advancing the cursor for the rest of the family.
export async function needsIntroduction(id: string, signal: AbortSignal): Promise<boolean> {
  if (companionProfile(id)) return false;
  const token = await accessToken();
  if (!token || signal.aborted) return false;
  const result = await request<{ docs: SyncDoc[]; hasMore: boolean }>(
    "/sync/changes?since=0&kinds=companion,progress", { token, signal, timeoutMs: 5000 },
  );
  if (signal.aborted || SessionAPI.current()?.learnerId !== id || companionProfile(id)) return false;
  const docs = result.docs.filter(doc => doc.key === id && !doc.deleted);
  const profile = docs.find(doc => doc.kind === "companion");
  if (profile) {
    if (profile.rev >= revisionOf("companion", id)) applyDoc(profile);
    return false;
  }
  if (result.hasMore) return false;
  const progress = docs.find(doc => doc.kind === "progress")?.body;
  const previous = Number(progress?.xp) > 0 || Number(progress?.problemsSolved) > 0 || progress?.lastPracticeDay;
  const avatar = companionAvatar(id);
  if (avatar) saveCompanion(id, avatar, "returning");
  if (avatar || previous) return false;
  try {
    return !localStorage.getItem("koda.avatarPicked." + id);
  } catch {
    return false;
  }
}

export function useFirstMeeting(id?: string) {
  const [pending, setPending] = useState<string>();
  useEffect(() => {
    setPending(undefined);
    if (!id || companionProfile(id)) return;
    const controller = new AbortController();
    const check = () => {
      void needsIntroduction(id, controller.signal).then(show => {
        if (!controller.signal.aborted && show && !companionProfile(id)) setPending(id);
      }).catch(() => { /* Defer until reconnect instead of greeting a returning child twice. */ });
    };
    const changed = (event: StorageEvent) => {
      if (event.key === companionKey(id) && companionProfile(id)) setPending(undefined);
    };
    window.addEventListener("storage", changed);
    window.addEventListener("online", check);
    check();
    return () => {
      controller.abort();
      window.removeEventListener("storage", changed);
      window.removeEventListener("online", check);
    };
  }, [id]);
  return !!id && pending === id;
}
