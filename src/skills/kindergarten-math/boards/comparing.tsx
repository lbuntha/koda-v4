import { Flag } from "lucide-react";
import { Picture } from "../../kit/early/Picture";
import { Meadow, Row, times } from "./parts";
import { valueOf, type Scene } from "./types";

export const RabbitsAndCarrots: Scene = ({ art, answer }) => (
  <Meadow>
    <Row count={art.n} columns={art.n} name="rabbit" />
    <Row count={answer ? art.n : art.m} columns={art.n} name="carrot-middle" />
  </Meadow>
);

/** The bigger group stands close together, the smaller one spreads out. */
export const TwoRows: Scene = ({ art }) => (
  <Meadow>
    {["duck", "frog"].map((name) => {
      const more = art.items[0] === name;
      return (
        <div key={name} className={`flex w-full ${more ? "justify-center" : "justify-between"}`}>
          {times(more ? art.n : art.m, (i) => <Picture key={i} name={name} className="w-[13%]" />)}
        </div>
      );
    })}
  </Meadow>
);

export const DuckRow: Scene = ({ art }) => <Meadow><Row name="duck" count={art.n} columns={Math.min(5, art.n)} /></Meadow>;

export const Podium: Scene = ({ answer }) => (
  <Meadow>
    <Picture name="rabbit" className="absolute bottom-2 left-2 h-20" />
    <div className="flex h-24 items-end gap-2">
      {[30, 60, 90].map((height) => (
        <div key={height} className="grid w-10 place-items-center rounded-t-xl bg-violet-600 text-2xl font-bold text-white" style={{ height }}>{height === 90 ? valueOf(answer) : ""}</div>
      ))}
    </div>
  </Meadow>
);

export const Queue: Scene = ({ art, answer }) => (
  <Meadow>
    <div className="flex w-full items-end">
      <Flag className="mb-2 shrink-0" fill="currentColor" aria-hidden="true" />
      {art.items.map((name, i) => (
        <Picture key={name} name={name} className={`w-[17%] rounded-xl ${answer && i === art.n - 1 ? "bg-white ring-4 ring-emerald-600" : ""}`} />
      ))}
    </div>
  </Meadow>
);
