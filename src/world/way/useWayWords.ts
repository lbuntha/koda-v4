import { useCallback, useEffect, useMemo } from "react";
import { useT } from "../../lib/i18n";
import { loadSkillVoice } from "../../lib/skillVoice";
import { COMMON_VOICE, playClip, voiceFloorHeld } from "../../lib/voiceClips";
import { isVoiceEnabled } from "../../utils/audio";
import type { WayWord } from "../../skills/kit/world3d/guide/way";

/**
 * The words on the way, on screen and out loud. The voice is what the owner
 * recorded in Voice Studio → Common, in the child's language; a line without a
 * recording stays silent, never a machine voice.
 */
export function useWayWords() {
  const { t, language } = useT();
  useEffect(() => void loadSkillVoice(COMMON_VOICE, language), [language]);
  const words = useMemo<Readonly<Record<WayWord, string>>>(() => ({
    left: t("world.way.left"), right: t("world.way.right"), straight: t("world.way.straight"), up: t("world.way.up"), down: t("world.way.down"),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` is new every render
  }), [language]);
  const say = useCallback((text: string) => {
    if (isVoiceEnabled() && !voiceFloorHeld()) playClip(text);
  }, []);
  return { words, say };
}
