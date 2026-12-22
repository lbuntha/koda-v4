import { BookOpen, ChevronRight, Sprout } from "lucide-react";
import { formatDate, useT } from "../../../lib/i18n";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../../skills/kit/world3d/ui/GlassPanel";
import { placeById } from "../places";
import type { GrowingPlace } from "../../../lib/cityGrowth";
import { words } from "./program";
import type { CityProgram } from "./useCityProgram";

export function GrowthHint({ item }: { item: CityProgram["growth"][number] }) {
  const { language, t } = useT();
  const next = words(item.stages[item.stage + 1], language);
  const need = words(item.need, language);
  if (!next) return item.stage === item.stages.length - 1 ? t("world.city.grow.full") : null;
  if (!need) return null;
  return item.growingTonight ? t("world.city.grow.tonight", { next }) : t("world.city.grow.need", { need, next });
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
    </> : city.growth.map(item => (
      <button type="button" key={item.id} onClick={() => go(item.id)}
        className="koda-press mt-2 flex w-full items-center gap-2 rounded-2xl bg-white/80 p-3 text-left text-ink">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t(placeById(item.id).label)} · {words(item.stages[item.stage], language)}</span>
          <span className="my-1 flex gap-1" role="img" aria-label={t("world.city.grow.stage", { n:item.stage, total:item.stages.length-1 })}>
            {item.stages.slice(1).map((_,i) => <span key={i} className={"h-1.5 flex-1 rounded-full " +
              (i < item.stage ? "bg-emerald-600" : i === item.stage && item.growingTonight ? "bg-teal-300" : "bg-violet-100")} />)}
          </span>
          <span className="block text-sm"><GrowthHint item={item} /></span>
        </span><ChevronRight aria-hidden className="size-4" />
      </button>
    ))}
  </GlassPanel>;
}
