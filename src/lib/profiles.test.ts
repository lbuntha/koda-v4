import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "./sync";

const account = (over: Partial<Session>): Session => ({
  accessToken: "a", refreshToken: "r", expiresAt: 0, deviceId: "d", familyId: "f1", role: "owner", ...over,
});
const parent = account({ deviceId: "p", userId: "u1", displayName: "Buntha", avatarSeed: "koda:owl" });
const thana = account({ deviceId: "t", role: "child", learnerId: "thana", learnerName: "Thana", avatarSeed: "koda:bunny" });
const faces = {
  familyId: "f1",
  learners: [
    { id: "thana", displayName: "Thana", avatarSeed: "koda:fox" },
    { id: "ethan", displayName: "Ethan", avatarSeed: "koda:ethan" },
  ],
};

/** The page decides once as the module loads, so each open of the app is a fresh import. */
async function openApp(session: Session | null, accounts: Session[] = session ? [session] : []) {
  vi.resetModules();
  localStorage.setItem("koda_accounts_v1", JSON.stringify(accounts));
  if (session) {
    const { SessionAPI } = await import("./sync");
    vi.spyOn(SessionAPI, "current").mockReturnValue(session);
    vi.spyOn(SessionAPI, "accounts").mockReturnValue(accounts);
  }
  return import("./profiles");
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("the faces", () => {
  it("shows the parent and every child, opened here or not", async () => {
    const { profilesOf } = await openApp(null);
    expect(profilesOf(parent, [parent, thana], faces).map((p) => [p.kind, p.name, p.deviceId])).toEqual([
      ["adult", undefined, "p"], ["child", "Thana", "t"], ["child", "Ethan", undefined],
    ]);
  });

  it("keeps brothers and sisters off a child's own phone, and other families off this one", async () => {
    const { profilesOf } = await openApp(null);
    expect(profilesOf(thana, [thana], faces)).toHaveLength(1);
    const stranger = account({ deviceId: "x", familyId: "f2" });
    expect(profilesOf(parent, [parent, stranger], null)).toHaveLength(1);
  });

  it("has none for a student, or for staff with no children here", async () => {
    const { profilesOf } = await openApp(null);
    expect(profilesOf(account({ role: "student", learnerId: "s" }), [parent], faces)).toEqual([]);
    expect(profilesOf(account({ familyId: null }), [account({ familyId: null })], faces)).toEqual([]);
  });
});

it("counts staff as the grown-up on a device with their own children", async () => {
  const staff = account({ deviceId: "s", familyId: null, role: "core" });
  const { profilesOf } = await openApp(null);
  for (const now of [staff, thana]) {
    expect(profilesOf(now, [staff, thana], null).map((p) => p.kind)).toEqual(["adult", "child"]);
  }
});

describe("when the page shows", () => {
  it("opens on a shared device, and not again after a choice and a reload", async () => {
    let { ProfileGate } = await openApp(thana, [thana, parent]);
    expect(ProfileGate.isOpen()).toBe(true);
    ProfileGate.enter();
    ({ ProfileGate } = await openApp(thana, [thana, parent]));
    expect(ProfileGate.isOpen()).toBe(false);
    ProfileGate.show("Thana");
    expect([ProfileGate.isOpen(), ProfileGate.leftBy()]).toEqual([true, "Thana"]);
  });

  it("goes straight in with one profile, and has nothing to go back to", async () => {
    const { ProfileGate } = await openApp(thana);
    expect(ProfileGate.isOpen()).toBe(false);
    ProfileGate.show();
    expect(ProfileGate.isOpen()).toBe(false);
  });
});

describe("opening a face", () => {
  it("asks for the PIN when a parent's session is already the one on the device", async () => {
    const profiles = await openApp(parent, [parent, thana]);
    const { FamilyPin } = await import("./familyPin");
    vi.spyOn(FamilyPin, "isSet").mockResolvedValue(true);
    const verify = vi.spyOn(FamilyPin, "verify").mockResolvedValue();
    const [me] = profiles.currentProfiles();
    await expect(profiles.openProfile(me)).rejects.toMatchObject({ code: "pin_required" });
    expect(profiles.ProfileGate.isOpen()).toBe(true);
    await profiles.openProfile(me, "1234");
    expect(verify).toHaveBeenCalledWith("1234", undefined);
    expect(profiles.ProfileGate.isOpen()).toBe(false);
  });

  it("opens a child never opened here, and stays on the faces when that fails", async () => {
    localStorage.setItem("koda_family_faces_v1", JSON.stringify(faces));
    const profiles = await openApp(parent, [parent]);
    const { SessionAPI } = await import("./sync");
    const open = vi.spyOn(SessionAPI, "switchToChild").mockRejectedValue(new Error("no internet"));
    const ethan = profiles.currentProfiles()[2];
    await expect(profiles.openProfile(ethan)).rejects.toThrow("no internet");
    expect(open).toHaveBeenCalledWith("ethan", "Ethan");
    expect(sessionStorage.getItem("koda_profile_chosen_v1")).toBeNull();
  });
});

describe("when a profile stops", () => {
  it("asks after the limit, waits for a story, and does not wait for ever", async () => {
    const { idleState, CHILD_IDLE_MS: limit, LISTEN_MAX_MS } = await openApp(null);
    expect(idleState(limit - 1, limit, false, false)).toBe("busy");
    expect(idleState(limit, limit, false, false)).toBe("ask");
    expect(idleState(limit, limit, true, false)).toBe("busy");
    expect(idleState(LISTEN_MAX_MS, limit, true, false)).toBe("ask");
    // A tablet put down and picked up later: straight to the faces.
    expect(idleState(limit, limit, false, true)).toBe("gone");
  });
});
