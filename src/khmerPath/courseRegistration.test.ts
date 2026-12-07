import { beforeEach, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { prepareCourseForOffline, useCourseRegistrations } from "./courseRegistration";
import { ReadContent } from "./readContent";
import { KHMER_COURSE } from "./course";

const service = vi.hoisted(() => ({
  register: vi.fn(async (_id: string) => {}),
  request: vi.fn(),
  photo: vi.fn(async () => null),
  clips: vi.fn(async (ids: readonly string[]) => ({ ready: ids.length, total: ids.length })),
  trace: vi.fn(async () => {}),
  names: vi.fn(async () => {}),
}));
vi.mock("../lib/skillRegistrationApi", () => ({ useSkillRegistrations: () => ({ registeredIds: new Set(), register: service.register }) }));
vi.mock("../skills/viewer", () => ({ useAudienceViewer: () => ({ showAllSkills: false, age: 8 }) }));
vi.mock("../lib/sync", async (original) => ({ ...(await original<typeof import("../lib/sync")>()), accessToken: async () => "token", request: service.request }));
vi.mock("../library/photos", () => ({ isPhoto: (key?: string) => key?.startsWith("photo-"), photoUrl: service.photo }));
vi.mock("../library/clips", () => ({ prefetchClips: service.clips }));
vi.mock("../trace/data/shelf", () => ({ TraceShelf: { refresh: service.trace } }));
vi.mock("../soundNames/store", () => ({ SoundNames: { refresh: service.names, clipFor: (_course: string, symbol: string) => symbol === "ក" ? "letter-audio" : undefined } }));

const units = ["ka", "kha", "ko"].map((id, i) => ({ id: "unit-" + i, order: i, title: {}, tags: [], stops: [id] }));

beforeEach(() => {
  vi.clearAllMocks();
  ReadContent.replace([]);
  service.request.mockImplementation(async (path: string) => {
    if (path === "/paths/courses") return { courses: [{ ...KHMER_COURSE, units }] };
    if (path === "/paths/km/units/unit-0") return {
      stops: [{ id: "ka", rev: 1, symbol: "ក", sounds: [], words: [{ text: "កុក", picture: "photo-egret", audio: "word-audio", help: {}, tiles: [] }], sentences: [], build: [] }],
    };
    if (path === "/paths/km/units/unit-1") return { stops: [] };
    throw Error("Unexpected request for " + path);
  });
});

it("starts saving the current and next lesson and their media when a learner registers", async () => {
  const { result } = renderHook(useCourseRegistrations);
  await result.current.register("km");
  expect(service.register).toHaveBeenCalledWith("course:km");
  await vi.waitFor(() => expect(service.clips).toHaveBeenCalledWith(["word-audio", "letter-audio"]));
  expect(service.request.mock.calls.map(([path]) => path)).toEqual(["/paths/courses", "/paths/km/units/unit-0", "/paths/km/units/unit-1"]);
  expect(service.trace).toHaveBeenCalledOnce();
  expect(service.names).toHaveBeenCalledWith("km");
  expect(service.photo).toHaveBeenCalledWith("photo-egret");
  expect(service.clips).toHaveBeenCalledWith(["word-audio"]);
  expect(JSON.parse(localStorage.getItem("koda_path_content_v1")!).units["unit-0"].stops[0].id).toBe("ka");
});

it("keeps previously downloaded lessons when the connection is lost", async () => {
  await prepareCourseForOffline("km");
  service.request.mockRejectedValue(new Error("offline"));
  await prepareCourseForOffline("km");
  expect(ReadContent.get("ka", "km")?.words[0].picture).toBe("photo-egret");
});
