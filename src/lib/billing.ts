/**
 * What this family's plan covers.
 *
 * Read-only on the device, and never the thing that actually enforces anything.
 * The learner route refuses a fourth child and the tutor proxy refuses a call
 * whatever this says — a hidden button is a hint, the server is the rule. What
 * this is for is the *sentence*: telling a parent why the button is not there,
 * and what it would take to have it.
 *
 * Cached like the profile figures, and for the same reason. A tablet that
 * cannot reach the server should keep drawing the plan it last knew about
 * rather than silently demoting the family to free and hiding features they
 * have paid for.
 */

import { translate } from "./i18n";
import { ApiError, SessionAPI, accessToken, request } from "./sync";

export interface Entitlements {
  planId: string;
  planName: string;
  description: string;
  priceCents: number;
  currency: string;
  /** Feature ids this plan includes — ask with `has`, never by name. */
  features: string[];
  learnerLimit: number;
  learnersUsed: number;
  canAddLearner: boolean;
  /** What the subscription row says: "none", "active", "cancelled"… */
  status: string;
  renewsAt: string | null;
  source: string | null;
  /** Koda talk minutes per child per day: `null` no limit, `0` not in plan. Absent on an old cached answer. */
  kodaTalkMinutesPerDay?: number | null;
  /** Koda written questions per child per day, same meaning. */
  kodaWritingPerDay?: number | null;
}

/** Koda's AI help. The one feature that is sold today. */
export const AI_FEATURE = "ai.koda";

/** How many months a family pays for at a time. */
export const BILLING_MONTHS = [3, 6, 12] as const;
export type BillingMonths = (typeof BILLING_MONTHS)[number];

/** "3 months", "1 year". */
export const periodLabel = (months: number): string =>
  months === 12 ? translate("admin.billingPeriods.year") : translate("admin.billingPeriods.months", { count: months });

/** A plan as the catalogue describes it — what a family is choosing between. */
export interface Plan {
  planId: string;
  name: string;
  description: string;
  priceCents: number;
  /** The price of three months, in cents, and the percent off longer ones (`null` is not on sale). */
  price3Cents: number;
  discount6: number | null;
  discount12: number | null;
  /** What each length then costs, in cents; `null` is not on sale. */
  periodPrices: Record<BillingMonths, number | null>;
  currency: string;
  learnerLimit: number;
  features: string[];
  order: number;
  kodaTalkMinutesPerDay?: number | null;
  kodaWritingPerDay?: number | null;
}

/**
 * A plan this family has asked for and not yet been given.
 *
 * Not an entitlement, and deliberately kept apart from one: `Entitlements` is
 * what the app may *do*, and a want must never be mistaken for a grant. Nothing
 * unlocks because this is set.
 */
export interface UpgradeRequest {
  planId: string;
  planName: string;
  months: number | null;
  requestedAt: string;
}

export interface BillingPayment {
  reference: string;
  planName: string;
  months: number;
  amountCents: number;
  currency: string;
  paidAt: string;
  status: "paid" | "refunded";
  sandbox?: boolean;
}

export interface PaymentHistory {
  payments: BillingPayment[];
  hasMore: boolean;
}

export interface SandboxCheckout {
  reference: string;
  planName: string;
  months: number;
  amountCents: number;
  currency: string;
  expiresAt: string;
  status: "pending" | "paid" | "closed";
  qrImage: string | null;
  deepLink: string | null;
}

export interface SandboxCheckoutState {
  available: boolean;
  checkout: SandboxCheckout | null;
}

/**
 * What a device shows before it has heard, and when it never will.
 *
 * Free rather than generous: a device that cannot reach the server should not
 * offer a paid feature it will then be refused, which reads as a broken app
 * rather than as an unpaid one.
 */
export const FREE_ENTITLEMENTS: Entitlements = {
  planId: "free",
  planName: "Free",
  description: "",
  priceCents: 0,
  currency: "USD",
  features: [],
  learnerLimit: 1,
  learnersUsed: 0,
  canAddLearner: true,
  status: "none",
  renewsAt: null,
  source: null,
};

const CACHE_KEY = "koda_entitlements_v1";

let current: Entitlements | null = null;
/* The in-memory row is just as account-scoped as the localStorage cache.
 * Without its owner beside it, signing out could leave a paid family's row in
 * memory and the signed-out/free experience would keep passing feature gates
 * until the page was reloaded. */
