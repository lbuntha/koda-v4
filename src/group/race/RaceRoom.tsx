/**
 * One seat in one lesson race, from the door to the podium.
 *
 * The round itself is the skill's own, mounted by the app (`renderRound`) with
 * the room's seed and an observer: the child plays exactly the lesson they
 * would play alone, and this screen only adds who else is racing.
 */

import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Clock, Trophy } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton } from "../../components/ui";
import { Lobby } from "../../rebus/group/Lobby";
import type { RoundObserver } from "../../skills/sdk/createKodaSDK";
import { REBUS } from "../play/GameGrid";
import { PairResults } from "../play/PairResults";
import { PairWaiting } from "../play/PairWaiting";
import { PlayAPI, type Game } from "../play/playApi";
import { playErrorKey } from "../play/playErrors";
import { SkillRoomsAPI } from "../skillRoomsApi";
import type { SkillRoomView } from "../types";
import { useRoom } from "../useRoom";
import { roomGoneKey } from "../roomGone";
import { useLeaveOnClose } from "../useLeaveOnClose";
import { useServerClock } from "../useServerClock";
import { raceLinkFor } from "./raceLink";
import { clearRaceSeat } from "./raceSeat";
import { RaceResults } from "./RaceResults";
import { RaceStrip } from "./RaceStrip";
import { useRaceReporter } from "./useRaceReporter";

const RebusForTwo = lazy(() => import("../../rebus/group/RebusForTwo").then((m) => ({ default: m.RebusForTwo })));
const RebusWarmUp = lazy(() => import("../../rebus/group/RebusForTwo").then((m) => ({ default: m.RebusWarmUp })));

export interface RaceRound {
  seed: string;
  observer: RoundObserver;
  /** The child left the round's own end card: show the race instead. */
  onClose(): void;
}

export interface RaceRoomProps {
  code: string;
  token: string;
  initial?: SkillRoomView | null;
  /** The skill's round for this room's lesson, or null when this device does not have that lesson. */
  renderRound(room: SkillRoomView, race: RaceRound): React.ReactNode | null;
  /** Games that can be played together, for another one with the same friend. */
  games: readonly string[];
  /** This child's own next lesson of a skill, as a game to offer. */
  gameOf(skillId: string): Game | null;
  onLeft(): void;
}

/** A warm-up is nobody's race: there is no one to report to. */
const ALONE: RoundObserver = { answered: () => undefined, completed: () => undefined };

const Status: React.FC<{ children: React.ReactNode; tone?: "info" | "plain" }> = ({ children, tone = "plain" }) => (
  <p role="status" className={tone === "info" ? themeSystem.flash("info") : themeSystem.typography("body-sm", "text-center")}>
    {children}
  </p>
);

