import { useState, useSyncExternalStore } from "react";
import { Gift } from "lucide-react";

import { FREE_OFFER_SETTING, OFFER_MONTHS, offerDay, offerReady, parseFreeOffer, type FreeOffer } from "../../lib/freeOffer";
import { useT } from "../../lib/i18n";
import { type ApiError, accessToken, request } from "../../lib/sync";
import { System, cacheSystemSetting } from "../../lib/sync/system";
import { themeSystem } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { UIButton, UIInput, UISectionHeader, UISelect, UIToggleRow } from "../ui";
import { Choices } from "./SettingControls";

const WHO: FreeOffer["who"][] = ["new", "everyone"];

/** The owner's free offer: on or off, who gets which plan, and for how long. */
export function FreeOfferPanel({ plans }: { plans: { planId: string; name: string }[] }) {
  const { t, language } = useT();
  const saved = useSyncExternalStore(System.subscribe, System.snapshot)[FREE_OFFER_SETTING];
  const [draft, setDraft] = useState<FreeOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const offer = draft ?? parseFreeOffer(saved);
  const paid = plans.filter((plan) => plan.planId !== "free");
  const planName = paid.find((plan) => plan.planId === offer.planId)?.name ?? offer.planId;

  const set = (change: Partial<FreeOffer>) => {
    setResult(null);
    setDraft({ ...offer, ...change });
  };

  const save = async () => {
    setBusy(true);
    setResult(null);
    try {
      const row = await request<{ value: string }>(`/system/settings/${FREE_OFFER_SETTING}`, {
        method: "PATCH", token: await accessToken(), body: { value: JSON.stringify(offer) },
      });
      cacheSystemSetting(FREE_OFFER_SETTING, row.value);
      setDraft(null);
      setResult({ ok: true, text: t(offer.on ? "admin.freeOffer.savedOn" : "admin.freeOffer.savedOff") });
      playSound("pop");
    } catch (error) {
      setResult({ ok: false, text: (error as ApiError).message });
    } finally {
      setBusy(false);
    }
  };

  const summary = !offerReady(offer)
    ? t("admin.freeOffer.needsDates")
    : offer.who === "everyone"
      ? t("admin.freeOffer.everyoneGets", { plan: planName, start: offerDay(offer.start, language), until: offerDay(offer.until!, language) })
      : offer.until
        ? t("admin.freeOffer.newGetsUntil", { plan: planName, count: offer.months, start: offerDay(offer.start, language), until: offerDay(offer.until, language) })
        : t("admin.freeOffer.newGets", { plan: planName, count: offer.months, start: offerDay(offer.start, language) });

  return (
    <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-4`)}>
      <UISectionHeader
        title={t("admin.freeOffer.title")}
        subtitle={t("admin.freeOffer.subtitle")}
        icon={<Gift className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
      />
      <UIToggleRow
        title={t("admin.freeOffer.on")}
        description={t("admin.freeOffer.onHint")}
        checked={offer.on}
        onChange={() => set({ on: !offer.on })}
        tone="emerald"
      />
      {offer.on && (
        <>
          <div className="space-y-1.5">
            <p className="koda-admin-label text-ink">{t("admin.freeOffer.who")}</p>
            <Choices
              options={WHO}
              value={offer.who}
              ariaLabel={t("admin.freeOffer.who")}
              keyOf={(who) => who}
              labelOf={(who) => t(who === "new" ? "admin.freeOffer.whoNew" : "admin.freeOffer.whoEveryone")}
              onSelect={(who) => set({ who })}
            />
          </div>
          {offer.who === "new" && (
            <div className="space-y-1.5">
              <p className="koda-admin-label text-ink">{t("admin.freeOffer.howLong")}</p>
              <Choices<number>
                options={[...OFFER_MONTHS]}
                value={offer.months}
                ariaLabel={t("admin.freeOffer.howLong")}
                keyOf={String}
                labelOf={(count) => t("admin.billingPeriods.months", { count })}
                onSelect={(months) => set({ months })}
              />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="koda-admin-label text-ink">{t("admin.freeOffer.plan")}</span>
              <UISelect value={offer.planId} onChange={(e) => set({ planId: e.target.value })}>
                {paid.map((plan) => <option key={plan.planId} value={plan.planId}>{plan.name}</option>)}
              </UISelect>
            </label>
            <label className="block space-y-1.5">
              <span className="koda-admin-label text-ink">
                {t(offer.who === "new" ? "admin.freeOffer.joinFrom" : "admin.freeOffer.firstDay")}
              </span>
              <UIInput type="date" value={offer.start} onChange={(e) => set({ start: e.target.value })} />
            </label>
            <label className="block space-y-1.5">
              <span className="koda-admin-label text-ink">
                {t(offer.who === "new" ? "admin.freeOffer.joinUntil" : "admin.freeOffer.lastDay")}
              </span>
              <UIInput type="date" min={offer.start} value={offer.until ?? ""} onChange={(e) => set({ until: e.target.value || null })} />
            </label>
          </div>
          <p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">{summary}</p>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <UIButton variant="primary" size="sm" isLoading={busy} disabled={!draft || (offer.on && !offerReady(offer))} onClick={() => void save()}>
          {t("admin.freeOffer.save")}
        </UIButton>
        {result && <p role={result.ok ? "status" : "alert"} className={themeSystem.flash(result.ok ? "success" : "error")}>{result.text}</p>}
      </div>
    </section>
  );
}
