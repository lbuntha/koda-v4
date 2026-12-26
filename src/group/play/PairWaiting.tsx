import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton } from "../../components/ui";
import { useNickname } from "../../rebus/group/NicknamePicker";
import type { SkillRoomView } from "../types";
import { GameName } from "./GameGrid";
import { PlayerFace } from "./PlayerFace";

/** Waiting for a friend's yes: both faces, the game, and something to do meanwhile. */
export function PairWaiting({ room, onWarmUp, onLeave }: { room: SkillRoomView; onWarmUp(): void; onLeave(): void }) {
  const { t } = useT();
  const show = useNickname();
  const me = room.players.find((p) => p.pid === room.me.pid);
  const friend = room.asked;
  const later = friend?.answer === "later";
  const name = friend ? show(friend.name) : "";
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 pb-20 pt-2 text-center">
      <div className="grid w-full grid-cols-2 items-start gap-4">
        <PlayerFace name={t("together.you")} avatar={me?.avatar ?? ""} />
        {friend ? (
          <PlayerFace name={friend.name} avatar={friend.avatar} ring={later ? "none" : "waiting"} note={t(later ? "together.later" : "together.asked")} />
        ) : (
          <span className="flex flex-col items-center">
            <span className="grid size-24 animate-pulse place-items-center rounded-full border-4 border-dashed border-violet-400 text-4xl font-black text-violet-600 motion-reduce:animate-none dark:text-violet-300" aria-hidden="true">?</span>
          </span>
        )}
      </div>
      <GameName skillId={room.settings.skill} />
      <div role="status">
        <h2 className={themeSystem.typography("h2")}>
          {!friend ? t("together.lookingMyAge") : later ? t("together.laterTitle", { name }) : t("together.waitingFor", { name })}
        </h2>
        <p className="mt-1 text-base text-muted">
          {!friend ? t("together.lookingMyAgeNote") : later ? t("together.laterNote") : t("together.waitingNote", { name })}
        </p>
      </div>
      <div className="flex w-full flex-col gap-2">
        {later ? (
          <UIButton size="lg" fullWidth onClick={onLeave}>{t("together.someoneElse")}</UIButton>
        ) : (
          <>
            <UIButton size="lg" fullWidth onClick={onWarmUp}>{t("together.warmUp")}</UIButton>
            <UIButton size="lg" variant="ghost" fullWidth onClick={onLeave}>{t("together.someoneElse")}</UIButton>
          </>
        )}
      </div>
    </div>
  );
}
