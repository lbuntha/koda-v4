import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { Picture } from "../../kit/early/Picture";
import { words } from "../internal/say";
import { Meadow, Numeral, Row, times } from "./parts";
import type { Scene } from "./types";

/** Where dots go on a 3 × 3 card, as on a dice. */
const dicePlaces = (n: number) => (n === 6 ? [1, 2, 3, 7, 8, 9] : n % 2 ? [5, 1, 9, 3, 7] : [1, 9, 3, 7]);

export const DotCard: Scene = ({ art }) => {
  const places = dicePlaces(art.n);
  return (
    <Meadow>
      <Picture name="rabbit" className="absolute bottom-1 left-[1%] h-20 max-w-[23%] object-contain" />
      <Picture name="cloud" className="absolute right-[2%] top-2 w-1/5" />
      <div className="grid grid-cols-3 grid-rows-3 gap-1 rounded-3xl border-b-4 border-indigo-200 bg-white p-3 shadow-md">
        {times(art.n, (i) => (
          <span key={i} className="block size-[clamp(1.6rem,5dvh,2.5rem)]" style={{ gridColumn: ((places[i] - 1) % 3) + 1, gridRow: Math.ceil(places[i] / 3) }}>
            <Picture name="sphere-purple" className="size-full object-contain" />
          </span>
        ))}
      </div>
    </Meadow>
  );
};

/** Long enough to see how many, too short to count them one by one. */
const FIRST_LOOK_MS = 3500;
const NEXT_LOOK_MS = 1500;

/** The dots hide after a look, so the child learns to see "five" at once. A tap shows them again. */
export const QuickDots: Scene = ({ art, answer }) => {
  const [look, setLook] = useState(1);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setHidden(false);
    const id = window.setTimeout(() => setHidden(true), look === 1 ? FIRST_LOOK_MS : NEXT_LOOK_MS);
    return () => window.clearTimeout(id);
  }, [look]);
  return (
    <div className="relative w-full">
      <DotCard art={art} answer={answer} />
      {hidden && !answer && (
        <button type="button" aria-label={words.peek} onClick={() => setLook((n) => n + 1)}
          className="absolute inset-0 m-auto grid size-32 touch-manipulation place-items-center rounded-3xl bg-violet-600 text-white shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-300">
          <Eye size={52} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

const BIRD_LEFT = [4, 55, 26, 76, 6, 49, 74, 32, 1, 56];
const BIRD_TOP = [5, 36, 63, 4, 39, 3, 66, 18, 70, 68];
export const BirdGarden: Scene = ({ art }) => (
  <Meadow className="h-44">
    {times(art.n, (i) => <Picture key={i} name="bird" className="absolute h-12 w-[18%] object-contain" style={{ left: `${BIRD_LEFT[i]}%`, top: `${BIRD_TOP[i]}%` }} />)}
  </Meadow>
);

export const OrangeShelf: Scene = ({ art }) => (
  <Meadow>
    <Picture name="rabbit" className="h-14" />
    <div className="min-h-14 w-full border-b-8 border-[#7a3a1b]"><Row count={art.n} name="orange" columns={5} /></div>
  </Meadow>
);

export const BigNumber: Scene = ({ art }) => (
  <Meadow>
    <Picture name="rabbit" className="absolute bottom-1 left-2 h-24" />
    <span className="rounded-2xl bg-white p-2 shadow"><Numeral value={String(art.n)} size={84} /></span>
  </Meadow>
);

/** Two rows of ten, so a full ten can be seen before it is counted. */
export const PencilTens: Scene = ({ art, answer }) => (
  <Meadow>
    <div className="grid w-full grid-cols-10 gap-x-1 gap-y-8 py-4">
      {times(art.n, (i) => (
        <Picture key={i} name="pencil-middle"
          className={`mx-auto w-full -rotate-90 scale-150 rounded-xl ${answer && i < Math.floor(art.n / 10) * 10 ? "bg-emerald-200 ring-2 ring-emerald-600" : ""}`} />
      ))}
    </div>
  </Meadow>
);
