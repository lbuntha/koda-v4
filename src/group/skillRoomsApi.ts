/** The calls a skill-lesson room makes: the shared room calls on `/group/rooms`, plus reporting progress. Opening one is `play/playApi.ts`. */

import { request } from "../lib/sync";
import { QUICK_MS, asSeat, createRoomsApi, roomPath } from "./roomsApi";
import type { RaceProgress } from "./raceProgress";
import type { SkillRoomView } from "./types";

const BASE = "/group/rooms";

export const SkillRoomsAPI = {
  ...createRoomsApi<SkillRoomView>(BASE),
  /** How far this player has got. Safe to send again: the server keeps only the highest counts. */
  progress: (code: string, seat: string, progress: RaceProgress) =>
    request<SkillRoomView>(roomPath(BASE, code, "/progress"), {
      method: "POST",
      headers: asSeat(seat),
      body: progress,
      timeoutMs: QUICK_MS,
    }),
};
