/**
 * A game with others, from the door to the results.
 *
 * Whoever arrives here either has a seat already (Play together, a friend's
 * ask, or a refresh: the seat is remembered for the tab) or a code to type.
 * Only signed-in Koda users play lessons together: the round records what each
 * child learned, so it needs to know who they are.
 */

import React, { useState } from "react";
import { useT } from "../../lib/i18n";
import { DiscoveryPlaceHeader } from "../../components/learn/DiscoveryPlaceHeader";
import { JoinForm } from "../../rebus/group/JoinForm";
import { PlayAPI } from "../play/playApi";
import type { Seat, SkillRoomView } from "../types";
import { clearRaceFromUrl } from "./raceLink";
import { clearRaceSeat, loadRaceSeat, saveRaceSeat } from "./raceSeat";
import { RaceRoom, type RaceRoomProps } from "./RaceRoom";

export interface RacePageProps extends Pick<RaceRoomProps, "renderRound" | "games" | "gameOf"> {
  userToken: string;
  initialCode?: string | null;
  onExit(): void;
  /** A Rebus Rush code was typed into the race's door: the host takes the player there. */
  onRebusRoom?(code: string): void;
}

export const RacePage: React.FC<RacePageProps> = ({ userToken, initialCode = null, onExit, onRebusRoom, ...round }) => {
  const { t } = useT();
  const [seat, setSeat] = useState<{ code: string; token: string; initial: SkillRoomView | null } | null>(() => {
    const stored = initialCode ? null : loadRaceSeat();
    return stored && { ...stored, initial: null };
  });

  const sit = (s: Seat<SkillRoomView>) => {
    saveRaceSeat({ code: s.room.code, token: s.playerToken });
    clearRaceFromUrl();
    setSeat({ code: s.room.code, token: s.playerToken, initial: s.room });
  };

  const leftRoom = () => {
    clearRaceSeat();
    onExit();
  };

  if (seat) return <RaceRoom code={seat.code} token={seat.token} initial={seat.initial} {...round} onLeft={leftRoom} />;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 pb-20">
      <DiscoveryPlaceHeader title={t("together.code")} subtitle={t("together.codeAsk")} onBack={onExit} />
      <JoinForm
        initialCode={initialCode}
        userToken={userToken}
        joinAsMe={PlayAPI.join}
        onJoined={(s) => sit(s as Seat<SkillRoomView>)}
        onWrongGame={onRebusRoom && ((game, code) => game === "rebus" && onRebusRoom(code))}
      />
    </div>
  );
};
