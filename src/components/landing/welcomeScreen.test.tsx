import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShopAPI } from "../../lib/shop";
import { WelcomeScreen } from "./WelcomeScreen";

vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));
vi.mock("../account/AccountForm", () => ({
  AccountForm: ({ initialMode }: { initialMode: string }) => <form aria-label={initialMode} />,
}));
vi.mock("../../skills/kit/world3d/supportsWebGL", () => ({ supportsWebGL: () => true }));
vi.mock("../../skills/kit/world3d/World3D", () => ({ prefersMotion: () => true }));
vi.mock("../onboarding/LiveCity", () => ({
  default: ({ avatar, silent }: { avatar: string; silent: boolean }) =>
    <canvas data-testid="tour" data-avatar={avatar} data-silent={silent} />,
}));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  ShopAPI.reset();
});

function viewport(wide: boolean) {
  const original = window.matchMedia;
  vi.spyOn(window, "matchMedia").mockImplementation(query => ({
    ...original(query), matches: query.startsWith("(min-width: 48rem)") && wide,
  }));
  vi.useFakeTimers({ shouldAdvanceTime: true });
}

it("keeps the collection's starter on the same city stage across both account forms", async () => {
  viewport(true);
  ShopAPI.update({
    items: [{ id: "welcome-fox", kind: "companion", value: "fox", access: "free", price: 0 }],
    starter: { version: 1, slots: { companion: "welcome-fox", top: "starter-top", pants: "starter-pants", shoes: "starter-shoes" } },
  });
  const { container } = render(<WelcomeScreen initialEntry="landing" />);
  expect(container.querySelector('img[src*="koda-full-fox"]')).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(1500));
  const tour = await screen.findByTestId("tour");
  expect(tour.dataset.avatar).toBe("fox");
  for (const [button, mode] of [[/sign in/i, "signIn"], [/start free/i, "signUp"]] as const) {
    fireEvent.click(screen.getAllByRole("button", { name: button })[0]);
    expect(screen.getByRole("form", { name: mode })).toBeTruthy();
    expect(screen.queryByText("Watch your child grow with Koda")).toBeNull();
    expect(screen.getByTestId("tour")).toBe(tour);
    expect(tour.dataset.silent).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(screen.getByTestId("tour")).toBe(tour);
    expect(tour.dataset.silent).toBe("false");
  }
});

it("skips 3D on phones and leaves the account form on its own", async () => {
  viewport(false);
  const { container } = render(<WelcomeScreen initialEntry="landing" />);
  await act(() => vi.advanceTimersByTimeAsync(1500));
  expect(screen.queryByTestId("tour")).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: /sign in/i })[0]);
  expect(screen.getByRole("form")).toBeTruthy();
  expect(container.querySelector("picture, canvas")).toBeNull();
});
