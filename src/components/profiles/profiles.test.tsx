import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/sync";
import type { Profile } from "../../lib/profiles";
import { COUNT_FROM, StillLearning } from "./StillLearning";
import { WhoIsLearning } from "./WhoIsLearning";

const openProfile = vi.fn<(p: Profile, pin?: string, task?: unknown) => Promise<void>>();
const list: Profile[] = [
  { key: "u:1", kind: "adult", avatarSeed: "koda:owl", deviceId: "p", manages: true },
  { key: "l:thana", kind: "child", name: "Thana", avatarSeed: "koda:bunny", learnerId: "thana" },
];
vi.mock("../../lib/profiles", async (original) => ({
  ...await original<typeof import("../../lib/profiles")>(),
  useProfiles: () => list,
  currentProfiles: () => list,
  refreshFamilyFaces: async () => undefined,
  useFamilyPinSet: () => true,
  checkFamilyPin: async (pin?: string) => {
    if (!pin) throw new ApiError(401, "pin_required", "PIN");
  },
  openProfile: (...args: Parameters<typeof openProfile>) => openProfile(...args),
}));

afterEach(() => {
  vi.useRealTimers();
  openProfile.mockReset();
});
const type = (pin: string) => [...pin].forEach((n) => fireEvent.click(screen.getByRole("button", { name: n })));

describe("Who's learning today?", () => {
  it("lets a child in with one tap", async () => {
    openProfile.mockResolvedValue();
    render(<WhoIsLearning />);
    fireEvent.click(screen.getByRole("button", { name: "Thana" }));
    expect(screen.getByText("Hi, Thana!")).toBeTruthy();
    await waitFor(() => expect(openProfile).toHaveBeenCalledWith(list[1], undefined, undefined));
  });

  it("asks for the PIN on Parents, and says when it is wrong", async () => {
    openProfile.mockImplementation(async (_p, pin) => {
      if (!pin) throw new ApiError(401, "pin_required", "PIN");
      if (pin === "0000") throw new ApiError(401, "pin_invalid", "no");
    });
    render(<WhoIsLearning />);
    fireEvent.click(screen.getByRole("button", { name: "Parents" }));
    await screen.findByText("Enter the PIN to open Parents.");
    type("0000");
    expect((await screen.findByRole("alert")).textContent).toContain("not right");
    type("1234");
    await waitFor(() => expect(openProfile).toHaveBeenLastCalledWith(list[0], "1234", undefined));
  });

  it("takes the PIN once to manage, then opens that child's settings as the parent", async () => {
    openProfile.mockResolvedValue();
    render(<WhoIsLearning />);
    fireEvent.click(screen.getByRole("button", { name: "Manage profiles" }));
    await screen.findByText("Enter the PIN to manage profiles.");
    type("1234");
    fireEvent.click(await screen.findByRole("button", { name: "Edit Thana" }));
    await waitFor(() => expect(openProfile).toHaveBeenCalledWith(list[0], "1234", { kind: "child", learnerId: "thana" }));
  });
});

describe("Still learning?", () => {
  it("goes back to the faces when nobody answers", () => {
    vi.useFakeTimers();
    const leave = vi.fn();
    render(<StillLearning name="Thana" onStay={vi.fn()} onLeave={leave} />);
    for (let i = 0; i < COUNT_FROM - 1; i++) act(() => void vi.advanceTimersByTime(1000));
    expect(leave).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1000));
    expect(leave).toHaveBeenCalledWith(true);
  });

  it("stays when the child answers", () => {
    const stay = vi.fn();
    render(<StillLearning name="Thana" onStay={stay} onLeave={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Yes, keep going" }));
    expect(stay).toHaveBeenCalled();
  });
});
