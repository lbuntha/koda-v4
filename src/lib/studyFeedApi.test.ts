import { beforeEach, expect, it, vi } from "vitest";
import { StudyFeedAPI, cachedFeed } from "./studyFeedApi";
import { accessToken, request } from "./sync";

vi.mock("./sync", () => ({ request: vi.fn(), accessToken: vi.fn(async () => "token") }));

const KEY = "koda.studyFeed.mia";
const feed = { band: null, sharingEnabled: true, popular: [], items: [] };

beforeEach(() => localStorage.clear());

it("keeps a good answer for the next time, also offline", async () => {
  vi.mocked(request).mockResolvedValue(feed);
  await expect(StudyFeedAPI.get("mia")).resolves.toEqual(feed);
  expect(cachedFeed("mia")).toEqual(feed);
  expect(accessToken).toHaveBeenCalled();
});

it.each(["{}", "null", "[]", '{"popular":[]}', "not json"])("ignores a damaged saved copy: %s", (raw) => {
  localStorage.setItem(KEY, raw);
  expect(cachedFeed("mia")).toBeNull();
});

it("never saves an answer the card cannot draw", async () => {
  localStorage.setItem(KEY, JSON.stringify(feed));
  vi.mocked(request).mockResolvedValue({});
  await expect(StudyFeedAPI.get("mia")).rejects.toThrow();
  expect(cachedFeed("mia")).toEqual(feed);
});
