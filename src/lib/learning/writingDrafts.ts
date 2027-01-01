/** Device-only writing. Never included in learning events or sync. */
export interface WritingDraft {
  plan: string[];
  first: string;
  revision: string | null;
  checks: boolean[];
}
const prefix = 'koda:writing:v1:';
const ownerKey = (owner: string) => prefix + encodeURIComponent(owner) + ':';
export const draftKey = (owner: string, ref: string) => ownerKey(owner) + ref;

export function loadWriting(key: string): WritingDraft | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (
      data &&
      Array.isArray(data.plan) &&
      data.plan.every((v: unknown) => typeof v === 'string') &&
      typeof data.first === 'string' &&
      (typeof data.revision === 'string' || data.revision === null) &&
      Array.isArray(data.checks)
    )
      return data;
  } catch {
    /* A private browsing session can still write in memory. */
  }
}
export function saveWriting(key: string, draft: WritingDraft | null) {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
export function clearWriting(owner?: string) {
  const match = owner === undefined ? prefix : ownerKey(owner);
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(match)) localStorage.removeItem(key);
  } catch {
    /* no available storage */
  }
}
