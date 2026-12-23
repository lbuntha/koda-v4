/**
 * SC13-07: a small picture of each growing object for the "My growing things"
 * card. It grows with the stage (0 = just started, 3 = fully grown) and fades
 * when the place is thirsty, so the card matches what the child sees in the City.
 */
import { WordPicture } from "../../../puzzles/ui/WordPicture";
import { useGrowthThumb } from "./growthThumbs";

const DRY = "grayscale-[60%] opacity-80";

/** The real 3D object on a soft glass disc; the drawing below stands in while it
 *  is drawn, or on a phone that cannot draw 3D. */
export function GrowthPicture({ art, stage, thirsty, picture, delay = 0, small = false }: {
  art: string; stage: number; thirsty?: boolean;
  /** The owner's Art picture for this stage (City Studio); none = the 3D model. */
  picture?: string;
  /** Seconds, so the tiles don't all bob together. */
  delay?: number;
  /** Beside a line of text. */
  small?: boolean;
}) {
  const model = useGrowthThumb(art, Math.max(0, Math.min(3, stage)), Boolean(thirsty));
  return (
    <span className={(small ? "size-12" : "size-[4.5rem]") + " grid shrink-0 place-items-center rounded-full ring-1 ring-white/80 " +
      "bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#f5f3ff_45%,#e0e7ff_100%)] " +
      "shadow-[inset_0_2px_0_rgba(255,255,255,0.95),0_6px_14px_rgba(109,40,217,0.18)]"}>
      <span className="koda-bob grid place-items-center" style={{ animationDelay: `${delay}s` }}>
        {/* The 3D model is already faded when thirsty; an owner's picture and the drawing fade here. */}
        {picture
          ? <span className={thirsty ? DRY : ""}><WordPicture id={picture} label="" size={small ? 40 : 60} /></span>
          : model
            ? <img src={model} alt="" aria-hidden className={(small ? "size-10" : "size-[3.75rem]") + " object-contain drop-shadow-[0_3px_3px_rgba(76,29,149,0.18)]"} draggable={false} />
            : <GrowthIcon art={art} stage={stage} thirsty={thirsty} small={small} />}
      </span>
    </span>
  );
}

export function GrowthIcon({ art, stage, thirsty, small }: { art: string; stage: number; thirsty?: boolean; small?: boolean }) {
  const s = Math.max(0, Math.min(3, stage));
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={(small ? "size-9" : "size-14") + " shrink-0 " + (thirsty ? DRY : "")}>
      <ellipse cx="32" cy="58" rx="22" ry="4" fill="#cbd5e1" opacity=".6" />
      {art === "mangoTree" && <MangoTree s={s} droop={thirsty} />}
      {art === "lotusGarden" && <Lotus s={s} />}
      {art === "fruitCart" && <Cart s={s} />}
      {art === "weatherStation" && <Station s={s} />}
    </svg>
  );
}

function MangoTree({ s, droop }: { s: number; droop?: boolean }) {
  const r = [7, 11, 15, 17][s];
  const top = 50 - [10, 16, 22, 26][s];
  return <g>
    <rect x="30" y={top + r - 2} width="4" height={58 - top - r + 2} rx="2" fill="#92400e" />
    {droop
      ? <ellipse cx="32" cy={top + 4} rx={r + 3} ry={r * .6} fill="#16a34a" />
      : <><circle cx="32" cy={top} r={r} fill="#22c55e" />
        {s >= 2 && <><circle cx={32 - r * .7} cy={top + r * .4} r={r * .55} fill="#16a34a" />
          <circle cx={32 + r * .7} cy={top + r * .4} r={r * .55} fill="#16a34a" /></>}</>}
    {s === 3 && !droop && [[24, top + 4], [37, top - 3], [40, top + 8]].map(([x, y]) =>
      <ellipse key={x} cx={x} cy={y} rx="3" ry="4" fill="#fb923c" />)}
  </g>;
}

function Lotus({ s }: { s: number }) {
  return <g>
    <ellipse cx="32" cy="50" rx="24" ry="8" fill="#7dd3fc" />
    <ellipse cx="20" cy="49" rx="8" ry="3" fill="#22c55e" />
    {s >= 1 && <Flower x={32} y={46} />}
    {s >= 2 && <Flower x={44} y={48} small />}
    {s >= 3 && <Flower x={20} y={44} small />}
  </g>;
}
function Flower({ x, y, small }: { x: number; y: number; small?: boolean }) {
  const k = small ? .7 : 1;
  return <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 0 C-8 -6 -8 -16 0 -22 C8 -16 8 -6 0 0Z" fill="#f472b6" />
    <path d="M0 0 C-10 -2 -15 -10 -13 -16 C-5 -14 -1 -6 0 0Z" fill="#f9a8d4" />
    <path d="M0 0 C10 -2 15 -10 13 -16 C5 -14 1 -6 0 0Z" fill="#f9a8d4" />
  </g>;
}

function Cart({ s }: { s: number }) {
  const fruit = [["#fb923c", 22], ["#ec4899", 32], ["#ef4444", 42]].slice(0, s);
  return <g>
    <rect x="12" y="32" width="40" height="16" rx="3" fill="#fecdd3" />
    <path d="M9 32 h46 l-5 -9 h-36 z" fill="#f43f5e" />
    {fruit.map(([c, x]) => <circle key={x} cx={x as number} cy="38" r="5" fill={c as string} />)}
    <circle cx="19" cy="52" r="5" fill="#475569" /><circle cx="45" cy="52" r="5" fill="#475569" />
  </g>;
}

function Station({ s }: { s: number }) {
  return <g>
    <rect x="22" y="44" width="20" height="10" rx="2" fill="#94a3b8" />
    <rect x="30" y="18" width="4" height="28" fill="#64748b" />
    {s >= 1 && <rect x="14" y="36" width="14" height="8" rx="1" fill="#0ea5e9" transform="rotate(-15 21 40)" />}
    {s >= 2 && <path d="M32 18 l10 -6 M32 18 l-10 -6 M32 18 l0 11" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />}
    {s >= 3 && <path d="M40 30 a8 8 0 0 1 10 -8 l-5 9 z" fill="#e0f2fe" stroke="#0ea5e9" strokeWidth="2" />}
  </g>;
}
