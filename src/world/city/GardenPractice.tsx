import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "../../lib/i18n";
import { gardenQuestions, type GardenQuestion } from "../../skills/kit/world3d/objects/gardenPractice";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { GlassVerdict, type Verdict } from "../../skills/kit/world3d/ui/GlassVerdict";
import { playSound } from "../../utils/audio";

const PETALS = ["#e11d48", "#7c3aed", "#0284c7"];

/** One flower: five petals round a pale centre. No yellow (hard to read). */
function Flower({ tone }: { tone: string }) {
  return (
    <svg viewBox="-10 -10 20 20" className="size-6" aria-hidden>
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-5" rx="3.4" ry="4.6" fill={tone} transform={`rotate(${a})`} />)}
      <circle r="3" fill="#fdf2f8" stroke={tone} strokeWidth="1" />
    </svg>
  );
}

/** A bed of flowers in rows of up to five, the way a child counts them. */
function Bed({ count, perRow = 5, tone = 0 }: { count: number; perRow?: number; tone?: number }) {
  return (
    <div className="grid gap-0.5 rounded-2xl bg-emerald-100/80 p-2" style={{ gridTemplateColumns: `repeat(${Math.min(perRow, count)}, 1.5rem)` }}>
      {Array.from({ length: count }, (_, i) => <Flower key={i} tone={PETALS[(i + tone) % PETALS.length]} />)}
    </div>
  );
}

function Picture({ q, label }: { q: GardenQuestion; label: string }) {
  return (
    <div role="img" aria-label={label} className="flex flex-wrap items-center justify-center gap-3">
      {q.kind === "count" && <Bed count={q.beds[0]} />}
      {q.kind === "add" && q.beds.map((n, i) => <Bed key={i} count={n} tone={i} />)}
      {q.kind === "rows" && <Bed count={q.rows * q.perRow} perRow={q.perRow} />}
    </div>
  );
}

/**
 * SC4-03: a minute's practice at a flower bed. Three questions, a step harder
 * each time; a wrong answer only asks to count again. Practice only: it gives
 * no coins, XP or minutes, and is never a plan step.
 */
export function GardenPractice({ onClose, random }: { onClose(): void; random?: () => number }) {
  const { t } = useT();
  const questions = useMemo(() => gardenQuestions(random), [random]);
  const [at, setAt] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const react = (mood: Verdict["mood"]) => {
    setVerdict((v) => ({ mood, n: (v?.n ?? 0) + 1 }));
    playSound(mood === "wrong" ? "hint" : "success");
  };
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const q = questions[at];

  const pick = (n: number) => {
    if (right || !q) return;
    if (n !== q.answer) {
      react("wrong");
      return setWrong((w) => [...w, n]);
    }
    react("right");
    setRight(true);
    timer.current = setTimeout(() => {
      setAt((i) => i + 1);
      setWrong([]);
      setRight(false);
      if (at + 1 === questions.length) react("done");
      else setVerdict(null);
    }, 900);
  };

  return (
    <GlassPanel title={t("world.city.garden.title")} closeLabel={t("world.city.objects.close")} onClose={onClose} verdict={verdict}>
      {q ? (
        <div className="flex flex-col items-center gap-3 pb-1 text-center">
          {verdict && <GlassVerdict verdict={verdict}>{t(right ? "world.city.garden.right" : "world.city.garden.wrong")}</GlassVerdict>}
          <p className="text-xs font-bold text-ink/70">{t("world.city.garden.step", { n: at + 1, total: questions.length })}</p>
          <Picture q={q} label={t("world.city.garden.picture")} />
          <h3 className="text-lg font-black text-ink">{t(`world.city.garden.${q.kind}`)}</h3>
          <div className="grid w-full grid-cols-3 gap-2">
            {q.choices.map((n) => (
              <GlassButton key={n} big primary={right && n === q.answer} disabled={wrong.includes(n)} onClick={() => pick(n)}
                className={wrong.includes(n) ? "opacity-40" : ""}>
                {n}
              </GlassButton>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 pb-1 text-center">
          {verdict && <GlassVerdict verdict={verdict}>{t("world.city.garden.done")}</GlassVerdict>}
          <GlassButton primary wide big onClick={onClose}>{t("world.city.objects.close")}</GlassButton>
        </div>
      )}
    </GlassPanel>
  );
}
