import { afterEach, beforeEach, expect, it, vi } from "vitest";

const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../sync", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t", request: net.request }));
import { saveWordings } from "./edit";
import { overrideMessages, setOverrides } from "./index";

const keys = ["skills.grade1-math.yourTurn", "skills.grade1-science.yourTurn", "skills.grade1-community.yourTurn"];
beforeEach(() => net.request.mockReset().mockResolvedValue({}));
afterEach(() => setOverrides({}));

it("corrects every copy, and Undo puts back what each one had", async () => {
  setOverrides({ km: { [keys[0]]: "មុន" } });
  const undo = await saveWordings("km", keys, "ថ្មី");
  expect(keys.map((k) => overrideMessages("km").get(k))).toEqual(["ថ្មី", "ថ្មី", "ថ្មី"]);
  await undo();
  expect(keys.map((k) => overrideMessages("km").get(k))).toEqual(["មុន", undefined, undefined]);
});

it("changes nothing when one copy cannot be saved, and puts back the others", async () => {
  net.request.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (options?.method === "PUT" && path.includes("science")) throw new Error("no");
  });
  await expect(saveWordings("km", keys, "ថ្មី")).rejects.toThrow("no");
  expect(keys.map((k) => overrideMessages("km").get(k))).toEqual([undefined, undefined, undefined]);
  const undone = net.request.mock.calls.filter(([, o]) => o?.method === "DELETE").map(([p]) => p);
  expect(undone).toHaveLength(2);
});
