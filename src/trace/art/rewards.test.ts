import { expect, it } from "vitest";
import { CoinLedger } from "../../lib/coinLedger";
import { installCoinEarner } from "../../lib/coinEarner";
import { CoinsAPI } from "../../lib/coins";
import { setActiveLearner } from "../../lib/learning/learningLog";
import { ArtRound } from "./rewards";
import { TraceProgress } from "../progress/store";
import { shippedItems } from "./pictures";

const house = shippedItems[0];
// Installed once for the whole app, as in main.
installCoinEarner();

it("credits a guided drawing once and displays only the amount remaining below the daily cap", () => {
  const learner = "art-learner";
  setActiveLearner({ id: learner });
  try {
    CoinsAPI.update({ enabled: true, dailyCap: 10, welcomeGift: 0, firstRound: 0 });
    CoinLedger.earn(learner, { coins: 9, why: "round", cap: 10 });
    const round = new ArtRound(house);
    const last = house.strokes.length - 1;
    house.strokes.forEach((_, i) => round.accept(false, i, 100));
    for (let i = 0; i < last; i++) round.accept(true, i, 100);
    expect(CoinLedger.balance(learner)).toBe(9);
    expect(round.accept(true, last, 100)).toBe(1);
    expect(round.accept(true, last, 100)).toBe(0);
    expect(CoinLedger.balance(learner)).toBe(10);
    expect(TraceProgress.get(house.id, learner).status).toBe("canDo");
  } finally {
    setActiveLearner(null);
  }
});

it("lets a child start a step over and still pays once at the end", () => {
  const learner = "art-again";
  setActiveLearner({ id: learner });
  try {
    CoinsAPI.update({ enabled: true, dailyCap: 100, welcomeGift: 0, firstRound: 0 });
    const round = new ArtRound(house);
    house.strokes.forEach((_, i) => round.accept(false, i, 100));
    round.accept(true, 0, 60);
    round.restart(true);
    const paid = house.strokes.map((_, i) => round.accept(true, i, 100));
    expect(paid.slice(0, -1).every((c) => c === 0)).toBe(true);
    expect(paid[paid.length - 1]).toBeGreaterThan(0);
    const balance = CoinLedger.balance(learner);
    round.restart(true);
    house.strokes.forEach((_, i) => expect(round.accept(true, i, 100)).toBe(0));
    expect(CoinLedger.balance(learner)).toBe(balance);
  } finally {
    setActiveLearner(null);
  }
});
