import { accessToken, request } from "../sync";
import { catalogMessages, overrideMessages, BASE_LANGUAGE, type CatalogMessage } from "./index";
import { setLocalOverride } from "./overrides";

/**
 * Correcting the app's words: one save, used by the Translations page and by
 * Voice Studio, so a line corrected in either place is the same correction.
 */

export const messageTexts = (message: CatalogMessage | undefined): string[] =>
  message === undefined ? [] : typeof message === "string" ? [message] : (Object.values(message).filter(Boolean) as string[]);

/** `{name}` tokens a message fills in. A translation must keep the same set. */
export const tokensOf = (texts: string[]): string =>
  [...new Set(texts.flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort().join(",");

/** One correction sent to the server, or taken back (`null`). This screen does not show it yet. */
async function send(lang: string, key: string, text: CatalogMessage | null): Promise<void> {
  const path = `/translations/${encodeURIComponent(lang)}/${encodeURIComponent(key)}`;
  const token = await accessToken();
  if (text !== null) {
    await request(path, { method: "PUT", body: { text }, token });
    return;
  }
  // Already gone on the server is the same answer.
  await request(path, { method: "DELETE", token }).catch((err: { status?: number }) => {
    if (err?.status !== 404) throw err;
  });
}

/** How many go at once: quick on a slow line, and no flood. */
const AT_ONCE = 6;
export type Change = readonly [key: string, text: CatalogMessage | null];

/** Send many, and answer with those that did not get through. */
async function sendAll(lang: string, changes: readonly Change[]): Promise<{ failed: Change[]; error?: unknown }> {
  const failed: Change[] = [];
  let error: unknown;
  for (let i = 0; i < changes.length; i += AT_ONCE) {
    const some = changes.slice(i, i + AT_ONCE);
    const results = await Promise.allSettled(some.map(([key, text]) => send(lang, key, text)));
    results.forEach((result, n) => {
      if (result.status === "fulfilled") return;
      failed.push(some[n]);
      error ??= result.reason;
    });
    if (failed.length) return { failed: [...failed, ...changes.slice(i + AT_ONCE)], error };
  }
  return { failed };
}

/** Shown all together, so the app draws the new words once, not once a key. */
const show = (lang: string, changes: readonly Change[]) => changes.forEach(([key, text]) => setLocalOverride(lang, key, text));

/**
 * Several corrections saved together. Returns what puts every one of them back.
 * If one cannot be saved, the others are put back too: half the skills saying
 * the new words is worse than none.
 */
export async function saveMany(lang: string, next: readonly Change[]): Promise<() => Promise<void>> {
  const before: Change[] = next.map(([key]) => [key, overrideMessages(lang).get(key) ?? null]);
  const sent = await sendAll(lang, next);
  if (sent.failed.length) {
    const missed = new Set(sent.failed.map(([key]) => key));
    await sendAll(lang, before.filter(([key]) => !missed.has(key)));
    throw sent.error;
  }
  show(lang, next);
  return async () => {
    const back = await sendAll(lang, before);
    if (back.failed.length) throw back.error;
    show(lang, before);
  };
}

/** The same sentence under several keys. */
export const saveWordings = (lang: string, keys: readonly string[], text: string): Promise<() => Promise<void>> =>
  saveMany(
    lang,
    keys.map((key): Change => [key, typeof catalogMessages(BASE_LANGUAGE).get(key) === "object" ? { other: text } : text]),
  );
