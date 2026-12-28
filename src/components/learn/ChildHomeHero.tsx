import { useState, type ReactNode, type Ref } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useT } from "../../lib/i18n";
import { useSession } from "../../lib/sync";
import { ProfileMeadow } from "../ProfileMeadow";
import { UIArtIcon } from "../ui";

export function ChildHomeHero({ mascot, mascotRef, greeting, stars, mastered }: {
  mascot?: ReactNode;
  mascotRef?: Ref<HTMLDivElement>;
  greeting: { title: ReactNode; line: string };
  stars: number;
  mastered: number;
}) {
  const { t } = useT();
  const session = useSession();
  const learner = session?.learnerId || session?.userId || session?.deviceId;
  const key = learner && `koda.home.dashboard.hidden.${learner}`;
  const [hidden, setHidden] = useState(() => {
    try { return Boolean(key && localStorage.getItem(key) === "1"); }
    catch { return false; }
  });

  function toggle() {
    setHidden(!hidden);
    if (!key) return;
    try {
      if (hidden) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
    } catch { /* The toggle still works for this visit. */ }
  }

  const Arrow = hidden ? ChevronDown : ChevronUp;
  return (
    <div className="relative isolate rounded-[1.75rem] border border-line bg-surface shadow-sm">
      <div className="relative">
        {!hidden && (
          <div className={`relative isolate flex min-h-48 flex-col justify-center gap-2 overflow-hidden rounded-t-[1.75rem] px-4 py-5 sm:min-h-56 sm:px-8 sm:py-7 ${mascot ? "!pr-[34%] sm:!pr-[28%]" : ""}`}>
            <ProfileMeadow seed={learner ?? "home"} />
            <h1 className="break-words text-[1.375rem] font-black leading-tight text-ink sm:text-4xl [&>span]:align-middle">
              {greeting.title}
            </h1>
            <p className="max-w-xl text-sm font-semibold text-ink/80 sm:text-base">{greeting.line}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {([["kit-star", stars, t("stats.starsEarned")], ["trophy", mastered, t("home.lessonsMastered")]] as const).map(([art, value, label]) => (
                <span key={art} className="inline-flex items-center gap-1.5 rounded-2xl bg-surface/90 px-2 py-1.5 sm:px-3 sm:py-2 text-ink shadow-sm">
                  <UIArtIcon id={art} className="size-5 sm:size-7" />
                  <strong className="text-base tabular-nums sm:text-lg">{value}</strong>
                  <span className="max-sm:sr-only text-sm font-semibold">{label}</span>
                </span>
              ))}
            </div>
          </div>
        )}
        <div ref={mascotRef} className={hidden ? "absolute right-2 top-1 z-10 size-14" : "child-home-mascot"}>
          <div className={hidden ? "size-full" : "child-home-mascot-motion size-full"}>{mascot}</div>
        </div>
      </div>
      <div className={`flex min-h-16 items-center justify-between gap-1 px-2 py-2 sm:px-6 ${hidden && mascot ? "!pr-16" : ""}`}>
        <button type="button" aria-expanded={!hidden} onClick={toggle}
          className="mx-auto inline-flex min-h-11 min-w-0 items-center gap-1 rounded-xl px-1 text-sm font-bold text-muted hover:bg-surface-muted">
          {t(hidden ? "childLearning.showDashboard" : "childLearning.hideDashboard")}
          <Arrow aria-hidden className="size-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
