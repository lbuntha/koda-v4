import { PlushIcon, plushFrame } from "./PlushIcon";
import { useId } from "react";
import type { Wearable, WearableStyle } from "../../lib/wardrobe";

/** One lightweight thumbnail for every catalog surface, using the piece's actual color. */
export function WearableIcon({ kind, color, style }: { kind: Wearable; color: string; style?: WearableStyle }) {
  const id = useId();
  const frame = plushFrame(kind, style);
  if (frame !== undefined) return <PlushIcon frame={frame} />;
  const fabric = `url(#${id})`;
  return <svg viewBox="0 0 80 80" className="aspect-square w-full rounded-xl bg-surface-muted" aria-hidden="true" data-style={style ?? kind}>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2=".4" y2="1">
        <stop stopColor={color} style={{ stopColor: `color-mix(in srgb, ${color}, white 25%)` }} />
        <stop offset=".52" stopColor={color} />
        <stop offset="1" stopColor={color} style={{ stopColor: `color-mix(in srgb, ${color}, black 25%)` }} />
      </linearGradient>
    </defs>
    <ellipse cx="40" cy="69" rx="26" ry="4" fill="currentColor" opacity=".08" />
    {kind === "hat" && <g fill={fabric}>
      {style === "beanie" ? <>
        <circle cx="40" cy="14" r="10" fill="#fff2cd" stroke={color} strokeWidth="2" />
        <path d="M13 55Q13 18 40 18T67 55Z" />
        <rect x="10" y="45" width="60" height="17" rx="6" />
        <path d="M22 49V58M31 49V58M40 49V58M49 49V58M58 49V58" stroke="white" strokeOpacity=".38" strokeWidth="3" />
      </> : style === "crown" ? <>
        <path d="M12 58L8 24L24 38L40 16L56 38L72 24L68 58Q40 66 12 58Z" />
        {[[8, 22], [40, 14], [72, 22]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="white" stroke={color} strokeWidth="2" />)}
        {[24, 40, 56].map(x => <circle key={x} cx={x} cy="51" r="4" fill="#f9a8c9" />)}
      </> : style === "party" ? <>
        <path d="M40 12L62 60Q40 68 18 60Z" />
        <circle cx="40" cy="12" r="7" fill="white" stroke={color} strokeWidth="2" />
        {[[34, 36], [45, 44], [30, 52], [51, 56]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.5" fill="white" />)}
      </> : style === "bow" ? <>
        <path d="M37 40L11 22Q5 40 11 58ZM43 40L69 22Q75 40 69 58Z" strokeLinejoin="round" stroke={color} strokeWidth="5" />
        <circle cx="40" cy="40" r="9" stroke="white" strokeWidth="2" />
      </> : style === "sunhat" ? <>
        <ellipse cx="40" cy="50" rx="37" ry="14" />
        <path d="M15 45Q18 17 28 17H52Q62 17 65 45Q40 55 15 45" />
        <path d="M16 38Q40 47 64 38" fill="none" stroke="#fff2cd" strokeWidth="6" />
      </> : <>
        <circle cx="36" cy="17" r="4" fill="#f9a8c9" />
        <path d="M9 48Q9 17 36 17Q64 17 64 48Z" />
        <path d="M9 48Q54 43 64 48L74 54Q76 66 41 59Q21 55 9 48" />
        <circle cx="45" cy="33" r="6" stroke="white" strokeWidth="3" />
      </>}
    </g>}
    {kind === "hair" && <g fill={fabric}>
      {style === "pigtails" ? <path d="M17 34Q3 38 6 58Q13 62 18 50ZM63 34Q77 38 74 58Q67 62 62 50Z" />
        : style === "ponytail" ? <path d="M50 17Q72 6 74 28Q74 48 66 56Q62 40 60 30Z" />
        : style === "bob" ? <path d="M13 38Q8 66 24 66L27 40ZM67 38Q72 66 56 66L53 40Z" />
        : style === "curls" ? [[16, 34], [14, 47], [18, 58], [64, 34], [66, 47], [62, 58], [24, 21], [40, 15], [56, 21]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="9" />)
        : <path d="M17 34L12 18L26 23L28 8L40 19L52 8L54 23L68 18L63 34Z" strokeLinejoin="round" stroke={color} strokeWidth="3" />}
      <circle cx="40" cy="43" r="23" fill="#f6d3b8" />
      <path d="M16 44Q14 17 40 17T64 44Q58 34 47 33Q38 39 24 35Q19 38 16 44Z" />
      <circle cx="32" cy="47" r="2.6" fill="#33244d" /><circle cx="48" cy="47" r="2.6" fill="#33244d" />
      <path d="M35 55Q40 59 45 55" fill="none" stroke="#33244d" strokeWidth="2.4" strokeLinecap="round" />
      {style === "pigtails" && <><circle cx="16" cy="37" r="4" fill="white" stroke={color} strokeWidth="1.5" /><circle cx="64" cy="37" r="4" fill="white" stroke={color} strokeWidth="1.5" /></>}
    </g>}
    {kind === "bag" && (style === "satchel" ? <g>
      <path d="M18 36Q20 8 40 8T62 36" fill="none" stroke={color} strokeWidth="5" />
      <rect x="11" y="32" width="58" height="36" rx="8" fill={fabric} />
      <path d="M11 38Q11 32 19 32H61Q69 32 69 38V46Q40 58 11 46Z" fill="black" opacity=".2" />
      <rect x="35" y="46" width="10" height="9" rx="3" fill="white" />
    </g> : <g>
      <path d="M31 16Q31 7 40 7T49 16" fill="none" stroke={color} strokeWidth="5" />
      <path d="M17 34Q17 14 40 14T63 34V60Q63 69 54 69H26Q17 69 17 60Z" fill={fabric} />
      <rect x="24" y="44" width="32" height="20" rx="6" fill="black" opacity=".2" />
      <path d="M24 34H56" stroke="white" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      <rect x="37" y="44" width="6" height="9" rx="3" fill="white" />
    </g>)}
    {kind === "pants" && <g fill={fabric}>
      <path d={style === "shorts" ? "M18 18H62L68 56H46L40 38L34 56H12Z" : "M18 10H62L66 65Q66 70 61 70H49L40 30L31 70H19Q14 70 14 65Z"} strokeLinejoin="round" stroke={color} strokeWidth={style === "shorts" ? 4 : 0} />
      <path stroke="white" strokeWidth="4" opacity=".65" d={style === "shorts" ? "M18 24H62M13 53H34M46 53H67" : "M18 17H62M16 63H32M48 63H64"} />
      {style === "track" && <path stroke="white" strokeWidth="4" d="M23 17L20 62M57 17L60 62" />}
      {style === "cargo" && [10, 51].map(x => <g key={x}>
        <rect x={x} y="30" width="19" height="19" rx="3" stroke="black" strokeOpacity=".18" />
        <path d={`M${x} 35h19`} stroke="white" opacity=".65" strokeWidth="3" />
      </g>)}
    </g>}
    {kind === "glasses" && <g stroke={fabric} strokeWidth="5" fill="none">
      {style === "square" ? <><rect x="8" y="27" width="28" height="26" rx="5" /><rect x="44" y="27" width="28" height="26" rx="5" /></>
        : style === "star" ? [21, 59].map(x => <path key={x} strokeLinejoin="round" strokeWidth="4" transform={`translate(${x} 41)`} d="M0 -18L5.3 -7.3L17 -5.5L8.5 2.8L10.5 14.5L0 9L-10.5 14.5L-8.5 2.8L-17 -5.5L-5.3 -7.3Z" />)
        : <><circle cx="22" cy="40" r="15" /><circle cx="58" cy="40" r="15" /></>}
      <path d="M37 39H43M7 37H2M73 37H78" />
    </g>}
    {kind === "top" && <g>
      <path fill={fabric} d="M28 11Q40 18 52 11L65 19L75 51L62 55L56 35L59 65H21L24 35L18 55L5 51L15 19Z" />
      {style === "stripes" ? <path d="M23.5 36H56.5M22 49H58" stroke="white" strokeWidth="7" />
        : style === "hoodie" ? <>
          <path d="M26 13Q40 32 54 13" fill="none" stroke={color} strokeWidth="8" />
          <path d="M35 25V36M45 25V36" stroke="white" strokeWidth="3" strokeLinecap="round" />
          <path d="M29 58L33 46H47L51 58Z" fill="black" opacity=".2" />
        </> : <>
          <path d="M40 15V65M22 54L32 44M58 54L48 44" stroke="white" strokeWidth="2" opacity=".8" />
          <circle cx="40" cy="25" r="3" fill="#ffc04f" />
        </>}
    </g>}
    {kind === "shoes" && [0, 33].map(x => <g key={x} transform={`translate(${x} 0)`}>
      {style === "boots" ? <>
        <path fill={fabric} d="M6 16H27V37Q40 38 40 53H5Z" />
        <rect x="4" y="15" width="25" height="9" rx="3" fill="#fff2cd" />
        <path stroke="#49364b" strokeWidth="6" d="M5 55H40" />
        <path stroke="#fff2cd" strokeWidth="3" d="M14 30H26M14 36H26" />
      </> : style === "sandals" ? <>
        <rect x="7" y="16" width="26" height="46" rx="12" fill={fabric} />
        <rect x="10" y="19" width="20" height="39" rx="10" fill="#ffebcd" />
        <path stroke={fabric} strokeWidth="8" d="M6 31H34M6 46H34" />
        <rect x="24" y="27" width="7" height="8" rx="2" fill="none" stroke="#ffc04f" strokeWidth="2" />
      </> : style === "hightops" ? <>
        <path fill={fabric} d="M6 14H26V34Q29 39 36 42Q41 45 38 56H5Z" />
        <path fill="white" d="M28 40Q42 42 38 56H26Q24 46 28 40" />
        <path stroke="white" strokeWidth="4" d="M5 53H38M12 22H24M12 30H25" />
      </> : <>
        <path fill={fabric} d="M7 24H25Q26 38 34 41Q41 44 38 56H5Z" />
        <path stroke="white" strokeWidth="4" d="M5 52H38M18 33H27M20 39H31" />
      </>}
    </g>)}
  </svg>;
}