let currentSubject: string | null = null;
let version = 0;
const listeners = new Set<() => void>();

const notify = () => {
  version += 1;
  for (const cb of listeners) cb();
};

/** Whose plan this is — cached per family, since a tablet is shared. */
const subject = (): string | null => SessionAPI.current()?.familyId ?? null;

const readCache = (key: string): Entitlements | null => {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Record<string, Entitlements>;
    return all[key] ?? null;
  } catch {
    return null;
  }
};

const writeCache = (key: string, value: Entitlements): void => {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Record<string, Entitlements>;
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...all, [key]: value }));
  } catch {
    /* A blocked store costs this device its offline copy and nothing else. */
  }
};

/**
 * A paid plan whose end date has passed is the free plan, whatever the server
 * last said.
 *
 * The server already stops honouring it (`services/entitlements.py`), but this
 * device keeps the last answer for offline use, and that copy never expired: a
 * tablet left open, or offline, past the end date kept every paid feature. No
 * end date is an open-ended grant, and staff are off the catalogue.
 */
const lapsed = (row: Entitlements, now = Date.now()): boolean =>
  row.planId !== FREE_ENTITLEMENTS.planId &&
  row.planId !== "staff" &&
  row.renewsAt !== null &&
  Date.parse(row.renewsAt) <= now;

const honoured = (row: Entitlements): Entitlements =>
  lapsed(row)
    ? {
        ...FREE_ENTITLEMENTS,
        learnersUsed: row.learnersUsed,
        canAddLearner: row.learnersUsed < FREE_ENTITLEMENTS.learnerLimit,
        status: "expired",
      }
    : row;

/* Flip the screens at the moment a plan runs out, not at the next reload, and
   ask the server then: a renewal may already be there. */
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
let armedFor: string | null = null;
/** setTimeout's ceiling (~24.8 days); a later end is re-armed when this fires. */
const MAX_DELAY = 2_147_483_647;
const armExpiry = (row: Entitlements): void => {
  const ends = row.renewsAt && !lapsed(row) ? Date.parse(row.renewsAt) : NaN;
  const key = Number.isFinite(ends) ? `${row.planId}@${row.renewsAt}` : null;
  if (key === armedFor) return;
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = null;
  armedFor = key;
  if (!key) return;
  expiryTimer = setTimeout(() => {
    expiryTimer = null;
    armedFor = null;
    notify();
    void Billing.refresh();
  }, Math.min(Math.max(ends - Date.now(), 0) + 1_000, MAX_DELAY));
};

