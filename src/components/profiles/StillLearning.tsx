import { useEffect, useRef, useState } from "react";

import { useT } from "../../lib/i18n";
import { currentProfiles } from "../../lib/profiles";
import { SessionAPI } from "../../lib/sync";
import { ProfileFace, profileColour } from "./ProfileFace";

export const COUNT_FROM = 10;
const BUTTON = "min-h-13 cursor-pointer rounded-full px-7 text-base font-bold active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white";

/** Nobody has touched Koda for a while. The lesson waits underneath until the count ends. */
export function StillLearning({ name, onStay, onLeave }: { name?: string; onStay(): void; onLeave(stopped: boolean): void }) {
  const { t } = useT();
  const [left, setLeft] = useState(COUNT_FROM);
  const yes = useRef<HTMLButtonElement>(null);
  const [{ profile, colour }] = useState(() => {
    const now = SessionAPI.current();
    const all = currentProfiles();
    const at = all.findIndex((p) => (now?.learnerId ? p.learnerId === now.learnerId : p.deviceId === now?.deviceId));
    return { profile: all[at], colour: profileColour(Math.max(0, at)) };
  });
  useEffect(() => yes.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (left <= 0) {
      onLeave(true);
      return;
    }
    const timer = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="still-title"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-4 overflow-auto p-6 text-center text-[#17112e]"
      style={{ background: colour }}
    >
      {profile && <ProfileFace profile={profile} colour="#ffffff38" className="w-[min(150px,34vw)] short:hidden" />}
      <h2 id="still-title" className="text-3xl font-extrabold text-[#17112e] sm:text-5xl">{name ? t("profiles.still", { name }) : t("profiles.stillThere")}</h2>
      <p className="text-lg font-bold">{t("profiles.saved")}</p>
      <span role="timer" className="grid size-19 place-items-center rounded-full bg-[#17112e] text-3xl font-extrabold text-white">{left}</span>
      <div className="flex flex-wrap justify-center gap-3">
        <button ref={yes} type="button" className={`${BUTTON} bg-[#17112e] text-white`} onClick={onStay}>{t("profiles.keepGoing")}</button>
        <button type="button" className={`${BUTTON} ring-3 ring-inset ring-[#17112e]`} onClick={() => onLeave(false)}>{t("profiles.change")}</button>
      </div>
    </div>
  );
}
