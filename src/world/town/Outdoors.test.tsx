import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { OutdoorsProvider, OutdoorView } from "./Outdoors";

const world = vi.hoisted(() => ({ made: 0, gone: 0, look: vi.fn() }));
const house = { name: "house" }, city = { name: "city" };
vi.mock("../../skills/kit/world3d/supportsWebGL", () => ({ supportsWebGL: () => true }));
vi.mock("../../skills/kit/world3d/World3D", () => ({ World3D: () => <p>its own world</p> }));
vi.mock("./TownWorld", async () => {
  const { useEffect } = await import("react");
  return {
    TownWorld: ({ onReady, paused }: { onReady(handle: unknown): void; paused: boolean }) => {
      useEffect(() => {
        world.made += 1;
        onReady({ look: world.look, house, city });
        return () => void (world.gone += 1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return <p data-testid="world">{paused ? "resting" : "awake"}</p>;
    },
  };
});

const view = (place: "house" | "city", onReady: (h: unknown) => void) => (
  <OutdoorView key={place} place={place} build={vi.fn() as never} label="" outfit={{} as never} fallback={<p>flat</p>} loading={<p>loading</p>} onReady={onReady as never} />
);
beforeEach(() => { world.made = world.gone = 0; world.look.mockClear(); });

it("keeps the same picture on screen while the pages change over it", async () => {
  const atHouse = vi.fn(), inCity = vi.fn();
  const page = (body: React.ReactNode, on = true) => <OutdoorsProvider on={on} learner="a">{body}</OutdoorsProvider>;
  const { rerender } = render(page(view("house", atHouse)));
  const picture = (await screen.findByTestId("world")).parentElement;
  expect(atHouse).toHaveBeenCalledWith(house);
  rerender(page(view("city", inCity)));
  expect(inCity).toHaveBeenCalledWith(city);
  expect(screen.queryByText("loading")).toBeNull();
  expect(screen.getByTestId("world").parentElement).toBe(picture);
  /* In the bedroom the world rests, and is there again at once. */
  rerender(page(<p>bedroom</p>));
  expect(world.gone).toBe(0);
  rerender(page(view("house", atHouse)));
  expect(atHouse).toHaveBeenCalledTimes(2);
  expect(world).toMatchObject({ made: 1, gone: 0 });
  rerender(page(<p>lesson</p>, false));
  expect(world.gone).toBe(1);
});

it("greets a page once even when React attaches it twice", async () => {
  const first = vi.fn(), then = vi.fn();
  const page = (body: React.ReactNode) => <StrictMode><OutdoorsProvider on learner="a">{body}</OutdoorsProvider></StrictMode>;
  const { rerender } = render(page(view("house", first)));
  await screen.findByTestId("world");
  await act(async () => rerender(page(view("city", then))));
  expect(then).toHaveBeenCalledOnce();
});

it("draws the page's own world where nothing is shared", () => {
  render(view("city", vi.fn()));
  expect(screen.getByText("its own world")).toBeTruthy();
});
