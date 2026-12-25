import { EyeOff, Hammer, Sparkles } from "lucide-react";
import { tilePicture } from "../../components/learn/LearnTiles";
import type { SubjectCount } from "../../components/learn/useLessonCounts";
import { formatNumber, useT } from "../../lib/i18n";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassProgress } from "../../skills/kit/world3d/ui/GlassProgress";
import { GLASS_NOTE } from "../../skills/kit/world3d/ui/glass";

/** The board by the house, opened: every subject with its finished lessons, and what to do next. */
export function LessonBoard({ total, subjects, other, onBuild, onHide }: {
  total: number;
  subjects: readonly SubjectCount[];
  other: number;
  onBuild(): void;
  onHide(): void;
}) {
  const { t, language } = useT();
  const rows = [
    ...subjects.map(({ tile, count }) => ({ id: tile.id, name: tile.label, picture: tilePicture(tile, "size-9"), count })),
    ...(other > 0 ? [{ id: "other", name: t("world.house.sign.other"), picture: <Sparkles className="size-7 text-violet-600" />, count: other }] : []),
  ];
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className={`${GLASS_NOTE} flex items-center gap-3`}>
            <span aria-hidden className="grid size-10 shrink-0 place-items-center">{row.picture}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-black text-ink">{row.name}</p>
              <GlassProgress done={row.count} total={total} label={`${formatNumber(row.count, language)} ${t("world.house.sign.lessons", { count: row.count })}`} />
            </div>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <GlassButton wide icon={<EyeOff />} onClick={onHide}>{t("world.house.sign.hide")}</GlassButton>
        <GlassButton primary wide icon={<Hammer />} onClick={onBuild}>{t("world.house.build")}</GlassButton>
      </div>
    </div>
  );
}
