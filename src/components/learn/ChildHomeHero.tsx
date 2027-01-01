import type { ReactNode, Ref } from "react";
import { formatNumber, useT } from "../../lib/i18n";
import { useSession } from "../../lib/sync";
import { ProfileMeadow } from "../ProfileMeadow";
import { UIArtIcon } from "../ui";
import { CityBubble, CityButton, useCityInvite } from "./CityInvite";

/** The child's hello: their own name first, one line about today, and what they have earned. */
export function ChildHomeHero({ mascot, mascotRef, greeting, stars, mastered, city }: {
  mascot?: ReactNode;
  mascotRef?: Ref<HTMLDivElement>;
  /** `hello` is the small line over the name; without a name the title says it all. */
  greeting: { hello?: string | null; title: string; line: string };
  stars: number;
  mastered: number;
  /** Koda invites the child to Koda City. Left out where 3D cannot be drawn. */
  city?: { name?: string | null; onOpen(): void };
}) {
  const { t } = useT();
  const session = useSession();
  const learner = session?.learnerId || session?.userId || session?.deviceId;

  const invite = useCityInvite(learner ?? "home", Boolean(city && mascot));

  return (
    <div className="relative isolate rounded-[1.75rem] border border-line shadow-sm">
      <div className="relative isolate flex min-h-48 flex-col justify-center overflow-hidden rounded-[1.75rem] px-4 py-4 sm:min-h-64 sm:px-10 sm:py-7">
        <ProfileMeadow seed={learner ?? "home"} />
        <div className={`transition-opacity duration-200 motion-reduce:transition-none ${invite === "asking" ? "opacity-0" : ""} ${mascot ? "pr-[34%] sm:pr-[28%]" : ""}`}>
          <h1 className="font-black text-ink">
            {greeting.hello && (
              <span className="block text-base font-bold leading-normal text-violet-800 dark:text-violet-200 sm:text-2xl">{greeting.hello}</span>
            )}{" "}
            <span className="flex items-center gap-2 text-[2rem] leading-tight sm:gap-3 sm:text-6xl [&:lang(km)]:leading-normal">
              <span className="min-w-0 [overflow-wrap:anywhere]">{greeting.title}</span>
              <UIArtIcon id="kit-wave" className="size-7 shrink-0 sm:size-11" />
            </span>
          </h1>
          <p className="mt-1 text-[0.9375rem] font-semibold leading-snug text-ink/80 sm:mt-2 sm:text-xl">{greeting.line}</p>
        </div>
        <div className={`mt-3 flex flex-wrap gap-2 sm:mt-5 ${city ? "pr-14 sm:pr-[34%] lg:pr-[46%]" : ""}`}>
          {([["kit-star", stars, t("childLearning.stars", { count: stars })], ["trophy", mastered, t("childLearning.mastered")]] as const).map(([art, value, label]) => (
            <span key={art} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-surface/90 py-1.5 pl-2 pr-3 text-ink shadow-sm sm:gap-2 sm:py-2 sm:pl-3 sm:pr-4">
              <UIArtIcon id={art} className="size-5 sm:size-7" />
              <strong className="text-base tabular-nums sm:text-xl">{formatNumber(value)}</strong>
              <span className="text-[0.8125rem] font-semibold sm:text-base">{label}</span>
            </span>
          ))}
        </div>
      </div>
      {city && invite && (
        <div className="absolute inset-x-3 bottom-14 top-3 sm:inset-x-8 sm:bottom-20 sm:top-5">
          <CityBubble name={city.name} leaving={invite === "leaving"} onOpen={city.onOpen} />
        </div>
      )}
      {city && <CityButton onOpen={city.onOpen} />}
      <div ref={mascotRef} className="child-home-mascot">
        <div className="child-home-mascot-motion size-full">{mascot}</div>
      </div>
    </div>
  );
}
