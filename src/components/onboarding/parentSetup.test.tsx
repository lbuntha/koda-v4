import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Parent setup, the two paths a parent takes after adding a child: a code for
 * the child's own device, and opening the child here behind a parent PIN.
 */

const request = vi.fn();
const switchToChild = vi.fn();
const pinSet = vi.fn();
const pinIsSet = vi.fn();

vi.mock("../../lib/sync", () => ({
  storageKeyFor: (kind: string, id: string) => kind + id,
  SyncEngine: { recordDoc: vi.fn() },
  ApiError: class ApiError extends Error {},
  accessToken: async () => "token",
  request: (...args: unknown[]) => request(...args),
  SessionAPI: { switchToChild: (...args: unknown[]) => switchToChild(...args) },
  useSession: () => ({ userId: "u1", email: "parent@example.com" }),
}));
vi.mock("../../lib/billing", () => ({ Billing: { refresh: vi.fn(async () => ({})) } }));
let plan = { planId: "family", planName: "Family", learnerLimit: 3, learnersUsed: 0 };
vi.mock("../../lib/useBilling", async (original) => ({ ...(await original<typeof import("../../lib/useBilling")>()), useBilling: () => plan }));
vi.mock("../../lib/familyPin", () => ({
  PIN_LENGTH: 4,
  isWellFormed: (pin: string) => /^\d{4}$/.test(pin),
  FamilyPin: { set: (pin: string) => pinSet(pin), isSet: () => pinIsSet() },
}));
vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));

vi.mock("../../lib/learningGrade", () => ({ saveLearningGrade: vi.fn() }));
vi.mock("./CityStage", () => ({ CityStage: () => null }));
vi.mock("./RecommendedPlan", () => ({
  RecommendedPlan: ({ onContinue }: { onContinue(first: string | null): void }) => (
    <>
      <button onClick={() => onContinue(null)}>as it is</button>
      <button onClick={() => onContinue("science")}>science first</button>
    </>
  ),
}));

const { ParentSetup } = await import("./ParentSetup");

beforeEach(() => {
  request.mockReset();
  switchToChild.mockReset().mockResolvedValue({});
  pinSet.mockReset().mockResolvedValue(undefined);
  pinIsSet.mockReset().mockResolvedValue(false);
  localStorage.clear();
  plan = { planId: "family", planName: "Family", learnerLimit: 3, learnersUsed: 0 };
});

const addDaraInGrade1 = async (plan = "as it is") => {
  request.mockResolvedValueOnce({ id: "l1", displayName: "Dara" });
  fireEvent.change(screen.getByLabelText("Child's name"), { target: { value: "Dara" } });
  fireEvent.click(screen.getByRole("button", { name: "Grade 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(await screen.findByRole("button", { name: plan }));
  await screen.findByText("Choose a parent PIN");
};

describe("ParentSetup", () => {
  it("asks only a name and a grade, and stores the grade as an age", async () => {
    render(<ParentSetup onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Child's name"), { target: { value: "Dara" } });
    expect((screen.getByRole("button", { name: "Continue" }) as HTMLButtonElement).disabled).toBe(true);

    await addDaraInGrade1();
    expect(request).toHaveBeenCalledWith(
      "/learners",
      expect.objectContaining({
        method: "POST",
        body: { displayName: "Dara", birthYear: new Date().getFullYear() - 6 },
      }),
    );
    expect(JSON.parse(localStorage.getItem("childSettingsl1")!).schoolGrade).toBe(1);
    expect((await import("../../lib/learningGrade")).saveLearningGrade).toHaveBeenCalledWith("l1", 1);
    expect(localStorage.getItem("koda.parentSetup.seen.u1")).toBe("1");
  });

  it("keeps the subject a parent put first, beside the grade", async () => {
    render(<ParentSetup onClose={vi.fn()} />);
    await addDaraInGrade1("science first");
    expect(JSON.parse(localStorage.getItem("childSettingsl1")!)).toMatchObject({ schoolGrade: 1, priorities: ["science"] });
  });

  it("opens the older grades on asking", () => {
    render(<ParentSetup onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Grade 9" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "7 to 12" }));
    expect(screen.getByRole("button", { name: "Grade 9" })).toBeTruthy();
  });

  it("takes a PIN once, on its own keys, then opens the child on this device", async () => {
    const onClose = vi.fn();
    render(<ParentSetup onClose={onClose} />);
    await addDaraInGrade1();
    for (const digit of ["1", "2", "3", "5"]) fireEvent.click(screen.getByRole("button", { name: digit }));
    fireEvent.click(screen.getByRole("button", { name: "Erase" }));
    fireEvent.keyDown(window, { key: "4" });
    fireEvent.click(screen.getByRole("button", { name: "Save PIN" }));
    await waitFor(() => expect(pinSet).toHaveBeenCalledWith("1234"));

    expect(await screen.findByText("It's Dara's turn!")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Let's go" }));
    await waitFor(() => expect(switchToChild).toHaveBeenCalledWith("l1", "Dara"));
    expect(onClose).toHaveBeenCalled();
  });

  it("gives a code and a QR for the child's own device, without a PIN", async () => {
    render(<ParentSetup onClose={vi.fn()} />);
    await addDaraInGrade1();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    request.mockResolvedValueOnce({ code: "ABCD2345", expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
    fireEvent.click(await screen.findByRole("button", { name: "Dara has another device" }));

    expect(await screen.findByText("ABCD2345")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Sign-in code for Dara" })).toBeTruthy();
    expect(request).toHaveBeenLastCalledWith("/learners/l1/join-code", expect.objectContaining({ method: "POST" }));
    expect(pinSet).not.toHaveBeenCalled();
  });

  it("does not ask for a PIN the family already has", async () => {
    pinIsSet.mockResolvedValue(true);
    render(<ParentSetup onClose={vi.fn()} />);
    request.mockResolvedValueOnce({ id: "l2", displayName: "Mia" });
    fireEvent.change(screen.getByLabelText("Child's name"), { target: { value: "Mia" } });
    fireEvent.click(screen.getByRole("button", { name: "Pre-K" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(await screen.findByRole("button", { name: "as it is" }));
    expect(await screen.findByText("It's Mia's turn!")).toBeTruthy();
  });

  it("says the plan is full instead of offering a child it cannot add", () => {
    plan = { planId: "free", planName: "Free", learnerLimit: 1, learnersUsed: 1 };
    const onOpenPlan = vi.fn();
    render(<ParentSetup onClose={vi.fn()} onOpenPlan={onOpenPlan} />);
    expect(screen.queryByLabelText("Child's name")).toBeNull();
    expect(screen.getByText("The Free plan is for 1 child. Choose a bigger plan to add more.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "See plans" }));
    expect(onOpenPlan).toHaveBeenCalled();
  });

  it("does not point a full Family plan to a bigger one", () => {
    plan = { planId: "family", planName: "Family", learnerLimit: 3, learnersUsed: 3 };
    render(<ParentSetup onClose={vi.fn()} onOpenPlan={vi.fn()} />);
    expect(screen.getByText("The Family plan is for up to 3 children.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "See plans" })).toBeNull();
  });
});
