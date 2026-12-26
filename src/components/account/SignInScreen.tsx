import React from "react";
import { ArrowLeft, WifiOff } from "lucide-react";

import { AccountForm, type AccountMode, type LoginMethod } from "./AccountForm";
import { LanguagePicker } from "../LanguagePicker";
import { CityStage } from "../onboarding/CityStage";
import { KodaWordmark } from "../ui/KodaWordmark";
import { availableLanguages, useT } from "../../lib/i18n";
import { PreferencesAPI } from "../../lib/preferences";
import { playSound } from "../../utils/audio";

/**
 * The language switch, as buttons while there are few enough to show.
 *
 * Before the form, not in Settings: a family that cannot read English has to
 * be able to change it before they have an account to change it in. A select
 * hides the choice behind a tap and shows only the current language's name;
 * two or three buttons show every option in its own script at once. Past
 * that, the shared select takes over so the row never wraps.
 */
export const LanguageSwitch: React.FC = () => {
  const { t, language } = useT();
  const languages = availableLanguages();
  if (languages.length > 3) return <LanguagePicker compact />;
  return (
    <div
      role="radiogroup"
      aria-label={t("settings.language.title")}
      className="inline-flex gap-1 rounded-xl bg-surface-muted p-1"
    >
      {languages.map((lang) => (
        <button
          key={lang.code}
          type="button"
          role="radio"
          lang={lang.code}
          aria-checked={language === lang.code}
          onClick={() => {
            if (language === lang.code) return;
            playSound("pop");
            PreferencesAPI.update({ language: lang.code });
          }}
          className={`min-h-9 rounded-lg px-3 text-sm font-bold transition cursor-pointer ${
            language === lang.code ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          {lang.name}
        </button>
      ))}
    </div>
  );
};

/**
 * The sign-in page: one form, one question at a time.
 *
 * On a phone it is only the form. On a tablet held sideways and on a computer
 * Koda City fills the left half, so the page still looks like the place the
 * visitor came from.
 *
 * It offers no way past — signing in is required (App.tsx). Once a device has
 * signed in the session is local and lessons keep working with no connection;
 * this screen is the one thing that needs a network.
 */
export const SignInScreen: React.FC<{
  initialMode?: AccountMode;
  initialMethod?: LoginMethod;
  /** Back to the landing page, when the visitor came from it. */
  onBack?: () => void;
}> = ({ initialMode, initialMethod, onBack }) => {
  const { t } = useT();
  return (
    <div className="flex min-h-dvh w-full bg-canvas">
      <aside aria-hidden className="relative hidden w-1/2 lg:block">
        <div className="sticky top-0 h-dvh">
          <CityStage />
          <span className="koda-glass absolute left-6 top-5 rounded-2xl px-3 py-2">
            <KodaWordmark />
          </span>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex w-full items-center justify-between gap-3 px-4 pt-4 sm:px-6">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-sm font-bold text-muted transition hover:text-ink"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden />
              {t("reader.back")}
            </button>
          ) : (
            <span className="lg:invisible">
              <KodaWordmark />
            </span>
          )}
          <LanguageSwitch />
        </header>

        <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-5 py-6 sm:justify-center sm:py-10">
          <AccountForm autoFocus initialMode={initialMode} initialMethod={initialMethod} />
          <p className="mt-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-muted">
            <WifiOff className="h-4 w-4" aria-hidden />
            {t("signIn.offline")}
          </p>
        </main>
      </div>
    </div>
  );
};
