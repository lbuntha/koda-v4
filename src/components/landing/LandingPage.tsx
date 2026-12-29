import React, { useEffect, useState } from "react";
import { ArrowRight, Check, KeyRound, Music, VolumeX } from "lucide-react";

import { SvgMarkup, getSvgAsset } from "../../assets/svg";
import bopha from "../../assets/models/koda-bopha-portrait.webp";
import bunny from "../../assets/models/koda-bunny-portrait.webp";
import dara from "../../assets/models/koda-dara-portrait.webp";
import fox from "../../assets/models/koda-fox-portrait.webp";
import owl from "../../assets/models/koda-owl-portrait.webp";
import penguin from "../../assets/models/koda-penguin-portrait.webp";
import rith from "../../assets/models/koda-rith-portrait.webp";
import sokha from "../../assets/models/koda-sokha-portrait.webp";
import libraryPicture from "../../assets/welcome/library.webp";
import book from "../../skills/kit/early/pictures/prek-book.webp";
import dice from "../../skills/kit/early/pictures/prek-dice.webp";
import flower from "../../skills/kit/early/pictures/prek-flower-big.webp";
import smallA from "../../skills/kit/early/pictures/prek-letter-small-a.webp";
import { gradeName } from "../../lib/grades";
import { calmPlayer } from "../../lib/calmSounds";
import { offerLine, useOpenOffer } from "../../lib/freeOffer";
import { useT } from "../../lib/i18n";
import { playSound } from "../../utils/audio";
import { LanguageSwitch } from "../account/SignInScreen";
import { UIButton, UIGradeIcon } from "../ui";
import { KodaWordmark } from "../ui/KodaWordmark";
import { CURRICULUM, TONES, lookOf, publishedSkills } from "./curriculum";

/**
 * The front door, for a family who has never seen Koda.
 *
 * The first screen is the place itself: Koda City, with Koda waving, one
 * promise and two doors — a parent starts free, a child with a code goes
 * straight in. Below it, for whoever scrolls: what each grade learns, how it
 * works, why families choose it, and what keeps a child safe.
 *
 * Every line is short, and nothing here promises more than the app does: a
 * subject is named only while its skill is published.
 */

/** An example week, drawn in the report's own colours. */
const REPORT = [
  { key: "reading", width: "80%", tone: "bg-violet-600" },
  { key: "math", width: "60%", tone: "bg-sky-600" },
  { key: "writing", width: "45%", tone: "bg-emerald-600" },
] as const;

const GRADES = [-1, 0, 1, 2, 3, 4, 5, 6];

const EVERY_AGE = [
  { key: "reading", picture: book },
  { key: "writing", picture: smallA },
  { key: "drawing", picture: flower },
  { key: "games", picture: dice },
] as const;

const WHY = ["think", "level", "languages", "progress", "enjoy", "offline"] as const;
const SAFE = ["ads", "data", "pin", "time", "sharing", "email"] as const;
const CREW = [owl, sokha, bunny, dara, fox, bopha, penguin, rith];

/** The catalog's name for a grade's topics. */
const topicsOf = (grade: number) => (grade < 0 ? "preK" : grade === 0 ? "k" : `g${grade}`);

/** Made on the device, as in the Shop: nothing to download. */
const TUNE = "sunny";
const MUSIC_VOLUME = 0.35;

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="text-3xl font-black leading-tight tracking-tight text-balance text-ink sm:text-4xl lg:text-5xl lg:leading-[1.15] [&:lang(km)]:!leading-[1.5]">{children}</h2>
);

const SECTION = "mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:py-24";

