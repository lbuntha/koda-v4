import { Leaf, Music2, Target, Volume1, Volume2, VolumeX } from "lucide-react";
import { useT } from "../../lib/i18n";
import { CALM_GROUPS, soundsIn, type CalmGroup, type useCalmSound } from "../../lib/calmSounds";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_NOTE, glassChip } from "../../skills/kit/world3d/ui/glass";

const GROUP_ICON: Record<CalmGroup, typeof Leaf> = { focus: Target, relax: Music2, nature: Leaf };

/**
 * Choose a calm sound and how loud it is. Heard as it is picked. When the
 * family's sound is off, says so and offers to turn it on (nothing else does).
 */
export function CalmSoundPanel({ calm }: { calm: ReturnType<typeof useCalmSound> }) {
  const { t } = useT();
  return (
    <div className="space-y-3">
      {!calm.allowed && (
        <div className={`${GLASS_NOTE} flex items-center justify-between gap-2`}>
          <span>{t("world.reading.soundIsOff")}</span>
          <GlassButton primary onClick={calm.turnOn}>{t("world.reading.turnOn")}</GlassButton>
        </div>
      )}
      {/* First, so it never hides below the scroll on a phone. */}
      <div className="flex items-center gap-2">
        <button type="button" aria-pressed={calm.sound === "off"} onClick={() => calm.pick("off")} className={glassChip(calm.sound === "off")}>
          <VolumeX className="size-4" aria-hidden />{t("world.reading.quiet")}
        </button>
        <label className={`flex min-h-10 min-w-0 flex-1 items-center gap-2 ${calm.sound === "off" ? "opacity-40" : ""}`}>
          <Volume1 className="size-4 shrink-0 text-slate-700" aria-hidden />
          <input type="range" min="0.1" max="1" step="0.05" value={calm.volume} disabled={calm.sound === "off"} aria-label={t("world.reading.loudness")}
            onChange={(e) => calm.setVolume(Number(e.target.value))} className="h-10 min-w-0 flex-1 accent-violet-600" />
          <Volume2 className="size-5 shrink-0 text-slate-700" aria-hidden />
        </label>
      </div>
      {calm.songs && (
        <button type="button" aria-pressed={calm.sound === "music"} onClick={() => calm.pick("music")} className={glassChip(calm.sound === "music")}>
          <Music2 className="size-4" aria-hidden />{t("world.reading.sounds.music")}
        </button>
      )}
      {CALM_GROUPS.map((group) => {
        const Icon = GROUP_ICON[group];
        return (
          <div key={group} role="group" aria-label={t(`world.reading.groups.${group}`)}>
            <p aria-hidden className="mb-1.5 flex items-center gap-1.5 pl-1 text-[13px] font-black text-slate-700"><Icon className="size-4 text-violet-700" />{t(`world.reading.groups.${group}`)}</p>
            <div className="flex flex-wrap gap-1.5">
              {soundsIn(group).map((id) => (
                <button key={id} type="button" aria-pressed={calm.sound === id} onClick={() => calm.pick(id)} className={glassChip(calm.sound === id)}>
                  {t(`world.reading.sounds.${id}`)}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
