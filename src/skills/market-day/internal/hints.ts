import { tx } from "./i18n";
import { fewestFrom, fewestNotes, money, sum, waysToPay, RIEL_STEPS_PER_DOLLAR, type Currency } from "./money";
import { itemName, type MarketQuestion } from "./questions";

/**
 * The hint ladder after the lesson's own tip: a rung about *this* question and
 * the child's work so far, then a worked rung. One ladder per mode — modes go
 * wrong in different ways (SKILL_DEVELOPMENT.md §0.1).
 *
 * Choice tasks stop short of naming the card. Action tasks (paying, building
 * change) may show the whole action in the worked rung.
 */

export interface LiveState {
  /** Notes in the tray, in steps. */
  tray: number[];
  /** two-ways: the first payment, once made. */
  firstWay?: string;
  /** count: notes counted so far. */
  counted: number;
  /** order: values placed so far. */
  placed: string[];
  /** save: days saved so far. */
  days: number;
}

/** "1 thousand 5 hundred" / "1 ten 5 ones": the two places a price is compared by. */
export function places(steps: number, c: Currency): string {
  const big = Math.floor(steps / 10);
  const small = steps % 10;
  return tx(c === "KHR" ? "place.riel" : "place.dollars", { big, small });
}

const notesText = (notes: number[], c: Currency): string => notes.map((n) => money(n, c)).join(" + ");

export function marketHints(q: MarketQuestion, live: LiveState): string[] {
  const c = q.currency;
  const m = (s: number) => money(s, c);
  const tray = sum(live.tray);
  switch (q.mode) {
    case "name":
      return [tx("hint.name.look"), tx("hint.name.digits", { amount: m(Number(q.answer)) })];
    case "order-notes":
      return [tx("hint.orderNotes.first"), tx("hint.orderNotes.digits")];
    case "count": {
      const p = q.pile!;
      const seq = Array.from({ length: Math.min(3, p.count) }, (_, i) => m(p.note * (i + 1))).join(", ");
      return [tx("hint.count.live", { n: live.counted, of: p.count }), tx("hint.count.worked", { seq })];
    }
    case "single":
    case "mixed":
    case "fewest":
    case "two-ways":
    case "change-build": {
      const target = q.target ?? 0;
      const live1 = tray === 0
        ? tx(q.mode === "change-build" ? "hint.pay.startChange" : "hint.pay.start", { amount: m(target) })
        : tray < target
          ? tx("hint.pay.short", { need: m(target - tray) })
          : tray > target
            ? tx("hint.pay.over", { extra: m(tray - target) })
            : tx(q.mode === "change-build" ? "hint.pay.readyChange" : "hint.pay.ready");
      if (q.mode === "fewest") {
        return [live1, tx("hint.pay.worked", { notes: notesText(fewestFrom(target, q.wallet) ?? fewestNotes(target), c) })];
      }
      if (q.mode === "two-ways") {
        const ways = waysToPay(target, q.wallet).filter((w) => w !== live.firstWay);
        const way = (ways[0] ?? "").split("+").filter(Boolean).map(Number);
        return [live.firstWay ? tx("hint.pay.other") : live1, tx("hint.pay.worked", { notes: notesText(way, c) })];
      }
      if (q.mode === "change-build") {
        return [tx("hint.change.countUp", { price: m(q.price!), paid: m(q.paid!) }), live1, tx("hint.pay.worked", { notes: notesText(fewestFrom(target, q.wallet) ?? [], c) })];
      }
      return [live1, tx("hint.pay.worked", { notes: notesText(fewestFrom(target, q.wallet) ?? fewestNotes(target), c) })];
    }
    case "read":
      return [tx("hint.read.whole"), tx("hint.read.digits", { amount: m(q.items.find((s) => s.key === q.answer)!.price) })];
    case "compare":
    case "order":
      return [
        tx(c === "KHR" ? "hint.compare.riel" : "hint.compare.dollars"),
        q.items.map((s) => `${itemName(s.item)}: ${places(s.price, c)}`).join(". ") + ".",
      ];
    case "enough": {
      const price = q.items[0].price;
      return [tx("hint.enough.compare", { price: m(price), have: m(q.have!) }), tx("hint.enough.places", { price: places(price, c), have: places(q.have!, c) })];
    }
    case "budget":
      return [
        tx("hint.budget.rule", { have: m(q.have!) }),
        q.items.map((s) => tx(s.price <= q.have! ? "hint.budget.fits" : "hint.budget.tooMuch", { item: itemName(s.item), price: m(s.price) })).join(" "),
      ];
    case "budget-pair":
      return [tx("hint.pair.cheapest"), tx("hint.pair.add", { have: m(q.have!) })];
    case "deal": {
      const d = q.deal!;
      return [
        tx("hint.deal.each", { count: d.need, each: m(d.each) }),
        tx("hint.deal.worked", { count: d.need, each: m(d.each), total: m(d.each * d.need), bundle: m(d.bundle.price) }),
      ];
    }
    case "total": {
      const parts = q.items.map((s) => s.price);
      const big = parts.map((p) => Math.floor(p / 10)).join(" + ");
      const small = parts.map((p) => p % 10).join(" + ");
      return [
        tx(c === "KHR" ? "hint.total.riel" : "hint.total.dollars"),
        tx(c === "KHR" ? "hint.total.partsRiel" : "hint.total.partsDollars", { big, small }),
      ];
    }
    case "estimate": {
      const total = sum(q.items.map((s) => s.price));
      return [tx("hint.estimate.add", { to: m(10) }), tx("hint.estimate.worked", { total: m(total), lo: m(Math.floor(total / 10) * 10), hi: m(Math.ceil(total / 10) * 10) })];
    }
    case "check": {
      const total = sum(q.items.map((s) => s.price));
      return [tx("hint.check.add"), tx("hint.check.worked", { sum: q.items.map((s) => m(s.price)).join(" + "), total: m(total) })];
    }
    case "change":
      return [tx("hint.change.countUp", { price: m(q.price!), paid: m(q.paid!) }), tx("hint.change.worked", { price: m(q.price!), paid: m(q.paid!) })];
    case "check-change": {
      const right = q.paid! - q.price!;
      return [tx("hint.checkChange.rule", { paid: m(q.paid!), price: m(q.price!) }), tx("hint.checkChange.worked", { right: m(right), given: m(q.given!) })];
    }
    case "save": {
      const j = q.jar!;
      return [tx("hint.save.live", { days: live.days, saved: m(j.per * live.days), goal: m(j.goal) }), tx("hint.save.worked", { per: m(j.per), goal: m(j.goal) })];
    }
    case "convert":
      return [tx("hint.convert.rate"), q.paidCurrency === "USD"
        ? tx("hint.convert.toRiel", { n: q.paid! })
        : tx("hint.convert.toDollars", { riel: money(q.paid!, "KHR") })];
    case "pay-dollar":
      return [tx("hint.convert.rate"), tx("hint.change.worked", { price: m(q.price!), paid: money(RIEL_STEPS_PER_DOLLAR, "KHR") })];
    case "mix-total": {
      const [a, b] = q.items;
      return [tx("hint.mix.first"), tx("hint.mix.worked", { dollars: money(a.price, "USD"), riel: money(a.price * RIEL_STEPS_PER_DOLLAR, "KHR"), other: m(b.price) })];
    }
  }
}