export const Billing = {
  version: () => version,

  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },

  /** The plan in force, as far as this device knows. */
  current(): Entitlements {
    const key = subject();
    const row = current && currentSubject === key ? current : (key && readCache(key)) || FREE_ENTITLEMENTS;
    armExpiry(row);
    return honoured(row);
  },

  /** Whether the plan includes a feature. The question every gate asks. */
  has(feature: string): boolean {
    return Billing.current().features.includes(feature);
  },

  /**
   * The plan's daily Koda limit: `null` no limit, `0` not in the plan, and
   * `undefined` when this device's copy predates limits (ask `has` instead).
   */
  kodaLimit(kind: "talk" | "writing"): number | null | undefined {
    const row = Billing.current();
    return kind === "talk" ? row.kodaTalkMinutesPerDay : row.kodaWritingPerDay;
  },

  /** Re-read from the server. Never throws — offline keeps the last answer. */
  async refresh(): Promise<Entitlements> {
    try {
      const key = subject();
      const token = await accessToken();
      if (!token) return Billing.current();
      const row = await request<Entitlements>("/billing/me", { token });
      /* An account change while this request was in flight must not install the
       * previous family's plan into the new account's memory slot. */
      if (subject() !== key) return Billing.current();
      current = row;
      currentSubject = key;
      if (key) writeCache(key, row);
      notify();
      return row;
    } catch (error) {
      void (error as ApiError);
      return Billing.current();
    }
  },

  /** Adopt a row a screen already fetched — a grant, or a learner just added. */
  adopt(row: Entitlements): void {
    current = row;
    const key = subject();
    currentSubject = key;
    if (key) writeCache(key, row);
    notify();
  },

  /** Forget it on sign-out, so the next account never inherits this plan. */
  clear(): void {
    current = null;
    currentSubject = null;
    notify();
  },

  /** Every plan on offer, cheapest first. Not cached: read when a card opens. */
  async plans(): Promise<Plan[]> {
    const token = await accessToken();
    if (!token) return [];
    const body = await request<{ plans: Plan[] }>("/billing/plans", { token });
    return [...body.plans].sort((a, b) => a.order - b.order || a.priceCents - b.priceCents);
  },

  async paymentHistory(page: number, signal?: AbortSignal): Promise<PaymentHistory> {
    const token = await accessToken();
    return request<PaymentHistory>(`/billing/payments?page=${page}`, { token, signal });
  },

  async sandboxCheckout(): Promise<SandboxCheckoutState> {
    const token = await accessToken();
    return request<SandboxCheckoutState>("/billing/checkout", { token });
  },

  async startSandboxCheckout(planId: string, months: BillingMonths): Promise<SandboxCheckout> {
    const token = await accessToken();
    return request<SandboxCheckout>("/billing/checkout", { method: "POST", token, body: { planId, months } });
  },

  async checkSandboxCheckout(reference: string): Promise<SandboxCheckout> {
    const token = await accessToken();
    return request<SandboxCheckout>(`/billing/checkout/${encodeURIComponent(reference)}/check`, {
      method: "POST", token,
    });
  },

  /** What this family has already asked for, if anything. */
  async upgradeRequest(): Promise<UpgradeRequest | null> {
    try {
      const token = await accessToken();
      if (!token) return null;
      const body = await request<{ request: UpgradeRequest | null }>("/billing/upgrade", { token });
      return body.request;
    } catch (error) {
      // A card that cannot read the ask should still draw the plan. Failing
      // quietly here shows an Upgrade button; failing loudly shows an error
      // where a parent expected their plan.
      void (error as ApiError);
      return null;
    }
  },

  /**
   * Ask to be moved onto a plan.
   *
   * Records the want — it does not move the plan, and the entitlement is
   * untouched until somebody grants it. Throws, unlike the read above: a
   * parent who pressed a button has to be told if it did not land.
   */
  async requestUpgrade(planId: string, months: BillingMonths): Promise<UpgradeRequest | null> {
    const token = await accessToken();
    const body = await request<{ request: UpgradeRequest | null }>("/billing/upgrade", {
      method: "POST",
      token,
      body: { planId, months },
    });
    return body.request;
  },

  /** Withdraw the ask. */
  async cancelUpgrade(): Promise<void> {
    const token = await accessToken();
    await request("/billing/upgrade", { method: "DELETE", token });
  },
};

/** How much less than paying three months at a time, in percent. */
export const savingPercent = (plan: Pick<Plan, "discount6" | "discount12">, months: BillingMonths): number =>
  (months === 6 ? plan.discount6 : months === 12 ? plan.discount12 : 0) ?? 0;

/** The same sum the server does (`period_prices`), for a price still being typed. */
export const periodPrices = (plan: Pick<Plan, "price3Cents" | "discount6" | "discount12">): Plan["periodPrices"] => {
  const base = plan.price3Cents;
  const less = (times: number, percent: number | null) =>
    percent === null || !base ? null : Math.floor((base * times * (100 - percent) + 50) / 100);
  return { 3: base || null, 6: less(2, plan.discount6), 12: less(4, plan.discount12) };
};

/** Money as a person writes it: 500 -> "$5". */
export const formatPrice = (cents: number, currency = "USD"): string => {
  const symbol = currency === "USD" ? "$" : `${currency} `;
  return cents % 100 === 0 ? `${symbol}${cents / 100}` : `${symbol}${(cents / 100).toFixed(2)}`;
};

/*
 * Ask again when the app comes back to the front, at most every five minutes.
 *
 * The plan used to be read once, when an account appeared. A family that
 * renewed on a parent's phone, or whose plan ran out while a tablet sat on the
 * Home screen for a week, saw the old answer until somebody reloaded.
 */
const RECHECK_MS = 5 * 60_000;
let lastCheck = 0;
if (typeof window !== "undefined") {
  const recheck = () => {
    if (document.visibilityState !== "visible" || Date.now() - lastCheck < RECHECK_MS) return;
    lastCheck = Date.now();
    void Billing.refresh();
  };
  window.addEventListener("focus", recheck);
  document.addEventListener("visibilitychange", recheck);
}
