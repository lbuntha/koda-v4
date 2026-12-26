import { useEffect, useState, type ReactNode } from "react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton } from "../../components/ui";
import { cue } from "../../rebus/sound";
import { useNickname } from "../../rebus/group/NicknamePicker";
import type { SkillRoomView } from "../types";
import { GameGrid, GameName, REBUS } from "./GameGrid";
import { PlayerFace } from "./PlayerFace";

/**
 * After a game for two: how both did, and one tap to go on together.
 *
 * Nobody is called the loser: two children who want to play again matter more
 * than who was first. The next game begins when both have tapped, so neither is
 * pulled out of what they are looking at.
 */
export function PairResults({ room, games, busy, error, reward, onAgain, onLeave }: {
  room: SkillRoomView;
  /** Games that can be played together, for "Another game". */
  games: readonly string[];
  busy: boolean;
  error: string;
  /** What this game earned, when its own end card did not already say so. */
  reward?: ReactNode;
  /** The same game, or the one picked. */
  onAgain(skillId?: string): void;
  onLeave(): void;
}) {
  const { t } = useT();
  const show = useNickname();
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  // In Rebus Rush the score is points; what both children understand is puzzles got.
  const right = (p: SkillRoomView["players"][number]) => (room.settings.skill === REBUS ? p.solved : p.score);
  const total = room.total ?? room.settings.count;
  const friend = room.players.find((p) => p.pid !== room.me.pid);
  const name = friend ? show(friend.name) : "";
  const here = Boolean(friend?.connected);
  const offered = room.next && !room.next.mine ? room.next.skill : null;
  const asked = room.next?.mine ?? false;

  useEffect(() => cue("groupEnd"), []);

  const problem = error && <p role="alert" className={themeSystem.flash("error")}>{error}</p>;

  if (choosing && here && !asked && !offered) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-5 pb-20">
        <h2 className={themeSystem.typography("h2", "text-center")}>{t("together.pickGame")}</h2>
        <GameGrid skillIds={games} picked={picked} onPick={setPicked} />
        {problem}
        <UIButton size="lg" fullWidth isLoading={busy} disabled={!picked || busy} onClick={() => picked && onAgain(picked)}>{t("together.askName", { name })}</UIButton>
        <UIButton variant="ghost" fullWidth onClick={() => setChoosing(false)}>{t("rebus.back")}</UIButton>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md overflow-x-clip flex-col items-center gap-5 pb-20 pt-2 text-center">
      <h2 role="status" className={themeSystem.typography("h2")}>{t("together.goodGame")}</h2>
      <div className="grid w-full grid-cols-2 items-start gap-4">
        {[...room.players].sort((a) => (a.pid === room.me.pid ? -1 : 1)).map((p) => (
          <PlayerFace
            key={p.pid}
            name={p.pid === room.me.pid ? t("together.you") : p.name}
            avatar={p.avatar}
            ring={right(p) >= total ? "here" : "none"}
            note={t("race.rightOf", { n: right(p), total })}
          />
        ))}
      </div>
      {reward ?? <p className="text-base text-muted">{t("race.ownStars")}</p>}
      {problem}

      {!here ? (
        <>
          <p role="status" className={themeSystem.flash("info")}>{friend ? t("together.friendGone", { name }) : t("together.friendLeft")}</p>
          <UIButton size="lg" fullWidth onClick={onLeave}>{t("together.someoneElse")}</UIButton>
        </>
      ) : asked ? (
        <>
          <p role="status" className={themeSystem.flash("info")}>{t("together.waitingFor", { name })}</p>
          <UIButton size="lg" variant="ghost" fullWidth onClick={onLeave}>{t("together.done")}</UIButton>
        </>
      ) : offered ? (
        <>
          <p role="status" className="text-lg font-bold text-ink">{t("together.wantsMore", { name })}</p>
          <GameName skillId={offered} />
          <UIButton size="lg" fullWidth isLoading={busy} disabled={busy} onClick={() => onAgain()}>{t("together.play")}</UIButton>
          <UIButton size="lg" variant="ghost" fullWidth onClick={onLeave}>{t("together.done")}</UIButton>
        </>
      ) : (
        <>
          <UIButton size="lg" fullWidth isLoading={busy} disabled={busy} onClick={() => onAgain()}>{t("together.again")}</UIButton>
          {games.length > 1 && <UIButton size="lg" variant="secondary" fullWidth onClick={() => setChoosing(true)}>{t("together.anotherGame")}</UIButton>}
          <UIButton size="lg" variant="ghost" fullWidth onClick={onLeave}>{t("together.done")}</UIButton>
        </>
      )}
    </div>
  );
}
