import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useT } from "../../lib/i18n";
import city from "../../skills/kit/early/pictures/prek-city.webp";

/** Koda walks in and looks at the plan first (see `child-home-koda-visit-plan`), then speaks. */
export const INVITE_AFTER_MS = 2300;
export const INVITE_FOR_MS = 6000;
/** As long as `koda-pop-out`. */
export const INVITE_LEAVE_MS = 200;

export type Invite = "asking" | "leaving" | null;

/** Learners already invited since the app was opened: once is a welcome, every visit is a nag. */
const invited = new Set<string>();

/** Koda asks, then the greeting comes back. Waits for any pop-up (study time, a reward, first meeting) to close. */
export function useCityInvite(learner: string, on: boolean): Invite {
  const [invite, setInvite] = useState<Invite>(null);
  useEffect(() => {
    if (!on || invited.has(learner)) return;
    let timer = 0;
    const ask = () => {
      if (document.querySelector('[aria-modal="true"]')) {
        timer = window.setTimeout(ask, 1000);
        return;
      }
      invited.add(learner);
      setInvite("asking");
      timer = window.setTimeout(() => {
        setInvite("leaving");
        timer = window.setTimeout(() => setInvite(null), INVITE_LEAVE_MS);
      }, INVITE_FOR_MS);
    };
    timer = window.setTimeout(ask, INVITE_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      setInvite(null);
    };
  }, [learner, on]);
  return invite;
}

/** Koda's speech bubble, in the greeting's place while it is up. The whole bubble is the button. */
export function CityBubble({ name, leaving, onOpen }: { name?: string | null; leaving: boolean; onOpen(): void }) {
  const { t } = useT();
  return (
    <button type="button" onClick={onOpen}
      className={`${leaving ? "koda-pop-out" : "koda-thought"} absolute inset-y-0 left-0 right-[34%] z-10 my-auto flex h-fit min-h-16 max-w-md origin-right items-center gap-2.5 rounded-3xl border-2 border-violet-300 bg-surface p-2.5 text-left shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500 dark:border-violet-500 sm:right-[28%] sm:gap-4 sm:p-4`}>
      <img src={city} alt="" className="size-12 shrink-0 object-contain sm:size-20" />
      <span className="min-w-0 flex-1 text-base font-extrabold leading-snug text-ink sm:text-2xl [&:lang(km)]:leading-relaxed">
        {name ? t("childLearning.cityInviteName", { name }) : t("childLearning.cityInvite")}
      </span>
      <ArrowRight className="size-6 shrink-0 text-violet-700 dark:text-violet-300 sm:size-8" aria-hidden="true" />
      <span aria-hidden="true" className="absolute -right-2 top-1/2 size-3.5 -translate-y-1/2 rotate-45 border-r-2 border-t-2 border-violet-300 bg-surface dark:border-violet-500" />
    </button>
  );
}

/** The way to Koda City that stays on the card, by Koda's feet. */
export function CityButton({ onOpen }: { onOpen(): void }) {
  const { t } = useT();
  return (
    <button type="button" onClick={onOpen} aria-label={t("world.city.title")}
      className="absolute bottom-2.5 right-3 z-10 inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full border-2 border-violet-300 bg-surface px-1.5 font-bold text-violet-800 shadow-sm transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500 dark:border-violet-500 dark:text-violet-200 sm:bottom-6 sm:right-[26%] lg:px-4">
      <img src={city} alt="" className="size-8 object-contain" />
      <span className="hidden lg:inline">{t("world.city.title")}</span>
    </button>
  );
}
