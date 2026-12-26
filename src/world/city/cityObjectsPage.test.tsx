import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoinLedger } from "../../lib/coinLedger";
import { PreferencesAPI } from "../../lib/preferences";
import { XpLedger } from "../../lib/xpLedger";
import { KodaCityPage } from "./KodaCityPage";
import { discoveredCards } from "./signCards";

/* SC4-05: the page's object flows, with a stand-in 3D view (the test browser cannot draw 3D). */
const scene = vi.hoisted(() => ({
  lost: undefined as undefined | (() => void),
  handle: {
    objects: [],
    arrived: Promise.resolve(),
    travel: undefined,
    setFriends: vi.fn(),
    greet: vi.fn(),
    setRunning: vi.fn(),
    setRiding: vi.fn(),
    sit: vi.fn(async () => true),
    lookAt: vi.fn(async () => true),
    play: vi.fn(async () => true),
    getUp: vi.fn(),
    zoom: vi.fn(),
    kodaHead: () => null,
    wonder: vi.fn(),
  },
}));
vi.mock("../../skills/kit/world3d/World3D", () => ({
  World3D: ({ onReady, onPick, onLost }: { onReady(h: unknown): void; onPick(id: string): void; onLost(): void }) => {
    useEffect(() => { onReady(scene.handle); scene.lost = onLost; }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return (
      <div>
        {["object:bench-0", "object:sign-1", "object:garden-0", "object:playground-0", "koda"].map((id) => (
          <button key={id} type="button" onClick={() => onPick(id)}>{`tap ${id}`}</button>
        ))}
      </div>
    );
  },
}));

const learner = "objects-child";
function open() {
  const online = {
    enabled: true, connection: "ready" as const, friends: [] as const, publish: vi.fn(),
    alreadyOffered: () => false, dismiss: vi.fn(),
  };
  render(<KodaCityPage learner={learner} onBack={vi.fn()} onOpen={vi.fn()} online={online} />);
  return online;
}
const tap = (id: string) => act(async () => { fireEvent.click(screen.getByRole("button", { name: `tap object:${id}` })); });

beforeEach(() => {
  localStorage.clear();
  PreferencesAPI.update({ language: "en" });
  vi.clearAllMocks();
});

describe("City objects on the page (SC4-05)", () => {
  it("runs bench, sign, garden and playground, paying nothing and telling friends nothing private", async () => {
    const coins = CoinLedger.balance(learner), xp = XpLedger.total(learner);
    const online = open();

    await tap("bench-0");
    expect(await screen.findByText("Koda is having a rest.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Get up" }));
    expect(scene.handle.getUp).toHaveBeenCalled();

    await tap("sign-1");
    expect(await screen.findByText(/1\/20 found/)).toBeTruthy();
    expect(discoveredCards(learner).size).toBe(1);
    fireEvent.click(screen.getAllByRole("button", { name: "Done" })[0]);

    await tap("garden-0");
    expect(await screen.findByRole("heading", { name: "How many flowers?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    await tap("playground-0");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Spin" }));
    expect(scene.handle.play).toHaveBeenCalledWith("object:playground-0", "spin");

    // Friends only ever hear "in the city": no object, card or practice goes out.
    for (const [activity] of online.publish.mock.calls) {
      expect(Object.keys(activity).sort()).toEqual(["state"]);
      expect(activity.state).toBe("idle");
    }
    expect(CoinLedger.balance(learner)).toBe(coins);
    expect(XpLedger.total(learner)).toBe(xp);
  });

  it("speaks Khmer on every object card", async () => {
    PreferencesAPI.update({ language: "km" });
    open();
    await tap("bench-0");
    expect(await screen.findByText("Koda កំពុងសម្រាក។")).toBeTruthy();
    await tap("sign-1");
    expect(await screen.findByText(/រកឃើញ 1\/20/)).toBeTruthy();
    await tap("garden-0");
    expect(await screen.findByRole("heading", { name: "មានផ្កាប៉ុន្មាន?" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/world\.city\./);
  });

  it("closes the bench and playground when 3D stops, since no Koda is left to use them", async () => {
    open();
    await tap("bench-0");
    expect(await screen.findByText("Koda is having a rest.")).toBeTruthy();
    act(() => scene.lost?.());
    await waitFor(() => expect(screen.queryByText("Koda is having a rest.")).toBeNull());
    await tap("playground-0");
    expect(await screen.findByRole("menuitem", { name: "Dance" })).toBeTruthy();
    act(() => scene.lost?.());
    await waitFor(() => expect(screen.queryByRole("menuitem", { name: "Dance" })).toBeNull());
  });

  it("a tap on Koda runs, a second tap walks, and the rabbit button shows which", async () => {
    scene.handle.setRunning.mockClear();
    open();
    const rabbit = await screen.findByRole("button", { name: "Run" });
    expect(rabbit.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByText("tap koda"));
    expect(scene.handle.setRunning).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole("button", { name: "Run" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByText("tap koda"));
    expect(scene.handle.setRunning).toHaveBeenLastCalledWith(false);
    // Behind an open card the tap is only a hello.
    fireEvent.click(screen.getByRole("button", { name: "My City" }));
    fireEvent.click(screen.getByText("tap koda"));
    expect(scene.handle.setRunning).toHaveBeenLastCalledWith(false);
  });

  it("offers the scooter only to a child who owns one, in the colour they chose", async () => {
    open();
    await screen.findByRole("button", { name: "Run" });
    expect(screen.queryByRole("button", { name: "Scooter" })).toBeNull();
    cleanup();
    localStorage.setItem(`koda_coin_device_v1__${learner}:shop`, JSON.stringify({
      items: { "scooter-rose": 1 }, equipped: { ride: { id: "scooter-rose", at: "2026-12-25T00:00:00.000Z" } },
    }));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Scooter" }));
    expect(scene.handle.setRiding).toHaveBeenLastCalledWith("#e11d48", true);
    expect(screen.getByRole("button", { name: "Ring the bell" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Scooter" }));
    expect(scene.handle.setRiding).toHaveBeenLastCalledWith(null, true);
  });
});