export const RaceRoom: React.FC<RaceRoomProps> = ({ code, token, initial = null, renderRound, games, gameOf, onLeft }) => {
  const { t } = useT();
  const { room, link, goneBecause, apply, skewMs } = useRoom<SkillRoomView>(SkillRoomsAPI.poll, code, token, initial);
  const now = useServerClock(skewMs);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [closed, setClosed] = useState<string | null>(null);
  /** The seed of a round this device has played, so its end card outlives the race. */
  const [played, setPlayed] = useState<string | null>(null);
  /** Warming up while a friend decides: a round of the same lesson, with questions of its own. */
  const [warmUp, setWarmUp] = useState<string | null>(null);
  const left = useRef(false);
  const seed = room?.seed ?? "";
  const tracker = useRaceReporter(code, token, seed, apply);

  useEffect(() => {
    if (link === "gone") clearRaceSeat();
  }, [link]);

  const playing = room?.status === "playing" && now >= (room.startMs ?? Infinity) && Boolean(seed);
  useEffect(() => {
    if (playing) setPlayed(seed);
  }, [playing, seed]);

  const act = async (run: () => Promise<SkillRoomView>) => {
    setBusy(true);
    setError("");
    try {
      apply(await run());
    } catch (e) {
      setError(t(playErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  /** Tell the server this seat is free. Once only, whoever asks first. */
  const giveUpSeat = () => {
    if (left.current) return Promise.resolve();
    left.current = true;
    clearRaceSeat();
    // The room tidies itself up if this fails.
    return SkillRoomsAPI.leave(code, token).catch(() => undefined);
  };

  const leave = async () => {
    await giveUpSeat();
    onLeft();
  };

  useLeaveOnClose(() => void giveUpSeat(), link !== "gone" && (room?.status === "lobby" || room?.status === "pending"));

  if (link === "gone") {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 pb-20 text-center">
        <Status tone="info">{t(roomGoneKey(room, goneBecause))}</Status>
        <UIButton size="lg" onClick={onLeft}>
          {t("rebus.group.back")}
        </UIButton>
      </div>
    );
  }

  if (!room) return <Status>{t("rebus.group.connecting")}</Status>;

  const rebus = room.settings.skill === REBUS;
  const offline = link === "reconnecting" ? <Status tone="info">{t("rebus.group.reconnecting")}</Status> : null;

  if (room.status === "pending") {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 pb-20 text-center">
        {offline}
        <Status tone="info">{t("rebus.group.door")}</Status>
        <p className={themeSystem.typography("caption")}>{t("rebus.group.doorHint")}</p>
        <UIButton variant="ghost" onClick={() => void leave()}>
          {t("rebus.group.leave")}
        </UIButton>
      </div>
    );
  }

  if (room.status === "lobby" && room.pair) {
    const round = warmUp && (rebus
      ? <Suspense fallback={null}><RebusWarmUp seed={warmUp} onClose={() => setWarmUp(null)} /></Suspense>
      : renderRound(room, { seed: warmUp, observer: ALONE, onClose: () => setWarmUp(null) }));
    return round ? (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-20">
        {offline}
        <Status tone="info">{room.asked ? t(room.asked.answer === "later" ? "together.laterTitle" : "together.waitingFor", { name: room.asked.name }) : t("together.lookingMyAge")}</Status>
        {round}
      </div>
    ) : (
      <>
        {offline}
        <PairWaiting room={room} onWarmUp={() => setWarmUp(`warm-${room.code}-${Date.now()}`)} onLeave={() => void leave()} />
      </>
    );
  }

  if (room.status === "lobby") {
    return (
      <Lobby
        room={room}
        summary={`${room.settings.title} · ${t("race.questions", { count: room.settings.count })}`}
        invite={{ link: raceLinkFor(room.code), title: t("race.title"), text: t("race.shareText", { lesson: room.settings.title, code: room.code }) }}
        busy={busy}
        error={error}
        reconnecting={link === "reconnecting"}
        onStart={() => void act(() => SkillRoomsAPI.start(room.code, token))}
        onLock={(locked) => void act(() => SkillRoomsAPI.lock(room.code, token, locked))}
        onKick={(pid) => void act(() => SkillRoomsAPI.kick(room.code, token, pid))}
        onAccept={(pid) => void act(() => SkillRoomsAPI.accept(room.code, token, pid))}
        onDecline={(pid) => void act(() => SkillRoomsAPI.decline(room.code, token, pid))}
        onLeave={() => void leave()}
      />
    );
  }

  const results = (reward?: React.ReactNode) => (
    <PairResults
      room={room}
      games={games}
      busy={busy}
      error={error}
      reward={reward}
      onAgain={(picked) => {
        const game = picked ? gameOf(picked) : undefined;
        if (game !== null) void act(() => PlayAPI.again(room.code, token, game));
      }}
      onLeave={() => void leave()}
    />
  );

  if (rebus) {
    return (
      <>
        {offline}
        <Suspense fallback={<Status>{t("rebus.group.connecting")}</Status>}>
          <RebusForTwo room={room} token={token} skewMs={skewMs} apply={apply} results={results} />
        </Suspense>
      </>
    );
  }

  /*
   * The last child to finish ends the race — and in the same instant would
   * lose the round's own end card, with the stars and coins their answers earned.
   * Their round stays until they choose to see the results.
   */
  if (room.status === "finished" && played === seed && closed !== seed) {
    const round = renderRound(room, { seed, observer: tracker, onClose: () => setClosed(seed) });
    if (round !== null) {
      return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-20">
          {offline}
          <div className={themeSystem.card("default", "flex items-center justify-between gap-3 px-3 py-2")}>
            <span className="text-sm font-black text-ink">
              {/* Their round still open means the clock, not the last finisher, ended it. */}
              {room.players.find((p) => p.pid === room.me.pid)?.done ? t("race.resultsReady") : t("race.timeUp")}
            </span>
            <UIButton size="sm" icon={<Trophy />} onClick={() => setClosed(seed)}>
              {t("race.seeResults")}
            </UIButton>
          </div>
          {round}
        </div>
      );
    }
  }

  if (room.status === "finished") {
    return (
      <>
        {offline}
        {room.pair ? results() : <RaceResults room={room} busy={busy} error={error} onAgain={() => void act(() => SkillRoomsAPI.rematch(room.code, token))} onLeave={() => void leave()} />}
      </>
    );
  }

  // Playing.
  const startMs = room.startMs ?? 0;
  const counting = now < startMs;
  const me = room.players.find((p) => p.pid === room.me.pid);
  const secondsLeft = Math.max(0, Math.ceil((startMs + (room.limitMs ?? room.settings.limitSec * 1000) - now) / 1000));
  const clock = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const round = counting || !seed ? null : renderRound(room, { seed, observer: tracker, onClose: () => setClosed(seed) });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-20">
      {offline}
      <section className={themeSystem.card("default", "flex flex-col gap-2 px-3 py-2")} aria-label={t("race.title")}>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-black text-ink">{room.settings.title}</span>
          {!counting && (
            <span className="flex shrink-0 items-center gap-1 text-xs font-black tabular-nums text-muted" aria-label={t("race.timeLeft", { time: clock })}>
              <Clock aria-hidden="true" className="h-3.5 w-3.5" />
              {clock}
            </span>
          )}
        </div>
        <RaceStrip room={room} />
        {me?.done && <p className={themeSystem.typography("caption")}>{t("race.waitOthers")}</p>}
      </section>

      {counting ? (
        <div role="status" aria-live="polite" className="flex flex-col items-center gap-2 py-16 text-center">
          <span className={themeSystem.typography("h3")}>{t("rebus.group.play.ready")}</span>
          <span className="text-7xl font-black text-indigo-600 dark:text-indigo-400">{Math.max(1, Math.ceil((startMs - now) / 1000))}</span>
        </div>
      ) : closed === seed ? null : round === null ? (
        <Status tone="info">{t("race.notOnDevice")}</Status>
      ) : (
        round
      )}
    </div>
  );
};