/** What each grade learns: pick one, see its subjects. Opens on Kindergarten, the fullest. */
function GradePath() {
  const { t } = useT();
  const [grade, setGrade] = useState(0);
  const [open, setOpen] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    void publishedSkills().then((ids) => live && setOpen(ids));
    return () => {
      live = false;
    };
  }, []);
  const subjects = CURRICULUM[grade].filter(({ skill }) => !open || open.includes(skill));

  return (
    <section className={SECTION}>
      <SectionTitle>{t("landing.learn.title")}</SectionTitle>
      <p className="mt-2 text-lg text-body">{t("landing.learn.body")}</p>
      <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {GRADES.map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={each === grade}
            onClick={() => {
              playSound("pop");
              setGrade(each);
            }}
            className={`koda-press flex min-h-[5.25rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-0.5 py-1.5 text-center text-xs font-bold leading-tight sm:text-[13px] ${
              each === grade ? "bg-violet-600 text-white" : "bg-surface-muted text-ink hover:bg-violet-100 dark:hover:bg-violet-950"
            }`}
          >
            <UIGradeIcon grade={each} className="size-10" />
            {gradeName(t, each)}
          </button>
        ))}
      </div>
      <ul aria-live="polite" className={`mt-4 grid gap-3 sm:grid-cols-2 ${subjects.length === 4 ? "" : "lg:grid-cols-3"}`}>
        {subjects.map(({ name, skill, lessons }) => {
          const look = lookOf(name);
          return (
            <li key={skill} className={`flex items-center gap-4 rounded-3xl p-4 text-ink sm:p-5 ${TONES[look.tone]}`}>
              <img src={look.picture} alt="" loading="lazy" className="size-[4.5rem] shrink-0 object-contain" />
              <div className="min-w-0">
                <h3 className="text-xl font-black leading-snug text-ink">{t(`landing.learn.name.${name}`)}</h3>
                <p className="leading-snug">{t(`landing.learn.topics.${topicsOf(grade)}.${name}`)}</p>
                <p className="mt-0.5 font-bold">{t("landing.learn.lessons", { count: lessons })}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 font-bold text-ink">
        <p className="w-full font-black sm:w-auto">{t("landing.learn.every")}</p>
        {EVERY_AGE.map(({ key, picture }) => (
          <span key={key} className="flex items-center gap-2">
            <img src={picture} alt="" loading="lazy" className="size-9 object-contain" />
            {t(`landing.learn.${key}`)}
          </span>
        ))}
      </div>
      <p className="mt-6 border-t-2 border-line pt-5 font-bold text-ink">{t("landing.learn.basis")}</p>
    </section>
  );
}

/** A quiet tune for the visitor who asks for one: a page that starts to play by itself is closed again. */
function MusicButton() {
  const { t } = useT();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    calmPlayer.setVolume(MUSIC_VOLUME);
    calmPlayer.play(TUNE);
    return () => calmPlayer.stop();
  }, [on]);
  const Icon = on ? Music : VolumeX;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t("landing.music")}
      onClick={() => setOn(!on)}
      className="koda-glass koda-press grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl text-slate-900"
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}

/** One of the three steps: a picture, what happens, and why. */
const Step: React.FC<{ title: string; body: string; children: React.ReactNode }> = ({ title, body, children }) => (
  <li>
    <div className="h-52 overflow-hidden rounded-3xl lg:h-60">{children}</div>
    <h3 className="mt-3 text-xl font-black leading-snug text-ink">{title}</h3>
    <p className="text-body">{body}</p>
  </li>
);

