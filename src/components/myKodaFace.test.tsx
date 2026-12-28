import { act, fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useMyPicture } from "../lib/myPicture";
import { KodaFab } from "./KodaFab";

vi.mock("../lib/myPicture", () => ({ useMyPicture: vi.fn() }));
vi.mock("../utils/audio", () => ({ playSound: vi.fn() }));

it("uses the current full character on Home without mounting a 3D scene", () => {
  const onOpen = vi.fn();
  const views = () => <KodaFab inHomeBanner onOpen={onOpen} />;
  const { container, rerender, getByRole } = render(views());
  for (const [seed, file] of [
    [undefined, "koda-full-bear.webp"],
    ["koda:violet", "koda-full-violet.webp"],
    ["koda:bunny", "koda-full-bunny.webp"],
  ] as const) {
    vi.mocked(useMyPicture).mockReturnValue(seed);
    rerender(views());
    expect(container.querySelectorAll("img")).toHaveLength(1);
    for (const image of Array.from(container.querySelectorAll("img"))) expect(image.src).toContain(file);
    expect(container.querySelector("canvas")).toBeNull();
  }
  fireEvent.click(getByRole("button"));
  expect(onOpen).toHaveBeenCalledOnce();
});

it("shows a draggable full character in Plain view and the animated buddy in Room view", () => {
  vi.mocked(useMyPicture).mockReturnValue("koda:violet");
  const onOpen = vi.fn();
  const { container, rerender, getByRole } = render(<KodaFab plainView childLayout onOpen={onOpen} />);
  const button = getByRole("button");
  expect(button.querySelector("img")?.src).toContain("koda-full-violet.webp");
  expect(button.title).toContain("drag to move");
  expect(container.querySelector("canvas")).toBeNull();
  fireEvent.click(button);
  expect(onOpen).toHaveBeenCalledOnce();
  rerender(<KodaFab plainView={false} childLayout onOpen={onOpen} />);
  expect(getByRole("button")).toBe(button);
  expect(button.querySelector("img")?.src).toContain("koda-full-");
});

it("peeks after 20 idle seconds, pauses while held and restores without opening the room", () => {
  vi.useFakeTimers();
  try {
    const onOpen = vi.fn();
    const { getByRole, unmount } = render(<KodaFab plainView childLayout onOpen={onOpen} />);
    const buddy = getByRole("button");
    const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    advance(19_999);
    expect(getByRole("button")).toBe(buddy);
    fireEvent.pointerDown(buddy);
    advance(25_000);
    expect(getByRole("button")).toBe(buddy);
    fireEvent.pointerUp(window);
    advance(19_999);
    expect(getByRole("button")).toBe(buddy);
    advance(1);
    const peek = getByRole("button", { name: "Bring my character back" });
    expect([peek.style.top, peek.style.right, peek.style.bottom, peek.style.left]).toContain("0px");
    fireEvent.click(peek, { detail: 1 });
    expect(getByRole("button")).toBe(buddy);
    expect(onOpen).not.toHaveBeenCalled();
    advance(20_000);
    expect(getByRole("button")).not.toBe(buddy);
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

it("keeps keyboard focus visible and can peek from each edge", () => {
  vi.useFakeTimers();
  const random = vi.spyOn(Math, "random");
  try {
    const { getByRole, unmount } = render(<KodaFab plainView onOpen={vi.fn()} />);
    const buddy = getByRole("button");
    const wait = () => act(() => { vi.advanceTimersByTime(20_000); });
    buddy.focus();
    wait();
    expect(getByRole("button")).toBe(buddy);
    buddy.blur();
    for (const [index, edge] of (["left", "right", "top", "bottom"] as const).entries()) {
      random.mockReturnValue((index + 0.5) / 4);
      wait();
      const peek = getByRole("button", { name: "Bring my character back" });
      expect(peek.style[edge]).toBe("0px");
      fireEvent.click(peek, { detail: 1 });
    }
    unmount();
  } finally {
    random.mockRestore();
    vi.useRealTimers();
  }
});
