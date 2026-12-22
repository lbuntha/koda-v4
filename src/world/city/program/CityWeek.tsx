import { useSyncExternalStore } from "react";
import { UICard } from "../../../components/ui";
import { ChildSettingsAPI } from "../../../lib/childSettings";
import { formatDate, useT } from "../../../lib/i18n";
import { System } from "../../../lib/sync/system";
import { schoolHours } from "../schoolHours";
import { visitWindows } from "../visitSchedule";
import { hasLesson, useProgram, words } from "./program";

/** The existing weekly notification opens this child's report. Read-only. */
export function CityWeek({ learnerId }: { learnerId: string }) {
  const { language, t } = useT();
  const program = useProgram();
  useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  const settings = ChildSettingsAPI.for(learnerId);
  const school = schoolHours(useSyncExternalStore(System.subscribe, System.snapshot));
  const today = new Date();
  const rows = Array.from({length:7}, (_,i) => {
    const date = new Date(today.getFullYear(),today.getMonth(),today.getDate()+i+1,12);
    return program.visits.flatMap(visit => {
      if (!hasLesson(visit,language)) return [];
      const windows = visitWindows(visit,date,settings,school);
      if (!windows.length) return [];
      const clock = (min: number) => formatDate(new Date(date.getFullYear(),date.getMonth(),date.getDate(),0,min),
        { hour:"numeric", minute:"2-digit" },language);
      return <li key={i + visit.id} className="flex flex-wrap justify-between gap-1">
        <span>{formatDate(date,{ weekday:"short", day:"numeric", month:"short" },language)} · {words(visit.name,language)}</span>
        <span>{windows.map(w => clock(w.start) + "–" + clock(w.end)).join(", ")}</span>
      </li>;
    });
  }).flat();
  if (!rows.length) return null;
  return <UICard className="p-4">
    <h3 className="font-semibold text-ink">{t("world.city.grow.week")}</h3>
    <ul className="mt-2 space-y-2 text-sm">{rows}</ul>
  </UICard>;
}
