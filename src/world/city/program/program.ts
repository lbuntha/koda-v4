import { useEffect, useState } from "react";
import defaults from "../../../../server/app/city_program.json";
import { growingPlaces, maxStage, type GrowingPlace } from "../../../lib/cityGrowth";
import { textFor, type Texts } from "../../../lib/contentLanguages";
import { accessToken, request } from "../../../lib/sync";
import type { Visit } from "../visitSchedule";

export interface Question { prompt: Texts; choices: Texts[]; answer: number }
export type CityVisit = Omit<Visit, "lesson"> & { name: Texts; questions: Question[] };
export interface Program {
  visits: CityVisit[];
  growth: Record<GrowingPlace, { need: Texts; stages: Texts[]; /** Optional Art picture per stage; "" or missing = the 3D model. */ pictures?: string[] }>;
}
export const initialProgram = defaults as Program;
export const programPath = "/city-cards/program";
const cacheKey = "koda_city_program_v1";

// A child with an unsupported content language never sees another language.
export function words(texts: Texts, language: string) {
  return texts?.[language]?.trim() ? textFor(texts, language) : "";
}

export function hasLesson(v: CityVisit, language: string) {
  return words(v.name, language) && v.questions.length >= 2 && v.questions.length <= 5 &&
    v.questions.every(q => words(q.prompt, language) && q.choices.length >= 2 && q.choices[q.answer] &&
      q.choices.every(c => words(c, language)));
}

function valid(program: Program) {
  return growingPlaces.every(id => program.growth[id].stages.length === maxStage(id) + 1) &&
    Array.isArray(program.visits) && program.visits.every(v => Array.isArray(v.questions) &&
      v.questions.every(q => Array.isArray(q.choices)));
}

export function useProgram() {
  const [program, setProgram] = useState(() => {
    try {
      const cached: Program = JSON.parse(localStorage.getItem(cacheKey) ?? "null");
      if (cached && valid(cached)) return cached;
    } catch { /* use bundled content */ }
    return initialProgram;
  });
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const token = await accessToken();
      if (!token) return;
      const data = await request<Program>(programPath, { token, signal: controller.signal, timeoutMs: 6000 });
      if (!controller.signal.aborted && valid(data)) {
        setProgram(data);
        localStorage.setItem(cacheKey, JSON.stringify(data));
      }
    })().catch(() => { /* offline */ });
    return () => controller.abort();
  }, []);
  return program;
}
