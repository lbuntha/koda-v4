import { useCallback, useEffect, useRef, useState } from "react";
import { companionLine } from "../lib/companion";
import { formatNumber, useT } from "../lib/i18n";
import { INTERESTS, useInterests } from "../lib/interests";
import { localDayOf } from "../lib/learning/learningLog";
import { useRewards, type RewardsView } from "../lib/rewards";
import { SessionTimeAPI, hourLabel, studyGateNow } from "../lib/sessionTime";
import { decline, remember, suggest, took, type Offer, type SuggestContext, type Suggestion } from "../skills/kit/world3d/brain/suggest";
import { loadMemory, markBreak, saveMemory, suggestContext } from "./kodaSuggest";

/** A suggestion left alone goes away after this long. */
const IDEA_SECONDS = 9;
/** Koda's first suggestion, a moment after the child arrives. */
export const FIRST_IDEA_MS = 1500;
/** After one suggestion, Koda waits this long before the next (quiet spells come every few seconds). */
export const IDEA_GAP_MS = 3 * 60_000;

/**
 * What Koda's Home can offer a child, for Koda's suggestion brain: Today's plan
 * and the desk for study, the play mat and bed for a rest, a walk to the Library
 * for what they like, and the fun corners. Plan and outings only when the page
 * can start them.
 */
export function homeOffers({ plan, outside }: { plan: boolean; outside: boolean }): Offer[] {
  return [
    { id: "encourage", needs: ["encouragement"] },
    ...(plan ? [{ id: "plan", needs: ["finishSoon", "fixMistakes", "goalNear", "studyTime"] } satisfies Offer] : []),
    { id: "focus", needs: ["studyTime"] },
    { id: "play", needs: ["rest", "timesUp"] },
    { id: "bed", needs: ["bedtime", "timesUp"] },
    ...(outside ? [{ id: "library", needs: ["interest"], topics: INTERESTS } satisfies Offer] : []),
    { id: "wardrobe", needs: ["fun"] },
    { id: "characters", needs: ["fun"] },
    ...(outside ? [{ id: "outside", needs: ["fun"] } satisfies Offer] : []),
  ];
}

/** Koda's act never holds the words back longer than this. */
const ACT_MAX_MS = 6000;

/**
 * Koda's suggestions wherever Koda is at home (the room, the house): what to
 * say, when, and what Koda remembers of the child's answer. The page says when
 * it is quiet (`ask`), shows `idea` in a bubble and does what the child picks.
 */
