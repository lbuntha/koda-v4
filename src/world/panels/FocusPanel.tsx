import { useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassRing } from "../../skills/kit/world3d/ui/GlassRing";
import { GLASS_TEXT, glassTile } from "../../skills/kit/world3d/ui/glass";
import { FOCUS_CHOICES, focusDone, focusLeft, pauseFocus, resumeFocus, startFocus, type FocusState } from "../focus";

const keyFor = (learner: string) => `koda.focus.${learner}`;

const load = (learner: string): FocusState | null => {
  try {
    const raw = sessionStorage.getItem(keyFor(learner));
    return raw ? (JSON.parse(raw) as FocusState) : null;
  } catch {
    return null;
  }
};

const save = (learner: string, s: FocusState | null) => {
  try {
    if (s) sessionStorage.setItem(keyFor(learner), JSON.stringify(s));
    else sessionStorage.removeItem(keyFor(learner));
  } catch {
    /* the timer still runs, it is just not kept across a reload */
  }
};

/**
 * Focus with Koda: pick 5, 10 or 15 minutes; the place's Koda studies
 * (`onStudy`: at the desk at home, at a reading table in the Library). Leaving
 * the app pauses the timer. A calm note at the end, and no coins: learning pays.
 */
export function FocusPanel({ learner, onStudy, onRead }: {
  learner: string;
  onStudy(on: boolean): void;
  /** Another way to focus: a book in the Reading Room (SC15-05). */
  onRead?(): void;
}) {
  const { t, language } = useT();
  const [state, setState] = useState<FocusState | null>(() => load(learner));
  const [now, setNow] = useState(() => Date.now());
  const [doneMinutes, setDoneMinutes] = useState<number | null>(null);
  const study = useRef(onStudy);
  study.current = onStudy;

  const update = (next: FocusState | null) => {
    save(learner, next);
    setState(next);
  };

  const running = state !== null;
  useEffect(() => {
    study.current(running);
  }, [running]);
  useEffect(() => () => study.current(false), []);

  useEffect(() => {
    if (!state) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const away = () => {
      const at = Date.now();
      setState((s) => {
        if (!s) return s;
        const next = document.hidden ? pauseFocus(s, at) : resumeFocus(s, at);
        save(learner, next);
        return next;
      });
      setNow(at);
    };
    document.addEventListener("visibilitychange", away);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", away);
    };
  }, [state !== null, learner]);

  useEffect(() => {
    if (state && focusDone(state, now)) {
      setDoneMinutes(state.minutes);
      update(null);
    }
  }); // checks every render; cheap

  if (!state) {
    return (
      <div className="space-y-3">
        {doneMinutes !== null && (
          <p role="status" className="rounded-2xl bg-emerald-100/80 p-3 text-center text-sm font-semibold text-emerald-900">
            {t("world.home.focus.done", { n: formatNumber(doneMinutes, language) })}
          </p>
        )}
        <p className={GLASS_TEXT}>{t("world.home.focus.pick")}</p>
        <div className="grid grid-cols-3 gap-2">
          {FOCUS_CHOICES.map((m) => (
            <button key={m} type="button" aria-label={t("world.home.focus.minutes", { n: formatNumber(m, language) })}
              onClick={() => { setDoneMinutes(null); setNow(Date.now()); update(startFocus(m, Date.now())); }}
              className={`${glassTile()} flex min-h-20 flex-col items-center justify-center text-violet-800`}>
              <span className="text-3xl font-black leading-none">{formatNumber(m, language)}</span>
              <span className="mt-1 text-sm font-bold">{t("world.home.focus.minutes", { n: "" }).trim()}</span>
            </button>
          ))}
        </div>
        {onRead && <GlassButton wide icon={<BookOpen />} onClick={onRead}>{t("world.home.focus.read")}</GlassButton>}
      </div>
    );
  }
  const left = Math.ceil(focusLeft(state, now) / 1000);
  const clock = `${formatNumber(Math.floor(left / 60), language)}:${formatNumber(left % 60, language).padStart(2, formatNumber(0, language))}`;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <GlassRing size={128} tone="violet" label={clock} percent={(focusLeft(state, now) / (state.minutes * 60_000)) * 100}>
        <span className="text-3xl font-black tabular-nums text-violet-800">{clock}</span>
      </GlassRing>
      <p className={GLASS_TEXT}>{t("world.home.focus.studying")}</p>
      <GlassButton wide onClick={() => update(null)}>{t("world.home.focus.stop")}</GlassButton>
    </div>
  );
}
