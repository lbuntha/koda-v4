import { aiDefault } from "../../lib/aiDefaults";
import { translate } from "../../lib/i18n";
import type { Provider } from "../api";

/** Who drafts: one of the three companies, or the offline drafter that needs no key. */
export type Source = Provider | "offline";

/** The admin's default drafter, in this screen's names for the three companies. */
export const libraryDefault = (): Source => ({ gemini: "gemini", openai: "chatgpt", claude: "claude" } as const)[aiDefault("ai.libraryProvider")];
export const PROVIDERS: Array<{ id: Source; name: string; note: string }> = [
  { id: "gemini", name: "Gemini", note: "Google" },
  { id: "chatgpt", name: "ChatGPT", note: "OpenAI" },
  { id: "claude", name: "Claude", note: "Anthropic" },
  { id: "offline", name: "Offline drafter", note: "no key · questions from the story’s own words" },
];
/* The three companies keep their names; the offline drafter is ours, so it is worded. */
export const providerName = (p: { id: Source; name: string }) => (p.id === "offline" ? translate("studio.offline.name") : p.name);
export const providerNote = (p: { id: Source; note: string }) => (p.id === "offline" ? translate("studio.offline.note") : p.note);
/** The company to ask, or none for "no AI". Questions and notes fall back to the default one. */
export const providerOf = (source: Source): Provider | undefined => (source === "offline" ? undefined : source);
