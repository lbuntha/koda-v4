/** Play together's own calls (`server/app/routers/play.py`): nothing to name, nothing to pick but the game. */

import { request } from "../../lib/sync";
import { withFreshToken } from "../../lib/sync/session";
import { QUICK_MS, asSeat } from "../roomsApi";
import type { Seat, SkillRoomView } from "../types";

export interface Game {
  skill: string;
  lesson: string;
  language: "en" | "km";
}

/** A friend waiting for this child's answer. */
export interface PlayAsk {
  id: string;
  name: string;
  avatar: string;
  skill: string;
}

type GameSeat = Seat<SkillRoomView>;

const post = <T,>(path: string, body: object = {}, headers?: Record<string, string>) =>
  withFreshToken((token) => request<T>(`/play${path}`, { method: "POST", body, token, headers }));

export const PlayAPI = {
  /** Who is waiting for me, and how many seconds until it is worth asking again. */
  asks: (signal?: AbortSignal) =>
    withFreshToken((token) => request<{ asks: PlayAsk[]; checkSeconds: number }>("/play/asks", { token, signal, timeoutMs: QUICK_MS })),
  /** Ask a friend, by the friendship's id. */
  ask: (friend: string, game: Game) => post<GameSeat>("/ask", { friend, ...game }),
  play: (askId: string) => post<GameSeat>(`/asks/${encodeURIComponent(askId)}/play`),
  later: (askId: string) => post<{ status: string }>(`/asks/${encodeURIComponent(askId)}/later`),
  /** Another child of my age group, or a seat to wait in. */
  myAge: (game: Game) => post<GameSeat>("/my-age", game),
  /** A room for whoever is beside me. */
  open: (game: Game) => post<GameSeat>("/open", game),
  join: (code: string) => post<GameSeat>(`/join/${encodeURIComponent(code)}`),
  /** The same game again, or another one, with the same friend. Starts when both have tapped. */
  again: (code: string, seat: string, game?: Game) =>
    post<SkillRoomView>(`/rooms/${encodeURIComponent(code)}/again`, { game: game ?? null }, asSeat(seat)),
};
