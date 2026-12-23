import { BookOpen, Clock, Sprout } from "lucide-react";
import { useT } from "../../../lib/i18n";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { words } from "./program";
import type { CityProgram } from "./useCityProgram";

/** My City at the foot of the scene, with at most one line of news over it: what grew, then who is here, then tomorrow. */
export function CityControls({ city, open }: { city: CityProgram; open(panel: string): void }) {
  const { t, language } = useT();
  const active = city.visits.find(v => v.active && city.met[v.visit.id] !== city.today);
  const tomorrow = city.phase === "evening" && city.visits.find(v => v.next?.day === city.tomorrow);
  return <div data-world-hud className="absolute inset-x-[4.75rem] z-10 mx-auto flex max-w-sm flex-col items-center gap-2"
    style={{bottom:"calc(0.9rem + env(safe-area-inset-bottom))"}}>
    {city.reveal && <div role="status">
      <GlassButton primary onClick={() => { open("growth"); city.acknowledge(); }}>
        {t("world.city.grow.reveal")} · {city.recent.map(g => words(g.stages[g.stage], language)).join(" · ")}
      </GlassButton>
    </div>}
    {!city.reveal && active && <GlassButton icon={<Clock />} onClick={() => open("visit:" + active.visit.id)}>
      {words(active.visit.name, language)} · {t("world.city.grow.timer", { count: active.remaining })}
    </GlassButton>}
    {!city.reveal && !active && tomorrow && <GlassButton onClick={() => open("book")}>
      {t("world.city.grow.tomorrow", { name: words(tomorrow.visit.name, language) })}
    </GlassButton>}
    <div className="flex items-center gap-1">
      <GlassButton icon={<Sprout />} onClick={() => { open("growth"); city.acknowledge(); }}>{t("world.city.grow.title")}</GlassButton>
      <GlassButton aria-label={t("world.city.grow.book")} onClick={() => open("book")}><BookOpen aria-hidden className="size-5" /></GlassButton>
    </div>
  </div>;
}
