/**
 * Rebus Rush inside a room for two (`group/race/RaceRoom.tsx`): the puzzles, and
 * what they earned. The waiting, the results and the next game are the room's
 * own, the same for every game two friends play.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { UIStarReward } from "../../components/ui";
import type { SkillRoomView } from "../../group/types";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { useAudienceViewer } from "../../skills/viewer";
import { bankForLanguage, useRebusBank } from "../bank";
import { localizePuzzle } from "../localize";
import { buildRound } from "../round";
import { useRebusSettings } from "../settingsStore";
import { PlayView, RevealView } from "../ui/RebusPlay";
import { useRebusRound } from "../ui/useRebusRound";
import { GroupPlay } from "./GroupPlay";
import type { RoomView } from "./types";
import { useGroupLearning } from "./useGroupLearning";

export function RebusForTwo({ room: shared, token, skewMs, apply, results }: {
  room: SkillRoomView;
  token: string;
  skewMs: number;
  apply(room: SkillRoomView): void;
  results(reward?: ReactNode): ReactNode;
}) {
  const { t } = useT();
  // The room is the same one; while it plays Rebus Rush its settings are Rebus Rush's.
  const room = shared as unknown as RoomView;
  const reward = useGroupLearning(room);
  if (room.status === "playing" && room.puzzle) {
    return <GroupPlay room={room} token={token} skewMs={skewMs} apply={(next) => apply(next as unknown as SkillRoomView)} />;
  }
  if (room.status !== "finished") return null;
  return results(reward ? <UIStarReward stars={reward.stars} title={t("rebus.niceWork")} message={reward.replay ? t("rebus.group.replayNoCoins") : undefined} /> : undefined);
}

const WARM_UP_PUZZLES = 3;

/** A few puzzles against the Machine while a friend decides. Practice: nothing is recorded. */
export function RebusWarmUp({ seed, onClose }: { seed: string; onClose(): void }) {
  const { t, language } = useT();
  const bank = useRebusBank();
  const settings = useRebusSettings();
  const { age } = useAudienceViewer();
  const round = useRebusRound();
  const begun = useRef("");
  const { start } = round;

  useEffect(() => {
    if (begun.current === seed || !bank.puzzles.length) return;
    const { puzzles } = buildRound(bankForLanguage(bank, language).puzzles, { category: "mixed", count: WARM_UP_PUZZLES, age, seed });
    if (!puzzles.length) return;
    begun.current = seed;
    start({ puzzles: puzzles.map((p) => localizePuzzle(p, language)), settings, level: "adaptive", seed });
  }, [seed, bank, language, age, settings, start]);

  const phase = round.state?.phase;
  useEffect(() => {
    if (phase === "done") onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (!round.state) return <p role="status" className={themeSystem.typography("body-sm", "text-center")}>{t(bank.loaded ? "rebus.noneFit" : "rebus.group.connecting")}</p>;
  if (phase === "done") return null;
  return phase === "revealed" ? <RevealView round={round} autoNext={false} /> : <PlayView round={round} letterTiles={settings.letterTiles} />;
}
