import { useCallback, useEffect, useState } from "react";
import { useT } from "../../../lib/i18n";
import type { Speech3D } from "./effects/speech";

/**
 * A gentle "Not yet" for 3D activities. `nudge(text)` shows it in Koda's
 * speech bubble (titled "Not yet"); the same words again pop again; it fades
 * by itself after `ms`, or at once with `clear()`. Pass `speech` to World3D.
 */
export function useNudge(ms = 3800) {
  const { t } = useT();
  const [state, setState] = useState<{ text: string; seq: number } | null>(null);
  const nudge = useCallback((text: string) => setState((s) => ({ text, seq: (s?.seq ?? 0) + 1 })), []);
  const clear = useCallback(() => setState(null), []);
  useEffect(() => {
    if (!state) return;
    const id = window.setTimeout(() => setState(null), ms);
    return () => window.clearTimeout(id);
  }, [state, ms]);
  const speech: Speech3D | null = state ? { key: `nudge-${state.seq}`, tone: "nudge", title: t("round.notYet"), text: state.text } : null;
  return { text: state?.text ?? null, title: t("round.notYet"), speech, nudge, clear };
}
