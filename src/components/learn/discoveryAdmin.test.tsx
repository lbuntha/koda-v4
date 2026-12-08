import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { System } from "../../lib/sync/system";
import { request } from "../../lib/sync";
import { DISCOVERY_SETTING, parseDiscovery } from "../../lib/discovery";
import { DiscoveryAdminPanel } from "./DiscoveryAdminPanel";

vi.mock("../../lib/sync", async () => {
  const actual = await vi.importActual<typeof import("../../lib/sync")>("../../lib/sync");
  return { ...actual, accessToken: async () => "test-token", request: vi.fn() };
});

beforeEach(() => vi.mocked(request).mockReset());

const names = () => screen.getAllByRole("listitem").map((row) => row.querySelector("span.font-semibold")?.textContent);

describe("Admin → Discovery", () => {
  it("lists every tile in order, moves and hides one, and saves the whole list", async () => {
    vi.mocked(request).mockResolvedValueOnce({ [DISCOVERY_SETTING]: JSON.stringify({ items: [] }) });
    vi.mocked(request).mockImplementationOnce(async (_path, options) => ({ value: (options?.body as { value: string }).value }));
    render(<DiscoveryAdminPanel />);

    await waitFor(() => expect(names()).toContain("Word Guess"));
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    const before = names();

    fireEvent.click(screen.getByRole("button", { name: "Move Word Guess up" }));
    fireEvent.click(screen.getByRole("button", { name: "Hide Reading" }));
    expect(names().indexOf("Word Guess")).toBe(before.indexOf("Word Guess") - 1);
    expect(save.disabled).toBe(false);

    fireEvent.click(save);
    await screen.findByText("Saved. Every family sees the new Discovery page.");
    expect(request).toHaveBeenLastCalledWith(`/system/settings/${DISCOVERY_SETTING}`, expect.objectContaining({ method: "PATCH" }));
    const stored = parseDiscovery(System.snapshot()[DISCOVERY_SETTING]).items;
    expect(stored.map((item) => item.id)).toHaveLength(before.length);
    expect(stored.find((item) => item.id === "books")).toEqual({ id: "books", hidden: true });
  });

  it("will not let anyone edit after a failed load", async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error("offline"));
    render(<DiscoveryAdminPanel />);
    await screen.findByRole("alert");
    expect((screen.getByRole("button", { name: "Reset to default" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("previews a gradient SVG for Word Guess and saves a replacement from Image Studio", async () => {
    vi.mocked(request).mockResolvedValueOnce({ [DISCOVERY_SETTING]: JSON.stringify({ items: [] }) });
    vi.mocked(request).mockImplementationOnce(async (_path, options) => ({ value: (options?.body as { value: string }).value }));
    render(<DiscoveryAdminPanel />);

    const wordGuess = (await screen.findByText("Word Guess")).closest("li")!;
    expect(wordGuess.querySelector("linearGradient")).not.toBeNull();
    fireEvent.click(within(wordGuess).getByRole("button", { name: "Edit" }));
    fireEvent.click(within(wordGuess).getByRole("button", { name: "Choose from Image Studio" }));
    const picker = screen.getByRole("dialog", { name: "Choose from Image Studio" });
    fireEvent.click(within(picker).getByRole("button", { name: "discovery-science" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("status");
    expect(parseDiscovery(System.snapshot()[DISCOVERY_SETTING]).items).toContainEqual({
      id: "game:word", picture: "discovery-science",
    });
  });
});
