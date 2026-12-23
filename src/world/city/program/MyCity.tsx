import { BookOpen, Sprout } from "lucide-react";
import { formatDate, useT } from "../../../lib/i18n";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../../skills/kit/world3d/ui/GlassPanel";
import { GlassRing } from "../../../skills/kit/world3d/ui/GlassRing";
import { GLASS_NOTE } from "../../../skills/kit/world3d/ui/glass";
import { growthCatalog } from "../../../lib/cityGrowth";
import { GrowthPicture } from "./GrowthIcon";
import { placeById } from "../places";
import type { GrowingPlace } from "../../../lib/cityGrowth";
import { words } from "./program";
import type { CityProgram } from "./useCityProgram";

type Growing = CityProgram["growth"][number];

/** What makes it grow next, or null when there is nothing to say. */
function growthHint(item: Growing, { language, t }: Pick<ReturnType<typeof useT>, "language" | "t">) {
  const next = words(item.stages[item.stage + 1], language);
  const need = words(item.need, language);
  if (!next) return item.stage === item.stages.length - 1 ? t("world.city.grow.full") : null;
  if (!need) return null;
  return item.growingTonight ? t("world.city.grow.tonight", { next }) : t("world.city.grow.need", { need, next });
}

function GrowthHint({ item }: { item: Growing }) {
  return growthHint(item, useT());
}

/** At a place's door: what is growing here, as a small prize to work towards. */
export function GrowthAtDoor({ item }: { item: Growing }) {
  const hint = growthHint(item, useT());
  if (!hint) return null;
  return (
    <div className="mt-2 flex items-center gap-2.5 rounded-2xl bg-white/55 p-1.5 pr-3 text-left">
      <GrowthPicture small art={growthCatalog[item.id].art} stage={item.stage} thirsty={item.thirsty} picture={item.pictures?.[item.stage] || undefined} />
      <p className="min-w-0 text-sm font-bold leading-snug text-emerald-900">{hint}</p>
    </div>
  );
}

export function MyCity({ city, book, close, toggle, go, start }: {
  city: CityProgram; book: boolean; close(): void; toggle(): void;
  go(id: GrowingPlace): void; start(id: string): void;
}) {
  const { t, language } = useT();
  const count = city.visits.filter(({ visit }) => city.met[visit.id]?.startsWith(city.today.slice(0,7))).length;
  return <GlassPanel title={t(book ? "world.city.grow.book" : "world.city.grow.title")} closeLabel={t("world.city.objects.close")} onClose={close}>
    <GlassButton wide icon={book ? <Sprout /> : <BookOpen />} onClick={toggle}>
      {t(book ? "world.city.grow.title" : "world.city.grow.book")}
    </GlassButton>
    {book ? <>
      <p className="my-2 text-center text-sm font-semibold">{t("world.city.grow.metCount", { count, total: city.visits.length })}</p>
      {city.visits.map(({ visit, next, active, remaining }) => {
        const met = city.met[visit.id];
        const available = active && met !== city.today;
        const date = next && new Date(next.day + "T00:00:00");
        if (date && next) date.setMinutes(next.start);
        const timing = available ? t("world.city.grow.timer", { count: remaining })
          : met === city.today ? t("world.city.grow.met")
          : date ? formatDate(date, { weekday:"short", hour:"numeric", minute:"2-digit" }, language)
          : t("world.city.grow.returns");
        return <div key={visit.id} className="mt-2 rounded-2xl bg-white/75 p-3 text-ink">
          <p className="font-semibold">{words(visit.name, language)}</p>
          <p className="text-sm">{t(placeById(visit.place).label)} · {next && met !== city.today &&
            t(next.day === city.today ? "world.city.grow.today" : "world.city.grow.soon")} {timing}</p>
          {met && met !== city.today && <p className="text-sm text-emerald-800">{t("world.city.grow.met")}</p>}
          {available && <GlassButton primary onClick={() => start(visit.id)}>{t("world.city.grow.visit")}</GlassButton>}
        </div>;
      })}
    </> : <GrowingThings city={city} go={go} />}
  </GlassPanel>;
}

/** SC13-07: every growing object on one card, with its picture and % grown. */
function GrowingThings({ city, go }: { city: CityProgram; go(id: GrowingPlace): void }) {
  const { t, language } = useT();
  const items = city.growth;
  const whole = items.length ? Math.round(items.reduce((sum, g) => sum + g.percent, 0) / items.length) : 0;
  return <>
    <div className="mt-2 flex items-center gap-3 rounded-2xl bg-white/75 p-3 text-ink">
      <GlassRing percent={whole} size={64} tone="violet" label={t("world.city.grow.cityPercent", { pct: whole })} />
      <p className="text-sm font-semibold">{t("world.city.grow.cityPercent", { pct: whole })}</p>
    </div>
    <div className="mt-2 grid grid-cols-2 gap-2">
      {items.map((item, i) => (
        <button type="button" key={item.id} onClick={() => go(item.id)}
          className="koda-press flex flex-col gap-1 rounded-2xl bg-white/80 p-2.5 text-left text-ink">
          <span className="flex items-center justify-between gap-1">
            <GrowthPicture art={growthCatalog[item.id].art} stage={item.stage} thirsty={item.thirsty}
              picture={item.pictures?.[item.stage] || undefined} delay={i * 0.35} />
            <GlassRing percent={item.percent} size={50} tone={item.thirsty ? "slate" : "emerald"}
              label={t("world.city.grow.percent", { pct: item.percent, n: item.stage, total: item.stages.length - 1 })} />
          </span>
          <span className="font-semibold leading-tight">{words(item.stages[item.stage], language)}</span>
          <span className="text-xs text-slate-600">{t(placeById(item.id).label)}</span>
          <span className={"rounded-xl px-2 py-1 text-xs font-semibold " + (item.thirsty ? "bg-violet-100 text-violet-900"
            : item.growingTonight ? "bg-teal-100 text-teal-900" : "bg-white/70 text-slate-700")}>
            {item.thirsty ? t("world.city.grow.missed") : <GrowthHint item={item} />}
          </span>
        </button>
      ))}
    </div>
    <p className={GLASS_NOTE + " mt-2"}>{t("world.city.grow.walk")}</p>
  </>;
}
