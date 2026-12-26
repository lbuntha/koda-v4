import { useEffect, useState } from "react";

import { translate } from "./i18n";
import { request } from "./sync/api";

/**
 * The free offer: a paid plan the owner gives for a time (Admin › Billing).
 *
 * The server decides who gets it (`services/free_offer.py`). This side writes
 * the setting, and says the promise in words, only while the offer is really on.
 */

export const FREE_OFFER_SETTING = "plan.freeOffer";
export const OFFER_MONTHS = [1, 2, 3, 6, 12] as const;

export interface FreeOffer {
  on: boolean;
  /** Families that join between the dates, or every family without a paid plan. */
  who: "new" | "everyone";
  planId: string;
  /** For new families: how long each one gets, from the day it joins. */
  months: number;
  /** First and last day, `YYYY-MM-DD`, in Cambodia. */
  start: string;
  until: string | null;
}

/** What a visitor may be promised today. */
export type OpenOffer = Pick<FreeOffer, "who" | "months" | "until">;

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(new Date());

export function parseFreeOffer(raw: unknown): FreeOffer {
  const fresh: FreeOffer = { on: false, who: "new", planId: "family", months: 3, start: today(), until: null };
  try {
    return { ...fresh, ...(JSON.parse(String(raw)) as Partial<FreeOffer> | null) };
  } catch {
    return fresh;
  }
}

/** Whether the server would take it: the same rules as `FreeOffer` there. */
export const offerReady = (offer: FreeOffer): boolean =>
  !!offer.start && (offer.until ? offer.until >= offer.start : offer.who === "new");

export const offerDay = (day: string, language?: string): string =>
  new Intl.DateTimeFormat(language, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(day));

/** "Free for 3 months", or "Free until 30 June 2027". */
export const offerLine = (offer: OpenOffer, language?: string): string =>
  offer.who === "everyone" && offer.until
    ? translate("offer.until", { date: offerDay(offer.until, language) }, language)
    : translate("offer.months", { count: offer.months }, language);

export const openOffer = (): Promise<OpenOffer | null> =>
  request<OpenOffer | null>("/free-offer", { timeoutMs: 8_000 }).catch(() => null);

/** The offer open today, or null: none, not known yet, or no internet. */
export function useOpenOffer(): OpenOffer | null {
  const [offer, setOffer] = useState<OpenOffer | null>(null);
  useEffect(() => {
    let live = true;
    void openOffer().then((found) => live && setOffer(found));
    return () => {
      live = false;
    };
  }, []);
  return offer;
}