export const LandingPage: React.FC<{
  onStart: () => void;
  onSignIn: () => void;
  /** A child holding the code their parent gave them. */
  onChildCode: () => void;
}> = ({ onStart, onSignIn, onChildCode }) => {
  const { t, language } = useT();
  const offer = useOpenOffer();
  const promise = offer ? offerLine(offer, language) : t("landing.hero.free");
  const go = (where: () => void) => () => {
    playSound("pop");
    where();
  };

  return (
    <div className="relative flex min-h-dvh w-full flex-col">
      {/* THE CITY — the whole first screen. Koda stands above the panel on a phone and tablet, beside it on a computer. */}
      <section className="relative flex h-dvh min-h-[540px] short:min-h-[340px] flex-col overflow-hidden">
        <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 pt-3 max-[359px]:gap-1 max-[359px]:px-2 sm:px-6 sm:pt-5">
          <span className="koda-glass flex shrink-0 items-center rounded-2xl px-2 py-2 max-[359px]:px-1.5 sm:px-3">
            <KodaWordmark className="max-sm:h-7 max-[359px]:h-6" />
          </span>
          <div className="flex items-center gap-1.5 max-[359px]:gap-1 sm:gap-2">
            {/* A phone has no room for it in the row: it hangs under it. */}
            <span className="max-sm:absolute max-sm:right-3 max-sm:top-full max-sm:mt-2">
              <MusicButton />
            </span>
            <LanguageSwitch />
            <button
              type="button"
              onClick={onSignIn}
              className="koda-glass koda-press min-h-11 cursor-pointer whitespace-nowrap rounded-2xl px-2.5 text-sm font-bold text-slate-900 max-[359px]:px-1.5 sm:px-4"
            >
              {t("account.signIn")}
            </button>
          </div>
        </header>

        <div className="relative mx-auto mt-auto w-full max-w-6xl p-3 sm:p-6 beside:my-auto short:py-2">
          <div className="koda-glass-strong mx-auto max-w-md rounded-[2rem] p-5 max-[359px]:p-3 text-center sm:p-7 beside:mx-0 beside:max-w-[42%] beside:text-left lg:beside:max-w-[440px] lg:beside:p-9 short:!p-4">
            <h1 className="text-[27px] max-[359px]:text-xl font-black leading-tight tracking-tight !text-slate-900 text-balance sm:text-4xl lg:beside:text-5xl short:!text-2xl [&:lang(km)]:!leading-[1.5]">
              {t("landing.hero.title")}
            </h1>
            <p className="mt-2 text-base font-semibold text-slate-700 text-balance max-[359px]:hidden lg:text-lg short:mt-1 short:text-sm">{t("landing.hero.subjects")}</p>
            <UIButton variant="primary" size="lg" className="mt-4 w-full short:mt-2" onClick={go(onStart)}>
              {t("landing.start")}
              <ArrowRight aria-hidden />
            </UIButton>
            <p className="mt-2 text-center text-sm font-semibold text-slate-600 short:hidden">{promise}</p>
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

      <main className="w-full flex-1">
        <GradePath />

        <div className="bg-violet-50 dark:bg-violet-950/40">
          <section className={SECTION}>
            <SectionTitle>{t("landing.how.title")}</SectionTitle>
            <ol className="mt-7 grid gap-8 sm:grid-cols-3 sm:gap-5">
              <Step title={t("landing.how.grade")} body={t("landing.how.gradeBody")}>
                <div className="flex h-full items-center justify-center gap-2 bg-sky-100 dark:bg-sky-900/70">
                  <UIGradeIcon grade={0} className="w-[24%]" />
                  <UIGradeIcon grade={1} className="w-[33%]" />
                  <UIGradeIcon grade={2} className="w-[24%]" />
                </div>
              </Step>
              <Step title={t("landing.how.daily")} body={t("landing.how.dailyBody")}>
                <img src={libraryPicture} alt="" loading="lazy" className="h-full w-full object-cover" />
              </Step>
              <Step title={t("landing.how.progress")} body={t("landing.how.progressBody")}>
                <div className="flex h-full flex-col justify-center gap-2.5 bg-violet-200 p-5 dark:bg-violet-900">
                  {REPORT.map(({ key, width, tone }) => (
                    <div key={key}>
                      <p className="text-sm font-bold text-ink">{t(`landing.report.${key}`)}</p>
                      <div aria-hidden className="mt-1 h-3 overflow-hidden rounded-full bg-surface">
                        <span className={`block h-full rounded-full ${tone}`} style={{ width }} />
                      </div>
                    </div>
                  ))}
                  <p className="text-xs font-semibold text-ink">{t("landing.report.example")}</p>
                </div>
              </Step>
            </ol>
          </section>
        </div>

        <section className={SECTION}>
          <SectionTitle>{t("landing.why.title")}</SectionTitle>
          <ul className="mt-6 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {WHY.map((key) => (
              <li key={key} className="border-t-2 border-line py-4">
                <h3 className="text-xl font-black leading-snug text-ink">{t(`landing.why.${key}.title`)}</h3>
                <p className="text-body">{t(`landing.why.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="bg-[#2c1c6b] text-white">
          <section className={`${SECTION} grid items-center gap-8 sm:grid-cols-[1.6fr_1fr]`}>
            <div>
              <h2 className="text-3xl font-black leading-tight tracking-tight !text-white sm:text-4xl lg:text-5xl [&:lang(km)]:!leading-[1.5]">{t("landing.safe.title")}</h2>
              <p className="mt-2 text-lg text-violet-200">{t("landing.safe.body")}</p>
              <ul className="mt-6 grid gap-3.5 lg:grid-cols-2">
                {SAFE.map((key) => (
                  <li key={key} className="flex items-center gap-3 text-lg font-bold leading-snug">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-300 text-[#2c1c6b]">
                      <Check aria-hidden className="size-4" strokeWidth={4} />
                    </span>
                    {t(`landing.safe.${key}`)}
                  </li>
                ))}
              </ul>
            </div>
            <span aria-hidden className="mx-auto block w-40 sm:w-full sm:max-w-60">
              <SvgMarkup markup={getSvgAsset("kit-shield") ?? ""} size="100%" />
            </span>
          </section>
        </div>

        <section className="overflow-hidden bg-[#bde4fb] px-4 pt-14 text-center">
          <h2 className="text-3xl font-black leading-tight tracking-tight !text-slate-900 sm:text-4xl lg:text-5xl [&:lang(km)]:!leading-[1.5]">{t("landing.end")}</h2>
          <UIButton variant="primary" size="lg" className="mt-5 w-full max-w-xs" onClick={go(onStart)}>
            {t("landing.start")}
            <ArrowRight aria-hidden />
          </UIButton>
          <p className="mt-2 font-semibold text-slate-700">{promise}</p>
          <div aria-hidden className="mt-7 flex justify-center">
            {CREW.map((picture) => (
              <img key={picture} src={picture} alt="" loading="lazy" className="-mx-1.5 size-28 shrink-0 object-contain sm:size-32" />
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <p className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-5 text-sm text-muted sm:px-6">
          <span>© {new Date().getFullYear()} Koda</span>
          <a href="/privacy" className="font-semibold hover:text-ink hover:underline">{t("legal.privacy")}</a>
          <a href="/terms" className="font-semibold hover:text-ink hover:underline">{t("legal.terms")}</a>
        </p>
      </footer>
    </div>
  );
};
