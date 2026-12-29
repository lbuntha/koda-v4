import { useEffect, useState, useSyncExternalStore } from "react";

import { subscribeFamilyChanged } from "./childrenOverview";
import { FamilyPin } from "./familyPin";
import { accountAvatarSeed } from "./myPicture";
import { ApiError, SessionAPI, accessToken, request, type Session } from "./sync";
import type { FamilyLearner } from "./useFamilyLearners";
import { voiceSpeaking } from "./voiceActivity";

/**
 * The faces on "Who's learning today?", the first page on a shared device.
 *
 * A tablet with one profile goes straight in; the page is only for choosing.
 * The faces are the grown-ups signed in on this device and the family's
 * children. Only a grown-up's session may read the whole family, so the last
 * list one of them loaded is kept here, and shown only while a grown-up of that
 * family is still signed in on the device: a child's own phone never shows the
 * brothers and sisters.
 */
export interface Profile {
  /** `u:` a grown-up, `l:` a child. */
  key: string;
  kind: "adult" | "child";
  /** Absent for the only grown-up, who is simply "Parents". */
  name?: string;
  avatarSeed: string;
  deviceId?: string;
  learnerId?: string;
  /** A grown-up of this family, who can change its profiles. Staff cannot. */
  manages?: boolean;
}

const FACES_KEY = "koda_family_faces_v1";
const CHOSEN_KEY = "koda_profile_chosen_v1";
const TASK_KEY = "koda_profile_task_v1";

interface Faces {
  familyId: string;
  learners: FamilyLearner[];
  /** Whether the family had a PIN when last asked, for the lock on the face. */
  pin?: boolean;
}

const readJson = <T>(store: Storage, key: string): T | null => {
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};
const write = (store: Storage, key: string, value: unknown): void => {
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage blocked: the page shows again next time. */
  }
};

export function familyFaces(familyId?: string | null): Faces | null {
  const faces = readJson<Faces>(localStorage, FACES_KEY);
  return familyId && faces?.familyId === familyId && Array.isArray(faces.learners) ? faces : null;
}

const childOnDevice = (accounts: Session[]) => accounts.find((a) => a.role === "child" && a.familyId);

export function profilesOf(session: Session | null, accounts: Session[], faces: Faces | null): Profile[] {
  // A student's account is theirs alone.
  if (!session || session.role === "student") return [];
  // Staff belong to no family; on a device with their own children, they are that family's grown-up.
  const familyId = session.familyId ?? childOnDevice(accounts)?.familyId;
  if (!familyId) return [];
  const family = accounts.filter((a) => (a.familyId === familyId || (!a.familyId && !a.learnerId)) && a.role !== "student");
  const adults = family.filter((a) => !a.learnerId);
  const profiles: Profile[] = adults.map((a) => ({
    key: `u:${a.userId ?? a.deviceId}`,
    kind: "adult",
    name: adults.length > 1 ? a.displayName : undefined,
    avatarSeed: accountAvatarSeed(a),
    deviceId: a.deviceId,
    manages: Boolean(a.familyId),
  }));
  const opened = new Map(family.filter((a) => a.learnerId).map((a) => [a.learnerId!, a]));
  if (adults.length && faces) {
    for (const child of faces.learners) {
      profiles.push({
        key: `l:${child.id}`, kind: "child", name: child.displayName, avatarSeed: child.avatarSeed,
        learnerId: child.id, deviceId: opened.get(child.id)?.deviceId,
      });
      opened.delete(child.id);
    }
  }
  for (const [learnerId, a] of opened) {
    profiles.push({ key: `l:${learnerId}`, kind: "child", name: a.learnerName, avatarSeed: accountAvatarSeed(a), learnerId, deviceId: a.deviceId });
  }
  return profiles;
}

export const currentProfiles = (): Profile[] => {
  const session = SessionAPI.current();
  return profilesOf(session, SessionAPI.accounts(), familyFaces(session?.familyId));
};

