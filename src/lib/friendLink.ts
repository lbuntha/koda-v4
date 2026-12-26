import { LeaderboardAPI, type BuddyInvite } from "./leaderboardApi";

/**
 * Friend links, on this device: `/?friend=KODA-ABC234`.
 *
 * The other parent may still have to sign in or sign up, so a code that
 * arrives on the address is kept until it is answered. The link a parent is
 * about to send is kept too: the server stores only its hash, so the device
 * that made it is the one place that can show it again.
 */

const CODE = /^KODA-[A-HJ-NP-Z2-9]{6}$/;
const PARAM = "friend";
const ARRIVED = "koda.friendLink.arrived";
const MADE = "koda.friendLink.made.";

export const cleanFriendCode = (value: string): string | null => {
  const code = value.trim().toUpperCase();
  return CODE.test(code) ? code : null;
};

export const friendLink = (code: string): string => `${window.location.origin}/?${PARAM}=${code}`;

/** Move a code from the address to this device, once, when the app starts. */
export const keepArrivedFriendCode = (): void => {
  try {
    const url = new URL(window.location.href);
    const value = url.searchParams.get(PARAM);
    if (value === null) return;
    const code = cleanFriendCode(value);
    if (code) localStorage.setItem(ARRIVED, code);
    url.searchParams.delete(PARAM);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch {
    /* Storage blocked: the code can still be typed on the Friends page. */
  }
};

export const arrivedFriendCode = (): string | null => {
  try {
    return cleanFriendCode(localStorage.getItem(ARRIVED) ?? "");
  } catch {
    return null;
  }
};

export const forgetArrivedFriendCode = (): void => {
  try {
    localStorage.removeItem(ARRIVED);
  } catch {
    /* nothing was kept */
  }
};

export interface MadeLink {
  id: string;
  code: string;
  expiresAt: string;
}

const readMade = (learnerId: string): MadeLink | null => {
  try {
    return JSON.parse(localStorage.getItem(MADE + learnerId) ?? "null") as MadeLink | null;
  } catch {
    return null;
  }
};

const writeMade = (learnerId: string, link: MadeLink | null): void => {
  try {
    if (link) localStorage.setItem(MADE + learnerId, JSON.stringify(link));
    else localStorage.removeItem(MADE + learnerId);
  } catch {
    /* the next opening makes a new link */
  }
};

/** Once sent, a link belongs to that friend: the next opening makes a fresh one. */
export const markLinkSent = (learnerId: string): void => writeMade(learnerId, null);

export interface LinksToSend {
  link: MadeLink;
  /** Links already sent and not used yet. */
  sent: BuddyInvite[];
}

const making = new Map<string, Promise<LinksToSend>>();

/** The link to show now (the unsent one if it still works) and the ones already sent. */
export const linksFor = (learnerId: string): Promise<LinksToSend> => {
  const running = making.get(learnerId);
  if (running) return running;
  const work = (async () => {
    const live = await LeaderboardAPI.invites(learnerId);
    const kept = readMade(learnerId);
    if (kept && live.some((invite) => invite.id === kept.id)) {
      return { link: kept, sent: live.filter((invite) => invite.id !== kept.id) };
    }
    const made = await LeaderboardAPI.createInvite(learnerId);
    const link: MadeLink = { id: made.id, code: made.code ?? "", expiresAt: made.expiresAt };
    writeMade(learnerId, link);
    return { link, sent: live };
  })().finally(() => making.delete(learnerId));
  making.set(learnerId, work);
  return work;
};
