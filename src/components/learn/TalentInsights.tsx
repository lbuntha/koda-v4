import { formatNumber, useT } from "../../lib/i18n";
import { TALENT_MIN_CORNERS, type TalentRow } from "../../lib/learning/talent";

/** Most places the card lists, and most corners the shape has: past that it stops being readable on a phone. */
const MAX_ROWS = 6;
const R = 80;

const point = (index: number, count: number, scale: number): [number, number] => {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
  return [Math.cos(angle) * R * scale, Math.sin(angle) * R * scale];
};
const polygon = (count: number, scaleOf: (index: number) => number) =>
  Array.from({ length: count }, (_, i) => point(i, count, scaleOf(i)).map((n) => n.toFixed(1)).join(",")).join(" ");

/** The shape: one corner per place, as far out as its right-first-try %. Drawn by hand: no chart library. */
export function TalentRadar({ rows }: { rows: readonly TalentRow[] }) {
  const n = rows.length;
  // A corner at 0% would sit on the centre and the shape would vanish into a line; a sliver keeps it a shape.
  const scale = (i: number) => Math.max(0.08, rows[i].percent / 100);
  // Cropped to the outer ring, so a triangle leaves no empty band under it.
  const ys = Array.from({ length: n }, (_, i) => point(i, n, 1)[1]);
  const top = Math.min(...ys) - 12;
  const height = Math.max(...ys) + 12 - top;
  return (
    <svg viewBox={`-100 ${top.toFixed(1)} 200 ${height.toFixed(1)}`} className="h-auto w-36 shrink-0 overflow-visible" aria-hidden="true">
      {[1, 0.5].map((ring) => (
        <polygon key={ring} points={polygon(n, () => ring)} fill="none" stroke="var(--koda-line)" strokeWidth={1.5} />
      ))}
      {rows.map((row, i) => {
        const [x, y] = point(i, n, 1);
        return <line key={row.id} x1={0} y1={0} x2={x} y2={y} stroke="var(--koda-line)" strokeWidth={1.5} />;
      })}
      <g className="talent-shape">
        <polygon points={polygon(n, scale)} className="fill-violet-500/25 stroke-violet-500" strokeWidth={2.5} strokeLinejoin="round" />
        {rows.map((row, i) => {
          const [x, y] = point(i, n, scale(i));
          // A place without enough answers yet: a hollow dot, so the shape is honest about it.
          return row.sure ? (
            <circle key={row.id} cx={x} cy={y} r={6} className="fill-violet-600" />
          ) : (
            <circle key={row.id} cx={x} cy={y} r={5.5} strokeWidth={2.5} className="fill-surface stroke-violet-400" />
          );
        })}
      </g>
    </svg>
  );
}

/**
 * "Talent & Insights": the shape of what a child is good at, and the places
 * by name with their %. Nothing at all until the child has answered something.
 */
export function TalentInsights({ rows, className = "" }: { rows: readonly TalentRow[]; className?: string }) {
  const { t, language } = useT();
  const shown = rows.slice(0, MAX_ROWS);
  if (shown.length === 0) return null;
  const shape = shown.length >= TALENT_MIN_CORNERS;
  const unsure = shown.some((row) => !row.sure);
  return (
    <div className={`@container ${className}`}>
      <h3 className="text-sm font-bold text-ink">{t("talent.title")}</h3>
      <div className={`mt-2 flex flex-col items-center gap-3 ${shape ? "@[19rem]:flex-row @[19rem]:items-center" : ""}`}>
        {shape && <TalentRadar rows={shown} />}
        <ul className="w-full min-w-0 max-w-sm space-y-1.5 self-start @[19rem]:self-center" aria-label={t("talent.title")}>
          {shown.map((row) => (
            <li key={row.id} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-ink">{row.label}</span>
              <span className={`shrink-0 font-bold tabular-nums ${row.sure ? "text-emerald-600 dark:text-emerald-400" : "text-muted"}`}>
                {t("childLearning.percent", { percent: formatNumber(row.percent, language) })}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {(!shape || unsure) && <p className="mt-2 text-xs text-muted">{t(shape ? "talent.unsure" : "talent.keepPlaying")}</p>}
    </div>
  );
}
