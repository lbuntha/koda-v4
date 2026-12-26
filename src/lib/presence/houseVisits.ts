import { useCallback, useEffect, useRef, useState } from "react";
import type { HouseRoomId } from "../houseParts";
import { ApiError, request } from "../sync/api";
import { withFreshToken } from "../sync/session";
import { myAppearance } from "./appearance";
import type { CityAppearance } from "./types";

/**
 * Visits between buddies' houses (server: routers/house_visits.py). Each phone
 * says every couple of seconds where its child is; the answer says who else is
 * there. Nothing is kept: when a phone goes quiet, the visit is over. Offline,
 * the house is simply the child's own, with nobody at the door.
 */
export interface HouseAct { n: number; kind: "wave" | "dance" }
interface Person { nickname?: string | null; avatarSeed?: string | null; appearance?: CityAppearance; room: HouseRoomId | null; act: HouseAct | null }
export interface HouseGuest extends Person { id: string; state: "knocking" | "in" }
export interface SentStyle { look: string; out?: string; paint: Partial<Record<HouseRoomId, string>>; off: readonly HouseRoomId[]; put?: Readonly<Record<string, string>> }
export interface VisitedHouse { style: SentStyle; built: HouseRoomId[]; have: string[] }
/** knocking / in / no (not now) / full / out (nobody home) / gone (no longer possible: sharing or friendship ended). */
export type VisitState = "knocking" | "in" | "no" | "full" | "out" | "gone";
export interface HouseVisit { state: VisitState; house?: VisitedHouse; host?: Person }

const PATH = "/house-visits";
const EVERY_MS = 2000;
/** Switched off, or sharing is off: look again only now and then. */
const OFF_MS = 60_000;

const post = <T>(path: string, body: unknown) => withFreshToken((token) => request<T>(`${PATH}/${path}`, { method: "POST", token, body, timeoutMs: 4000 }));
const refused = (e: unknown) => e instanceof ApiError && e.fromService && [401, 403, 404].includes(e.status);

/** Says where the child is, again and again while the page is in view; `hear` gets each answer. */
function useBeat<T>(path: string | null, body: () => unknown, hear: (answer: T | null, refused: boolean) => void): () => void {
  const latest = useRef({ body, hear });
  latest.current = { body, hear };
  const now = useRef<() => void>(() => {});
  useEffect(() => {
    if (!path) return;
    let closed = false;
    let busy = false;
    let again = false;
    let misses = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const beat = async () => {
      if (closed || document.visibilityState === "hidden") return;
      if (busy) return void (again = true);
      busy = true;
      clearTimeout(timer);
      let next = EVERY_MS;
      try {
        const answer = await post<T>(path, latest.current.body());
        misses = 0;
        if (!closed) latest.current.hear(answer, false);
      } catch (e) {
        const no = refused(e);
        misses += 1;
        next = no ? OFF_MS : Math.min(15_000, EVERY_MS * 2 ** misses);
        /* One lost message is nothing; after a few, the other child is not shown as if still here. */
        if (!closed && (no || misses >= 3)) latest.current.hear(null, no);
      } finally {
        busy = false;
        if (!closed) timer = setTimeout(() => void beat(), again ? 0 : next);
        again = false;
      }
    };
    now.current = () => void beat();
    const seen = () => void beat();
    document.addEventListener("visibilitychange", seen);
    void beat();
    return () => {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", seen);
      now.current = () => {};
      void post("leave", {}).catch(() => undefined);
    };
  }, [path]);
  return useCallback(() => now.current(), []);
}

/** The child is home: who is at the door, who is in, and how to answer. */
export function useHouseGuests(learner: string, on: boolean, style: SentStyle, room: HouseRoomId | null) {
  const [guests, setGuests] = useState<HouseGuest[]>([]);
  const act = useRef<HouseAct | null>(null);
  const tell = useBeat<{ guests: HouseGuest[] }>(on ? "home" : null,
    () => ({ style, room, act: act.current, appearance: myAppearance(learner) }),
    (answer) => setGuests((was) => {
      const next = answer?.guests ?? [];
      return JSON.stringify(was) === JSON.stringify(next) ? was : next;
    }));
  useEffect(() => { if (!on) setGuests([]); }, [on]);
  /* Moved to another room: a guest sees it soon, not at the next beat. */
  useEffect(() => tell(), [room, tell]);
  const answer = useCallback((friend: string, allow: boolean) => {
    /* Shown at once; the next beat says what is true. */
    setGuests((was) => allow ? was.map((g) => (g.id === friend ? { ...g, state: "in" as const } : g)) : was.filter((g) => g.id !== friend));
    void post("answer", { friend, allow }).catch(() => undefined).then(tell);
  }, [tell]);
  const doAct = useCallback((kind: HouseAct["kind"]) => {
    act.current = { n: (act.current?.n ?? Date.now() % 100_000) + 1, kind };
    tell();
  }, [tell]);
  return { guests, answer, act: doAct };
}

/** The child is at a friend's house: knock, wait, go in, look round. */
export function useHouseVisit(learner: string, friend: string, room: HouseRoomId | null) {
  const [visit, setVisit] = useState<HouseVisit | null>(null);
  const act = useRef<HouseAct | null>(null);
  const tell = useBeat<HouseVisit>("visit",
    () => ({ friend, room, act: act.current, appearance: myAppearance(learner) }),
    (answer, no) => setVisit((was) => {
      const next: HouseVisit = answer ? { ...answer, house: answer.house ?? was?.house } : { state: no ? "gone" : "out", house: was?.house };
      return JSON.stringify(was) === JSON.stringify(next) ? was : next;
    }));
  useEffect(() => tell(), [room, tell]);
  const doAct = useCallback((kind: HouseAct["kind"]) => {
    act.current = { n: (act.current?.n ?? Date.now() % 100_000) + 1, kind };
    tell();
  }, [tell]);
  return { visit, act: doAct };
}
