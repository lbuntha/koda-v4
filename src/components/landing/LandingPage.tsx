import React from "react";
import { ArrowRight, KeyRound } from "lucide-react";

import { SvgMarkup, getSvgAsset, type SvgAssetId } from "../../assets/svg";
import housePicture from "../../assets/welcome/house.webp";
import libraryPicture from "../../assets/welcome/library.webp";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { LanguageSwitch } from "../account/SignInScreen";
import { CityStage } from "../onboarding/CityStage";
import { UIButton } from "../ui";
import { KodaWordmark } from "../ui/KodaWordmark";

/**
 * The front door, for a family who has never seen Koda.
 *
 * The first screen is the place itself: Koda City, with Koda waving, one
 * promise and two doors — a parent starts free, a child with a code goes
 * straight in. Below it, for whoever scrolls: what is inside, what a parent
 * gets to see, and the worries a parent arrives with.
 *
 * Nothing here promises more than the app does.
 */

const PLACES = [
  { key: "library", picture: libraryPicture },
  { key: "house", picture: housePicture },
] as const;

/** An example week, drawn in the report's own colours. */
const REPORT = [
  { key: "reading", width: "80%", tone: "bg-violet-600" },
  { key: "math", width: "60%", tone: "bg-sky-600" },
  { key: "writing", width: "45%", tone: "bg-emerald-600" },
] as const;

const WORRIES: { key: string; icon: SvgAssetId }[] = [
  { key: "khmer", icon: "kit-languages" },
  { key: "fees", icon: "kit-piggy" },
  { key: "records", icon: "kit-report" },
  { key: "motivate", icon: "menu-learn" },
  { key: "ai", icon: "kit-hint" },
  { key: "safe", icon: "kit-shield" },
];

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="text-center text-2xl font-black tracking-tight text-ink sm:text-3xl">{children}</h2>
);

export const LandingPage: React.FC<{
  onStart: () => void;
  onSignIn: () => void;
  /** A child holding the code their parent gave them. */
  onChildCode: () => void;
}> = ({ onStart, onSignIn, onChildCode }) => {
  const { t } = useT();
  const go = (where: () => void) => () => {
    playSound("pop");
    where();
  };

  return (
    <div className="flex min-h-dvh w-full flex-col bg-canvas">
      {/* THE CITY — the whole first screen. Koda stands above the panel on a phone and tablet, beside it on a computer. */}
      <section className="relative flex h-dvh min-h-[540px] short:min-h-[340px] flex-col overflow-hidden">
        <CityStage live panel />

        <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-5">
          <span className="koda-glass rounded-2xl px-3 py-2">
            <KodaWordmark />
          </span>
          <div className="flex items-center gap-2">
            <LanguageSwitch />
            <button
              type="button"
              onClick={onSignIn}
              className="koda-glass koda-press min-h-11 cursor-pointer whitespace-nowrap rounded-2xl px-3 text-sm font-bold text-slate-900 sm:px-4"
            >
              {t("account.signIn")}
            </button>
          </div>
        </header>

        <div className="relative mx-auto mt-auto w-full max-w-6xl p-3 sm:p-6 beside:my-auto short:py-2">
          <div className="koda-glass-strong mx-auto max-w-md rounded-[2rem] p-5 text-center sm:p-7 beside:mx-0 beside:max-w-[42%] beside:text-left lg:beside:max-w-[440px] lg:beside:p-9 short:!p-4">
            <h1 className="text-[27px] font-black leading-tight tracking-tight !text-slate-900 text-balance sm:text-4xl lg:beside:text-5xl short:!text-2xl">
              {t("landing.hero.title")}
            </h1>
            <p className="mt-2 text-base font-semibold text-slate-700 lg:text-lg short:mt-1">{t("landing.hero.free")}</p>
            <UIButton variant="primary" size="lg" className="mt-4 w-full short:mt-2" onClick={go(onStart)}>
              {t("landing.start")}
              <ArrowRight aria-hidden />
            </UIButton>
            <button
              type="button"
              onClick={go(onChildCode)}
              className="mt-2 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl text-base font-bold text-violet-800 transition hover:bg-white/60"
            >
              <KeyRound className="size-5" aria-hidden />
              {t("landing.childCode")}
            </button>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-12 sm:px-6 lg:space-y-16 lg:py-16">
        <section>
          <SectionTitle>{t("landing.see.title")}</SectionTitle>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PLACES.map(({ key, picture }) => (
              <figure key={key} className={themeSystem.card("default", "overflow-hidden p-0")}>
                <img src={picture} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <figcaption className="p-4 text-lg font-black leading-snug text-ink">{t(`landing.see.${key}`)}</figcaption>
              </figure>
            ))}
            <div className={themeSystem.card("default", "flex flex-col p-5 sm:col-span-2 lg:col-span-1")}>
              <h3 className="text-lg font-black leading-snug text-ink">{t("landing.report.title")}</h3>
              <p className="mt-1 text-sm text-body">{t("landing.report.body")}</p>
              <dl className="my-auto space-y-4 py-5">
                {REPORT.map(({ key, width, tone }) => (
                  <div key={key}>
                    <dt className="text-sm font-bold text-ink">{t(`landing.report.${key}`)}</dt>
                    <dd aria-hidden className="mt-1.5 h-3.5 overflow-hidden rounded-full bg-surface-muted">
                      <span className={`block h-full rounded-full ${tone}`} style={{ width }} />
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-muted">{t("landing.report.example")}</p>
            </div>
          </div>
        </section>

        {/* THE WORRIES — each one a parent's own words, answered. */}
        <section>
          <SectionTitle>{t("landing.worries.title")}</SectionTitle>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {WORRIES.map(({ key, icon }) => (
              <li key={key} className={themeSystem.card("default", "flex items-start gap-4 p-4 sm:p-5")}>
                <span aria-hidden className="block size-12 shrink-0">
                  <SvgMarkup markup={getSvgAsset(icon) ?? ""} size="100%" />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-black leading-snug text-ink">{t(`landing.worries.${key}.q`)}</p>
                  <p className="mt-1 text-sm leading-relaxed text-body">{t(`landing.worries.${key}.a`)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mx-auto mt-8 max-w-sm text-center">
            <UIButton variant="primary" size="lg" className="w-full" onClick={go(onStart)}>
              {t("landing.start")}
              <ArrowRight aria-hidden />
            </UIButton>
            <p className="mt-2 text-sm font-semibold text-muted">{t("landing.hero.free")}</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <p className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 text-sm text-muted sm:px-6">
          <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span>© {new Date().getFullYear()} Koda</span>
            <a href="/privacy" className="font-semibold hover:text-ink hover:underline">{t("legal.privacy")}</a>
            <a href="/terms" className="font-semibold hover:text-ink hover:underline">{t("legal.terms")}</a>
          </span>
          <span>{t("landing.footer.made")}</span>
        </p>
      </footer>
    </div>
  );
};
