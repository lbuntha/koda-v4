import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { request, may } = vi.hoisted(() => ({ request: vi.fn(), may: { write: true } }));
vi.mock("../lib/sync", async (original) => ({
  ...(await original<typeof import("../lib/sync")>()),
  accessToken: async () => "token",
  request,
  usePermissions: () => ({ can: () => may.write }),
}));

import { MusicStudioPage } from "./MusicStudioPage";
import { nameFrom, type Song } from "./musicStudioApi";

const SONG: Song = { id: "s1", name: { en: "River" }, mood: "calm", licence: null, owner: "", file: "a".repeat(64), seconds: 78, bytes: 900, status: "draft", issues: ["name", "licence"] };
let canPublish = true;
beforeEach(() => {
  may.write = true;
  canPublish = true;
  request.mockReset().mockImplementation(async (path: string, options?: { method?: string; body?: object }) => {
    if (path === "/music/studio") return { tracks: [SONG], canPublish };
    if (path === "/music/studio/s1" && options?.method === "PATCH") return { ...SONG, ...options.body, issues: [] };
    if (path === "/music/studio/s1/status") return { ...SONG, name: { en: "River", km: "ទន្លេ" }, status: "published", issues: [] };
    if (path === "/system/settings/music.scenes") return { value: (options!.body as { value: string }).value };
    return { tracks: [] };
  });
});

describe("Music Studio", () => {
  it("publishes a song only once it is named, sourced, and the owner says Koda may use it", async () => {
    render(<MusicStudioPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit River" }));
    const publish = screen.getByRole("button", { name: "Publish" });
    fireEvent.change(screen.getByLabelText("Name (Khmer)"), { target: { value: "ទន្លេ" } });
    fireEvent.click(screen.getByRole("checkbox"));
    expect(publish).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Where it comes from"), { target: { value: "bought" } });
    fireEvent.change(screen.getByLabelText("Who made it"), { target: { value: "A. Composer" } });
    /* The yes was for what it said before. */
    expect(publish).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(publish);
    expect(await screen.findByText("Published. Children can hear it now.")).toBeTruthy();
    expect(request).toHaveBeenCalledWith("/music/studio/s1", expect.objectContaining({ method: "PATCH", body: { name: { en: "River", km: "ទន្លេ" }, mood: "calm", licence: "bought", owner: "A. Composer" } }));
    expect(request).toHaveBeenCalledWith("/music/studio/s1/status", expect.objectContaining({ body: { status: "published", rights: true } }));
  });

  it("saves which mood each place plays", async () => {
    render(<MusicStudioPage />);
    const places = within(await screen.findByRole("region", { name: "Where it plays" }));
    fireEvent.change(places.getByLabelText("Koda City"), { target: { value: "calm" } });
    fireEvent.click(places.getByRole("button", { name: "Save places" }));
    await screen.findByText("Places saved.");
    const saved = request.mock.calls.find(([path]) => path === "/system/settings/music.scenes")![1];
    expect(JSON.parse(saved.body.value)).toMatchObject({ city: "calm", shop: "off" });
  });

  it("lets a creator edit but not publish or move music, and keeps everybody else out", async () => {
    canPublish = false;
    const { unmount } = render(<MusicStudioPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit River" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Publish" })).toBeNull());
    unmount();
    may.write = false;
    render(<MusicStudioPage />);
    expect(screen.queryByRole("button", { name: "Upload a song" })).toBeNull();
  });

  it("names a song after its file", () => expect(nameFrom("river_song-final.mp3")).toBe("river song final"));
});
