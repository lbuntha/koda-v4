import { beforeEach, describe, expect, it, vi } from "vitest";

const session = {
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: Date.now() + 60_000,
  deviceId: "device-a",
  familyId: "family-a",
  role: "parent",
};

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  localStorage.setItem("koda_session_v1", JSON.stringify(session));
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(null, { status: 204 }),
    ),
  );
});

describe("account-scoped entitlements", () => {
  it("does not keep a paid plan in memory after its family signs out", async () => {
    const { Billing, FREE_ENTITLEMENTS } = await import("./billing");
    const { SessionAPI } = await import("./sync");

    Billing.adopt({
      ...FREE_ENTITLEMENTS,
      planId: "family",
      planName: "Family",
      features: ["course.premium"],
    });
    expect(Billing.has("course.premium")).toBe(true);

    await SessionAPI.signOut();

    expect(Billing.current().planId).toBe("free");
    expect(Billing.has("course.premium")).toBe(false);
  });
});

describe("a plan that has run out", () => {
  it("is the free plan on this device once its end date passes, even from the saved copy", async () => {
    const { Billing, FREE_ENTITLEMENTS } = await import("./billing");
    Billing.adopt({
      ...FREE_ENTITLEMENTS,
      planId: "family",
      planName: "Family",
      features: ["course.premium", "ai.koda"],
      learnerLimit: 4,
      learnersUsed: 3,
      status: "active",
      renewsAt: new Date(Date.now() - 1_000).toISOString(),
    });

    expect(Billing.current().planId).toBe("free");
    expect(Billing.has("course.premium")).toBe(false);
    expect(Billing.has("ai.koda")).toBe(false);
    expect(Billing.current().status).toBe("expired");
    expect(Billing.current().canAddLearner).toBe(false);
  });

  it("keeps a plan that is still running, and an open-ended grant", async () => {
    const { Billing, FREE_ENTITLEMENTS } = await import("./billing");
    const paid = { ...FREE_ENTITLEMENTS, planId: "family", features: ["course.premium"] };
    Billing.adopt({ ...paid, renewsAt: new Date(Date.now() + 86_400_000).toISOString() });
    expect(Billing.has("course.premium")).toBe(true);
    Billing.adopt({ ...paid, renewsAt: null });
    expect(Billing.has("course.premium")).toBe(true);
  });

  it("turns off at the moment it runs out, without a reload", async () => {
    vi.useFakeTimers();
    try {
      const { Billing, FREE_ENTITLEMENTS } = await import("./billing");
      const seen = vi.fn();
      Billing.subscribe(seen);
      Billing.adopt({
        ...FREE_ENTITLEMENTS,
        planId: "family",
        features: ["course.premium"],
        renewsAt: new Date(Date.now() + 60_000).toISOString(),
      });
      expect(Billing.has("course.premium")).toBe(true);
      seen.mockClear();

      vi.advanceTimersByTime(62_000);

      expect(seen).toHaveBeenCalled();
      expect(Billing.has("course.premium")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
