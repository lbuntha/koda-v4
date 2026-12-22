import { System } from "../../../lib/sync/system";
import { schoolHours } from "../schoolHours";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChildSettingsAPI, type ChildSettings } from "../../../lib/childSettings";
import { growingPlaces, growthAt, isThirsty, lastLearned, percentGrown, thirstyDays } from "../../../lib/cityGrowth";
import { readGrowth, readLastDays } from "../../../lib/cityGrowthStore";
import { localDayOf } from "../../../lib/learning/learningLog";
import { shiftDay } from "../../../lib/learning/journal";
import { dayPhase, type PhaseRules } from "../../../skills/kit/world3d/time/clock";
import { visitWindows } from "../visitSchedule";
import { hasLesson, useProgram, type CityVisit } from "./program";

export function schedule(v: CityVisit, now: Date, settings: ChildSettings) {
  const school = schoolHours(System.snapshot());
  const minute = now.getHours() * 60 + now.getMinutes();
  const windows = visitWindows(v, now, settings, school);
  const active = windows.find(w => w.start <= minute && minute < w.end);
  const later = windows.find(w => w.start > minute);
  let next = active ?? later;
  for (let i = 1; !next && i <= 7; i++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
    next = visitWindows(v, date, settings, school)[0];
  }
  return { visit: v, active, next, remaining: active ? active.end - minute : 0 };
}

export function useCityProgram(learner: string, language: string, rules: PhaseRules) {
  const program = useProgram();
  const [revision, refresh] = useState(0);
  const system = useSyncExternalStore(System.subscribe, System.snapshot);
  const version = useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  useEffect(() => {
    const update = () => refresh(i => i + 1);
    let timer: number;
    const tick = () => {
      update();
      timer = window.setTimeout(tick, 60000 - Date.now() % 60000);
    };
    tick();
    window.addEventListener("storage", update);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", update);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [learner]);
  return useMemo(() => {
    const now = new Date();
    const today = localDayOf(now);
    const tomorrow = shiftDay(today, 1);
    const settings = ChildSettingsAPI.for(learner);
    const visits = program.visits.filter(v => hasLesson(v, language)).map(v => schedule(v, now, settings))
      .sort((a,b) => (a.next?.day ?? "z").localeCompare(b.next?.day ?? "z") || (a.next?.start ?? 0) - (b.next?.start ?? 0));
    const record = readGrowth(learner);
    const local = readLastDays(learner);
    const after = thirstyDays(system["world.city.thirstyDays"]);
    const growth = growingPlaces.map(id => {
      const at = growthAt(record, id, today);
      const thirsty = !at.growingTonight && isThirsty(lastLearned(record, local, id), today, after);
      return { id, ...at, percent: percentGrown(at.stage, id), thirsty, ...program.growth[id] };
    });
    const key = "koda_city_seen_v1__" + learner;
    const metKey = "koda_city_met_v1__" + learner;
    let seen = "";
    let met: Record<string, string> = {};
    try {
      seen = localStorage.getItem(key) ?? "";
      met = JSON.parse(localStorage.getItem(metKey) ?? "{}") ?? {};
    } catch { /* private browsing */ }
    const phase = dayPhase(now, rules);
    const recent = growth.filter(g => g.lastNight && g.lastNight > seen);
    const reveal = phase !== "night" && recent.length > 0;
    const acknowledge = () => {
      const latest = recent.map(g => g.lastNight!).sort().at(-1);
      if (latest && reveal) {
        try { localStorage.setItem(key, latest); } catch { /* optional */ }
        refresh(i => i + 1);
      }
    };
    return { growth, visits, today, tomorrow, reveal, recent, acknowledge, phase, met, metKey,
      refresh: () => refresh(i => i + 1) };
  }, [learner, version, language, revision, rules, system, program]);
}
export type CityProgram = ReturnType<typeof useCityProgram>;
