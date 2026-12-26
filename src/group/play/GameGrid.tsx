import type { ReactNode } from "react";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { useT } from "../../lib/i18n";
import { playSound } from "../../utils/audio";
import { UIArtIcon, UISkillThumbnail } from "../../components/ui";

/** Rebus Rush is not a skill, so it goes by a name of its own among them (as on the server, `routers/play.py`). */
export const REBUS = "rebus";
const rebusPicture = <UIArtIcon id="discovery-rebus-rush" className="size-full" />;
const NO_LEVELS: Record<number, number> = {};

/** The games as this device knows them, in the order given; one it does not know is left out. */
export function useGames(skillIds: readonly string[]) {
  const { skills } = useSkillCatalog(NO_LEVELS);
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  return skillIds.flatMap((id) => byId.get(id) ?? []);
}

/** A game's picture and name in one line. */
export function GameName({ skillId }: { skillId: string }) {
  const { t } = useT();
  const [game] = useGames([skillId]);
  const rebus = skillId === REBUS;
  if (!game && !rebus) return null;
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-bold text-ink">
      <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-muted">
        {rebus ? rebusPicture : <UISkillThumbnail thumbnail={game.thumbnail} fallbackIconName={game.iconName} category={game.category} fill cover />}
      </span>
      {rebus ? t("rebus.entryTitle") : game.name}
    </span>
  );
}

/** Pick a game by its picture. Rebus Rush, when it is among them, comes last. */
export function GameGrid({ skillIds, picked, onPick }: {
  skillIds: readonly string[];
  picked: string | null;
  onPick(id: string): void;
}) {
  const { t } = useT();
  const games = useGames(skillIds);
  const tile = (id: string, name: string, picture: ReactNode) => (
    <li key={id}>
      <button
        type="button"
        aria-pressed={picked === id}
        onClick={() => {
          playSound("pop");
          onPick(id);
        }}
        className={`flex h-full w-full flex-col items-center gap-2 rounded-2xl border-[3px] p-2 text-center transition active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 motion-reduce:transition-none ${picked === id ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40" : "border-line bg-surface hover:border-violet-300"}`}
      >
        <span className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-surface-muted">{picture}</span>
        <span className="block w-full break-words text-sm font-bold leading-tight text-ink">{name}</span>
      </button>
    </li>
  );
  return (
    <ul className="grid w-full grid-cols-3 gap-2.5 sm:grid-cols-4">
      {games.map((game) => tile(game.id, game.name, <UISkillThumbnail thumbnail={game.thumbnail} fallbackIconName={game.iconName} category={game.category} fill cover />))}
      {skillIds.includes(REBUS) && tile(REBUS, t("rebus.entryTitle"), rebusPicture)}
    </ul>
  );
}