export function useSuggestions({ learner, lessonTitle, offers, busy, act }: {
  learner: string;
  lessonTitle?(ref: string): string | undefined;
  offers(): readonly Offer[];
  /** A panel, a choice, Koda leaving…: no suggestion now. */
  busy(): boolean;
  /** Koda acts it out first, then says it. Null: only the words. */
  act?(idea: Suggestion): Promise<void> | null;
}) {
  const { t, language } = useT();
  const [idea, setIdea] = useState<Suggestion | null>(null);
  const interests = useInterests(learner) ?? [];
  /* The parent's goals (online only): Koda cheers when one is close. */
  const rewards = useRewards(learner);
  const goals: RewardsView["goals"] | null = rewards && rewards !== "offline" && rewards.enabled ? rewards.goals : null;
  const now = useRef({ idea, interests, goals, offers, busy, act });
  now.current = { idea, interests, goals, offers, busy, act };
  const acting = useRef(false);
  /** When Koda last made a suggestion (0: not yet this visit). */
  const lastAt = useRef(0);
  // Loading from storage starts a fresh visit. Keep the running count until the page unmounts.
  const visit = useRef<{ learner: string; memory: ReturnType<typeof loadMemory> } | null>(null);
  const memoryNow = useCallback(() => {
    if (visit.current?.learner !== learner) visit.current = { learner, memory: loadMemory(learner) };
    return visit.current.memory;
  }, [learner]);
  const keep = useCallback((memory: ReturnType<typeof loadMemory>) => {
    visit.current = { learner, memory };
    saveMemory(learner, memory);
  }, [learner]);
  useEffect(() => () => {
    visit.current = null;
    lastAt.current = 0;
  }, [learner]);
  useEffect(() => {
    if (!idea) return;
    const away = setTimeout(() => setIdea(null), IDEA_SECONDS * 1000);
    return () => clearTimeout(away);
  }, [idea]);

  /** It is quiet: Koda may suggest something. `nothing`: there was nothing to say (asked only when `ready`). */
  const ask = useCallback((other?: { ready(): boolean; nothing(context: SuggestContext): void }) => {
    const n = now.current;
    if (n.busy() || n.idea || acting.current || document.hidden) return;
    const canSuggest = !lastAt.current || Date.now() - lastAt.current >= IDEA_GAP_MS;
    if (!canSuggest && !other?.ready()) return;
    const memory = memoryNow();
    // Rotate the leading topic daily, just like the mission on Home.
    const day = Math.floor(Date.parse(localDayOf(new Date())) / 86400000);
    const offset = day % Math.max(n.interests.length, 1);
    const likes = [...n.interests.slice(offset), ...n.interests.slice(0, offset)];
    const context = suggestContext({ learner, likes, memory, goals: n.goals });
    const next = canSuggest ? suggest(context, n.offers()) : null;
    if (!next) return void (other?.ready() !== false && other?.nothing(context));
    const show = () => {
      if (now.current.busy() || visit.current?.learner !== learner) return;
      if (next.need === "encouragement" && studyGateNow().closed) return;
      keep(remember(memory, next));
      setIdea(next);
    };
    lastAt.current = Date.now();
    const acted = n.act?.(next);
    if (!acted) return show();
    acting.current = true;
    void Promise.race([acted, new Promise((done) => setTimeout(done, ACT_MAX_MS))]).then(() => {
      acting.current = false;
      show();
    });
  }, [learner, memoryNow, keep]);

  const take = (s: Suggestion) => {
    setIdea(null);
    keep(took(memoryNow(), s, localDayOf(new Date())));
    /* A rest or bed is a break: study minutes count again from here. */
    if (s.offer === "play" || s.offer === "bed") markBreak(learner, SessionTimeAPI.spentToday(learner));
  };
  const notNow = (s: Suggestion) => {
    setIdea(null);
    keep(decline(memoryNow(), s.need, Date.now(), s.offer, localDayOf(new Date())));
  };

  /** What Koda says, in the child's language. */
  const text = (s: Suggestion): string => {
    const v = s.values;
    if (s.need === "encouragement") {
      const line = companionLine({ kind: v.kind, band: v.band, ref: v.ref, count: v.count },
        ref => lessonTitle?.(ref), n => formatNumber(n, language), localDayOf(new Date()));
      return t(line.key, line.values);
    }
    if (s.need === "fun") return t(`world.home.idea.${s.offer}`);
    if (s.need === "timesUp") return v.hour ? t("world.home.suggest.timesUp", { hour: hourLabel(Number(v.hour)) }) : t("world.home.suggest.timesUpTomorrow");
    if (s.need === "interest") return t("world.home.suggest.interest", { topic: t(`topics.name.${v.topic}`) });
    const num = (x: string | undefined) => formatNumber(Number(x ?? 0), language);
    const k = (key: string, vars?: Record<string, string | number>) => t(`world.home.suggest.${key}`, vars);
    /* The reason, when Koda knows it; else the plain line. */
    switch (s.need) {
      case "fixMistakes":
        if (v.when) return v.about ? k("fixMistakesAbout", { about: v.about, when: k(`when.${v.when}`) }) : k("fixMistakesWhen", { when: k(`when.${v.when}`) });
        break;
      case "goalNear":
        return v.goal === "days" ? k("goalDays", { need: num(v.need), coins: num(v.coins) }) : k("goalPlan", { count: Number(v.n), coins: num(v.coins) });
      case "rest":
        if (v.n) return k("restFor", { n: num(v.n) });
        break;
      case "finishSoon":
        if (v.steps) return k("finishSoonSteps", { count: Number(v.steps), n: num(v.n) });
        break;
      case "studyTime":
        if (v.steps && v.minutes) return k("studyTimePlan", { count: Number(v.steps), minutes: num(v.minutes) });
        break;
    }
    return k(s.need, v.n ? { n: num(v.n) } : v);
  };

  return { idea, setIdea, ask, take, notNow, text };
}