/* ---------- whether the page is up ---------- */

const listeners = new Set<() => void>();
const say = () => listeners.forEach((fn) => fn());
const chosen = () => {
  try {
    return sessionStorage.getItem(CHOSEN_KEY) !== null;
  } catch {
    return true;
  }
};

/*
 * Decided once, as the app opens. The choice lives in sessionStorage, which a
 * reload keeps (switching reloads) and closing the app clears. Anything that
 * makes a second profile later (signing in, adding a child) is a person already
 * using Koda, so the page never drops on them.
 */
let open = false;
/** Who was learning when the time ran out, to say why the page is back. */
let leftBy: string | null = null;
if (typeof window !== "undefined") {
  open = !chosen() && currentProfiles().length > 1;
  if (!open) write(sessionStorage, CHOSEN_KEY, 1);
}

export const ProfileGate = {
  isOpen: () => open,
  leftBy: () => leftBy,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  /** Back to the faces. Nobody is signed out. */
  show(by: string | null = null): void {
    if (currentProfiles().length < 2) return;
    open = true;
    leftBy = by;
    write(sessionStorage, CHOSEN_KEY, null);
    say();
  },
  enter(): void {
    open = false;
    leftBy = null;
    write(sessionStorage, CHOSEN_KEY, 1);
    say();
  },
};

/** The faces now, read again when somebody signs in, switches or adds a child. */
export function useProfiles(): Profile[] {
  const [list, setList] = useState(currentProfiles);
  useEffect(() => {
    const read = () => setList(currentProfiles());
    read();
    const off = [ProfileGate.subscribe(read), SessionAPI.subscribe(read)];
    return () => off.forEach((stop) => stop());
  }, []);
  return list;
}

export const useProfileGate = (): boolean => useSyncExternalStore(ProfileGate.subscribe, ProfileGate.isOpen);

/* ---------- opening one ---------- */

/** What a grown-up asked for from "Manage profiles"; the app opens it once inside. */
export type ProfileTask = { kind: "child"; learnerId: string } | { kind: "add" } | { kind: "me" };

export function takeProfileTask(): ProfileTask | null {
  const task = readJson<ProfileTask>(sessionStorage, TASK_KEY);
  if (task) write(sessionStorage, TASK_KEY, null);
  return task;
}

/** Staff have no family PIN of their own: a child's account on the device answers for the family. */
async function pinToken(): Promise<string | null | undefined> {
  const child = SessionAPI.current()?.familyId ? undefined : childOnDevice(SessionAPI.accounts());
  return child && SessionAPI.tokenOf(child.deviceId);
}

/** For the lock on a grown-up's face: the last answer at once, then the server's. */
export function useFamilyPinSet(): boolean {
  const [set, setSet] = useState(() => familyFaces(SessionAPI.current()?.familyId)?.pin === true);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const answer = await FamilyPin.isSet(await pinToken());
        if (live) setSet(answer);
      } catch {
        /* Offline: the last answer stands. */
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  return set;
}

/** Throws `pin_required` when this family's PIN has to be typed first. */
async function passPin(pin?: string): Promise<void> {
  const as = await pinToken();
  if (!pin) {
    // Offline this answers "no", as the account switch does: the PIN slows a
    // child down, and must not shut a parent out where there is no internet.
    if (await FamilyPin.isSet(as).catch(() => false)) throw new ApiError(401, "pin_required", "Ask a grown-up for the family PIN.");
    return;
  }
  await FamilyPin.verify(pin, as);
}

/** Checks the PIN alone, for "Manage profiles". */
export const checkFamilyPin = passPin;

export async function openProfile(profile: Profile, pin?: string, task?: ProfileTask): Promise<void> {
  const now = SessionAPI.current();
  const here = profile.kind === "adult" ? profile.deviceId === now?.deviceId : profile.learnerId === now?.learnerId;
  // From a child, `switchAccount` asks for the PIN itself.
  if (profile.kind === "adult" && !now?.learnerId) await passPin(pin);
  if (!here) {
    // Set before the switch, which ends in a reload.
    write(sessionStorage, CHOSEN_KEY, 1);
    write(sessionStorage, TASK_KEY, task ?? null);
    try {
      if (profile.deviceId && SessionAPI.accounts().some((a) => a.deviceId === profile.deviceId)) {
        await SessionAPI.switchAccount(profile.deviceId, pin);
      } else {
        await SessionAPI.switchToChild(profile.learnerId!, profile.name);
      }
    } catch (error) {
      write(sessionStorage, CHOSEN_KEY, null);
      write(sessionStorage, TASK_KEY, null);
      throw error;
    }
    return;
  }
  write(sessionStorage, TASK_KEY, task ?? null);
  ProfileGate.enter();
}

/* ---------- keeping the family's list ---------- */

/** Keeps the faces fresh while a grown-up is signed in. A child may only read themself. */
export async function refreshFamilyFaces(): Promise<void> {
  const session = SessionAPI.current();
  if (!session?.familyId || session.learnerId) return;
  try {
    const { learners } = await request<{ learners: FamilyLearner[] }>("/learners", { token: await accessToken() });
    const pin = await FamilyPin.isSet();
    if (SessionAPI.current()?.familyId !== session.familyId) return;
    write(localStorage, FACES_KEY, {
      familyId: session.familyId,
      learners: learners.map(({ id, displayName, avatarSeed }) => ({ id, displayName, avatarSeed })),
      pin,
    } satisfies Faces);
    say();
  } catch {
    /* Offline: the last list stands. */
  }
}

export function useFamilyFaces(session: Session | null): void {
  const adult = Boolean(session?.familyId && !session.learnerId && session.role !== "student");
  const who = session?.deviceId;
  useEffect(() => {
    if (!adult) return;
    void refreshFamilyFaces();
    return subscribeFamilyChanged(() => void refreshFamilyFaces());
  }, [adult, who]);
}

/* ---------- when a profile stops ---------- */

export const CHILD_IDLE_MS = 10 * 60_000;
export const ADULT_IDLE_MS = 5 * 60_000;
/** Koda may talk this long with nobody touching: a whole story, but not a room left talking to itself. */
export const LISTEN_MAX_MS = 30 * 60_000;
const LOOK_MS = 5_000;

export type Idle = "busy" | "ask" | "gone";

/** `ask` shows "Still learning?"; `gone` is a device that was put down, with nobody there to ask. */
export function idleState(quietMs: number, limitMs: number, speaking: boolean, justBack: boolean): Idle {
  if (quietMs < limitMs) return "busy";
  if (justBack) return "gone";
  return speaking && quietMs < LISTEN_MAX_MS ? "busy" : "ask";
}

const TOUCHES = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

/** True once the profile on screen has been quiet too long. `stay` starts the wait again. */
export function useStoppedLearning(active: boolean, limitMs: number, onGone: () => void): { asking: boolean; stay(): void } {
  const [asking, setAsking] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => {
    setAsking(false);
    if (!active) return;
    let last = Date.now();
    let waiting = true;
    const touched = () => {
      if (waiting) last = Date.now();
    };
    const look = (justBack: boolean) => {
      if (!waiting || document.visibilityState !== "visible") return;
      const state = idleState(Date.now() - last, limitMs, voiceSpeaking(), justBack);
      if (state === "busy") return;
      waiting = false;
      if (state === "gone") onGone();
      else setAsking(true);
    };
    const back = () => look(true);
    const timer = window.setInterval(() => look(false), LOOK_MS);
    TOUCHES.forEach((name) => window.addEventListener(name, touched, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(timer);
      TOUCHES.forEach((name) => window.removeEventListener(name, touched, { capture: true }));
      document.removeEventListener("visibilitychange", back);
    };
    // `onGone` is read when the time comes; a new function each render must not restart the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, limitMs, round]);
  return { asking: active && asking, stay: () => setRound((n) => n + 1) };
}
