import React, { useCallback, useMemo, useRef, useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import type { ActivityProps } from "../../types";
import type { ErrorKind } from "../../../lib/learning/events";
import { SkillRound, SPRING, isPractice, openWith, playCopy, stagger, useMotionOK, useSkillRound } from "../../kit";
import { useT } from "../../../lib/i18n";
import { themeSystem } from "../../../lib/themeSystem";
import { tx, listAnd } from "../internal/i18n";
import { marketHints } from "../internal/hints";
import { money, notesKey, parseTyped, sum, units, RIEL_STEPS_PER_DOLLAR, type Currency } from "../internal/money";
import { buildQuestion, itemName, pairFits, spokenMoney, type Choice, type MarketQuestion, type MarketSetup, type Shown } from "../internal/questions";
import { ItemPicture, NoteFace, PriceTag, Stall } from "./parts";

/**
 * Market Day: shop, pay and get your change — in riel and in dollars.
 *
 * One screen for all four activities (notes, pay, stall, till), as Reverse
 * Math has one screen for its two. The lesson's spec decides what is asked;
 * nothing here branches on a level. Everything around the play area — top bar,
 * prompt, hints, feedback, the end of the round — is the kit's `SkillRound`.
 */

export interface MarketParams extends MarketSetup {
  question?: MarketSetup;
}

const setupOf = (params: MarketParams): MarketSetup => ({ ...params, ...params.question });
const freshSeed = (): string => Math.random().toString(36).slice(2, 10);

interface Board {
  qid: string;
  /** Ids of wallet notes now in the tray, in the order they went in. */
  tray: number[];
  firstWay?: string;
  counted: number;
  placed: string[];
  selected: string[];
  pad: string;
  days: number;
  stripFilled: number;
  /** An item or card that should wiggle once. */
  wiggle?: string;
  /** A refused move's note — not an answer. */
  note?: string;
}

const fresh = (qid: string): Board => ({ qid, tray: [], counted: 0, placed: [], selected: [], pad: "", days: 0, stripFilled: 0 });

const card =
  "min-h-12 rounded-2xl border-2 border-b-4 border-line bg-surface px-3 py-2 text-lg font-black tabular-nums text-ink shadow-sm transition active:translate-y-0.5 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";
const mainButton =
  "min-h-12 w-full max-w-xs rounded-2xl bg-indigo-600 px-6 py-2 text-base font-black text-white shadow-sm transition disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2";
const label = "text-xs font-black uppercase tracking-wide text-muted";

export const MarketDay: React.FC<ActivityProps<MarketParams>> = ({ params, koda, onComplete, lesson }) => {
  useT();
  const motionOK = useMotionOK();
  const setup = useMemo(() => setupOf(params), [params]);
  const copy = playCopy(params);
  const practising = isPractice(setup);
  const total = setup.questionsPerRound ?? 6;
  const speechEnabled = koda.config.isEnabled("audio_speech", true);
  const soundEnabled = koda.config.isEnabled("sound_chimes", true);
  const hapticsEnabled = koda.config.isEnabled("haptic_feedback", true);

  /* New numbers every play; StrictMode's second call of the same index gets the same question. */
  const seed = useRef(freshSeed());
  const furthest = useRef(0);
  const asked = useRef(new Map<number, MarketQuestion>());
  const nextQuestion = useCallback((index: number) => {
    if (index === 1 && furthest.current > 1) {
      seed.current = freshSeed();
      asked.current = new Map();
    }
    furthest.current = Math.max(furthest.current, index);
    const known = asked.current.get(index);
    if (known) return known;
    const q = buildQuestion(setup, index, seed.current);
    asked.current.set(index, q);
    return q;
  }, [setup]);

  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    resumable: practising,
    nextQuestion,
    onComplete,
  });
  const q = round.question as MarketQuestion;
  const c = q.currency;
  const m = (s: number, cur: Currency = c) => money(s, cur);

  const [stored, setStored] = useState<Board>(() => fresh(q.id));
  const board = stored.qid === q.id ? stored : fresh(q.id);
  const update = (next: Partial<Board>) => setStored({ ...board, ...next });
  const locked = Boolean(round.feedback);
  const solved = round.feedback?.status === "correct";

  const sound = (name: "pop" | "success" | "error") => {
    if (soundEnabled && koda.sound.isEnabled()) koda.sound.play(name);
  };
  const buzz = (ok: boolean) => {
    if (!hapticsEnabled) return;
    if (ok) koda.haptics.success();
    else koda.haptics.pulse("error");
  };
  const say = (text: string) => {
    if (practising || !speechEnabled) return;
    void koda.speech.say(text, { rate: koda.config.get("speechRate", 1) });
  };
  const wiggle = (key: string, extra: Partial<Board> = {}) => {
    setStored({ ...board, ...extra, wiggle: undefined });
    window.setTimeout(() => setStored((b) => (b.qid === q.id ? { ...b, wiggle: key } : b)), 10);
  };

  const submit = (correct: boolean, given: string, message: string, errorKind?: ErrorKind) => {
    sound(correct ? "success" : "error");
    buzz(correct);
    round.submit({
      correct,
      given,
      expected: q.expected,
      errorKind: correct ? undefined : errorKind ?? "unknown",
      title: tx(correct ? "right.title" : "wrong.title"),
      message,
    });
  };

  /* ---------- tray (pay modes) ---------- */

  const trayNotes = board.tray.map((i) => q.wallet[i]);
  const trayTotal = sum(trayNotes);
  const target = q.target ?? 0;
  const changeMode = q.mode === "change-build";

  const toTray = (i: number) => {
    if (locked || board.tray.includes(i)) return;
    update({ tray: [...board.tray, i], note: undefined });
    sound("pop");
  };
  const fromTray = (i: number) => {
    if (locked) return;
    update({ tray: board.tray.filter((k) => k !== i), note: undefined });
    sound("pop");
  };

  const pay = () => {
    if (locked) return;
    if (!board.tray.length) {
      update({ note: tx("note.emptyTray") });
      return;
    }
    const key = notesKey(trayNotes);
    const given = `${m(trayTotal)} (${trayNotes.map((n) => m(n)).join(" + ")})`;
    if (trayTotal !== target) {
      const diff = Math.abs(trayTotal - target);
      wiggle("tray");
      submit(false, given,
        tx(trayTotal < target ? "wrong.short" : "wrong.over", { paid: m(trayTotal), need: m(target - trayTotal), extra: m(trayTotal - target) }),
        diff === 1 ? "off_by_one" : "off_by_more");
      return;
    }
    if (q.mode === "fewest" && trayNotes.length !== q.fewest) {
      submit(false, given, tx("wrong.fewest", { n: q.fewest ?? 0 }), "unknown");
      return;
    }
    if (q.mode === "two-ways") {
      if (!board.firstWay) {
        // The first way is right: keep it, empty the tray, ask for another way. Not an answer yet.
        update({ firstWay: key, tray: [], note: undefined });
        sound("success");
        say(tx("right.firstWay", { amount: spokenMoney(target, c) }));
        return;
      }
      if (key === board.firstWay) {
        submit(false, given, tx("wrong.sameWay"), "unknown");
        return;
      }
      submit(true, given, tx("right.twoWays", { amount: m(target) }));
      return;
    }
    submit(true, given, q.mode === "fewest"
      ? tx("right.fewest", { amount: m(target), n: trayNotes.length })
      : changeMode ? tx("right.change", { amount: m(target) }) : tx("right.pay", { amount: m(target) }));
  };

  /* ---------- one-tap choices ---------- */

  const choose = (choice: Choice) => {
    if (locked) return;
    const correct = choice.value === q.answer;
    if (correct) {
      submit(true, choice.label, tx("right.answer", { answer: choice.label }));
      return;
    }
    wiggle(choice.value);
    const shown = q.items.find((s) => s.key === choice.value);
    submit(false, choice.label,
      shown && (q.mode === "compare" || q.mode === "read") ? tx("wrong.costs", { item: itemName(shown.item), price: priceText(shown) }) : tx("wrong.look"),
      q.mode === "compare" ? "reversed" : "unknown");
  };

  /* ---------- order ---------- */

  const place = (value: string) => {
    if (locked) return;
    const at = board.placed.indexOf(value);
    if (at >= 0) {
      update({ placed: board.placed.slice(0, at), note: undefined });
      sound("pop");
      return;
    }
    const placed = [...board.placed, value];
    sound("pop");
    if (placed.length < (q.order?.length ?? 0)) {
      update({ placed, note: undefined });
      return;
    }
    const correct = placed.join("|") === q.order!.join("|");
    const labelOf = (v: string) => q.choices.find((x) => x.value === v)?.price ?? q.choices.find((x) => x.value === v)?.label ?? v;
    update({ placed: correct ? placed : [] });
    submit(correct, placed.map(labelOf).join(" < "),
      correct ? tx("right.order", { order: placed.map(labelOf).join(" < ") }) : tx(q.mode === "order-notes" ? "wrong.orderNotes" : "wrong.order"),
      "sequence_slip");
  };

  /* ---------- select (budget) ---------- */

  const toggle = (key: string) => {
    if (locked) return;
    const on = board.selected.includes(key);
    update({ selected: on ? board.selected.filter((k) => k !== key) : [...board.selected, key], note: undefined });
    sound("pop");
  };
  const done = () => {
    if (locked) return;
    const picked = [...board.selected].sort();
    const names = picked.map((k) => itemName(q.items.find((s) => s.key === k)!.item));
    if (q.mode === "budget-pair") {
      if (picked.length !== 2) {
        update({ note: tx("note.pickTwo") });
        return;
      }
      const totalPicked = sum(picked.map((k) => q.items.find((s) => s.key === k)!.price));
      if (pairFits(q, picked)) submit(true, names.join(" + "), tx("right.pair", { total: m(totalPicked), have: m(q.have!) }));
      else {
        wiggle(picked[1]);
        submit(false, names.join(" + "), tx("wrong.pairOver", { total: m(totalPicked), have: m(q.have!) }), "off_by_more");
      }
      return;
    }
    if (!picked.length) {
      update({ note: tx("note.pickOne") });
      return;
    }
    const over = picked.map((k) => q.items.find((s) => s.key === k)!).find((s) => s.price > q.have!);
    if (over) {
      wiggle(over.key);
      submit(false, names.join(", "), tx("wrong.budgetOver", { item: itemName(over.item), price: m(over.price), have: m(q.have!) }), "off_by_more");
      return;
    }
    const correct = picked.join("|") === (q.select ?? []).join("|");
    submit(correct, names.join(", "), correct ? tx("right.budget", { items: listAnd(names) }) : tx("wrong.budgetMissing"), "unknown");
  };

  /* ---------- pad ---------- */

  const padCurrency = q.answerCurrency ?? c;
  const type = (key: string) => {
    if (locked) return;
    const next = key === "del" ? board.pad.slice(0, -1) : board.pad.length >= 6 || (board.pad === "" && key === "0") ? board.pad : board.pad + key;
    update({ pad: next, note: undefined });
    sound("pop");
  };
  const checkPad = () => {
    if (locked || !board.pad) return;
    const value = parseTyped(board.pad, padCurrency);
    const correct = value === q.answerSteps;
    const shown = value === null ? board.pad : m(value, padCurrency);
    submit(correct, shown,
      correct ? tx("right.change", { amount: m(q.answerSteps!, padCurrency) }) : tx("wrong.typed", { typed: shown }),
      value !== null && Math.abs(value - (q.answerSteps ?? 0)) === 1 ? "off_by_one" : value !== null && Math.abs(value - (q.answerSteps ?? 0)) % 10 === 0 ? "place_value" : "off_by_more");
  };

  /* ---------- hints ---------- */

  const hints = practising ? [] : openWith(copy.kidTip, marketHints(q, {
    tray: trayNotes,
    firstWay: board.firstWay,
    counted: board.counted,
    placed: board.placed,
    days: board.days,
  }));

  /* ---------- drawing ---------- */

  function priceText(s: Shown): string {
    return money(s.price, s.currency ?? c);
  }

  const wiggleProps = (key: string) =>
    motionOK && board.wiggle === key ? { animate: { x: [0, -8, 8, -5, 5, 0] }, transition: { duration: 0.4 } } : {};

  /** An item on the stall: tap it and it wiggles and says its name and price. */
  const ItemOnStall: React.FC<{ s: Shown; i: number; size?: number; onTap?: () => void; pressed?: boolean; disabled?: boolean; ariaLabel?: string; rank?: number }> = ({ s, i, size = 72, onTap, pressed, disabled, ariaLabel, rank }) => {
    const text = priceText(s);
    const handle = onTap ?? (() => {
      wiggle(s.key);
      say(`${itemName(s.item)}, ${spokenMoney(s.price, s.currency ?? c)}`);
    });
    return (
      <motion.button
        type="button"
        disabled={disabled}
        aria-pressed={pressed}
        aria-label={ariaLabel ?? tx("ui.itemCost", { item: itemName(s.item), price: text })}
        onClick={handle}
        initial={motionOK ? { y: 24, opacity: 0 } : false}
        animate={{ y: 0, opacity: 1, ...(motionOK && board.wiggle === s.key ? { x: [0, -8, 8, -5, 5, 0], rotate: [0, -4, 4, 0] } : {}) }}
        transition={{ ...SPRING.enter, delay: motionOK ? stagger(i) : 0 }}
        className={`relative flex flex-col items-center gap-1 rounded-2xl border-2 px-2 pb-2 pt-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          pressed ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50" : "border-transparent bg-surface/70 dark:bg-slate-900/60"
        }`}
      >
        <ItemPicture item={s.item} size={size} float={motionOK && !locked} index={i} />
        <PriceTag text={text} />
        {rank !== undefined && (
          <motion.span initial={motionOK ? { scale: 0 } : false} animate={{ scale: 1 }} transition={SPRING.celebrate} className="absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-sm font-black text-white">
            {rank}
          </motion.span>
        )}
        {pressed && rank === undefined && (
          <motion.span initial={motionOK ? { scale: 0 } : false} animate={{ scale: 1 }} transition={SPRING.celebrate} className="absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full bg-indigo-600 text-sm font-black text-white" aria-hidden="true">
            ✓
          </motion.span>
        )}
      </motion.button>
    );
  };

  const choiceButtons = (choices: Choice[], cols = 3) => (
    <div role="group" aria-label={tx("ui.choices")} className={`grid w-full gap-2 ${cols === 2 ? "grid-cols-2" : cols === 1 ? "grid-cols-1" : "grid-cols-3"}`}>
      {choices.map((ch) => (
        <motion.button
          key={ch.value}
          type="button"
          disabled={locked}
          aria-label={ch.spoken ?? ch.label}
          onClick={() => choose(ch)}
          {...wiggleProps(ch.value)}
          className={`${card} ${solved && ch.value === q.answer ? "!border-emerald-500 !bg-emerald-50 dark:!bg-emerald-950/40" : ""}`}
        >
          {ch.note !== undefined ? <NoteFace steps={ch.note} currency={c} size="lg" /> : ch.label}
        </motion.button>
      ))}
    </div>
  );

  const renderPad = () => (
    <div className="flex w-full flex-col items-center gap-2">
      <div aria-live="polite" aria-label={board.pad ? tx("pad.answer", { value: board.pad }) : tx("pad.empty")} className="grid h-14 min-w-40 place-items-center rounded-2xl border-2 border-dashed border-indigo-400 bg-surface px-4 text-2xl font-black tabular-nums text-ink">
        {board.pad ? (padCurrency === "USD" ? `$${Number(board.pad).toLocaleString("en-US")}` : `${Number(board.pad).toLocaleString("en-US")} ៛`) : "?"}
      </div>
      <div role="group" aria-label={tx("pad.group")} className="mx-auto grid w-full max-w-[18rem] grid-cols-4 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "00"].map((k) => (
          <button key={k} type="button" disabled={locked} aria-label={tx("pad.digit", { digit: k })} onClick={() => { type(k[0]); if (k === "00") type("0"); }} className={`${themeSystem.button("secondary", "choice")} !h-12 !w-full`}>
            {k}
          </button>
        ))}
        <button type="button" disabled={locked} aria-label={tx("pad.delete")} onClick={() => type("del")} className={`${themeSystem.button("secondary", "choice")} !h-12 !w-full`}>⌫</button>
      </div>
      <button type="button" onClick={checkPad} disabled={locked || !board.pad} className={mainButton}>{tx("ui.check")}</button>
    </div>
  );

  const singleItem = (extra?: React.ReactNode) => (
    <Stall motionOK={motionOK}>
      <div className="flex w-full items-center justify-center gap-4">
        {q.items[0] && <ItemOnStall s={q.items[0]} i={0} size={88} />}
        {extra && <div className="flex flex-col items-start gap-1.5">{extra}</div>}
      </div>
    </Stall>
  );

  const paidBlock = q.paid !== undefined && (
    <>
      <span className={label}>{tx("ui.paid")}</span>
      <NoteFace steps={q.paid} currency={q.paidCurrency ?? c} size="md" />
    </>
  );

  const renderTray = () => {
    const walletIds = q.wallet.map((_, i) => i).filter((i) => !board.tray.includes(i));
    return (
      <LayoutGroup id={q.id}>
        {board.firstWay && (
          <p className="rounded-xl bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            {tx("ui.firstWay", { notes: board.firstWay.split("+").map((n) => m(Number(n))).join(" + ") })} — {tx("ui.secondWay")}
          </p>
        )}
        <motion.div
          {...wiggleProps("tray")}
          className={`flex min-h-[6.5rem] w-full flex-col gap-2 rounded-2xl border-2 border-dashed p-3 ${solved ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-line bg-surface"}`}
        >
          <div className="flex items-center justify-between">
            <span className={label}>{tx(changeMode ? "ui.trayChange" : "ui.tray")}</span>
            <span className="text-base font-black tabular-nums text-ink">
              {tx("ui.total")} <motion.span key={trayTotal} initial={motionOK ? { scale: 1.3 } : false} animate={{ scale: 1 }} transition={SPRING.tap} className="inline-block">{m(trayTotal)}</motion.span>
            </span>
          </div>
          <div className="flex min-h-10 flex-wrap gap-1.5">
            {board.tray.length === 0 && <span className="text-sm font-semibold text-muted">{tx(changeMode ? "ui.trayEmptyChange" : "ui.trayEmpty")}</span>}
            {board.tray.map((i) => (
              <motion.button
                key={i}
                layoutId={`${q.id}-note-${i}`}
                transition={SPRING.settle}
                type="button"
                disabled={locked}
                aria-label={tx("ui.takeBack", { amount: spokenMoney(q.wallet[i], c) })}
                onClick={() => fromTray(i)}
                className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <NoteFace steps={q.wallet[i]} currency={c} size="sm" />
              </motion.button>
            ))}
          </div>
        </motion.div>
        <div className="flex w-full flex-col gap-1.5">
          <span className={label}>{tx(changeMode ? "ui.till" : "ui.wallet")}</span>
          <div role="group" aria-label={tx(changeMode ? "ui.till" : "ui.wallet")} className="flex flex-wrap justify-center gap-2">
            {walletIds.map((i) => (
              <motion.button
                key={i}
                layoutId={`${q.id}-note-${i}`}
                transition={SPRING.settle}
                type="button"
                disabled={locked}
                aria-label={tx("ui.addNote", { amount: spokenMoney(q.wallet[i], c) })}
                onClick={() => toTray(i)}
                whileTap={motionOK ? { scale: 0.92 } : undefined}
                className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <NoteFace steps={q.wallet[i]} currency={c} size="md" />
              </motion.button>
            ))}
          </div>
        </div>
        <button type="button" onClick={pay} disabled={locked} className={mainButton}>
          {tx(changeMode ? "ui.give" : "ui.pay")}
        </button>
      </LayoutGroup>
    );
  };

  const renderPile = () => {
    const p = q.pile!;
    const left = p.count - board.counted;
    return (
      <Stall motionOK={motionOK}>
        <span className={label}>{tx("ui.pile")}</span>
        <div className="flex min-h-12 flex-wrap justify-center gap-1.5">
          {Array.from({ length: left }, (_, i) => (
            <motion.button
              key={`p${board.counted + i}`}
              type="button"
              disabled={locked}
              aria-label={tx("ui.addNote", { amount: spokenMoney(p.note, c) })}
              onClick={() => {
                const n = board.counted + 1;
                update({ counted: n });
                sound("pop");
                say(spokenMoney(p.note * n, c));
              }}
              style={{ rotate: ((i * 7) % 9) - 4 }}
              className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <NoteFace steps={p.note} currency={c} size="md" />
            </motion.button>
          ))}
        </div>
        <div className="flex w-full flex-wrap justify-center gap-x-1.5 gap-y-1 rounded-2xl border-2 border-dashed border-line bg-surface/70 p-2">
          {Array.from({ length: board.counted }, (_, i) => (
            <motion.span key={i} initial={motionOK ? { y: -24, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={SPRING.settle} className="flex flex-col items-center">
              <NoteFace steps={p.note} currency={c} size="sm" />
              <span className="text-[11px] font-black tabular-nums text-indigo-700 dark:text-indigo-300">{units(p.note * (i + 1), c).toLocaleString("en-US")}</span>
            </motion.span>
          ))}
          {board.counted === 0 && <span className="text-sm font-semibold text-muted">{tx("ui.counted", { amount: m(0) })}</span>}
        </div>
      </Stall>
    );
  };

  const renderStrip = () => {
    const s = q.strip!;
    const boxes = s.to - s.from;
    const stepWord = m(1);
    return (
      <div className="flex w-full flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
        <span className={label}>{tx("ui.strip", { amount: stepWord })}</span>
        <div className="flex gap-1">
          {Array.from({ length: boxes }, (_, i) => {
            const on = i < board.stripFilled;
            return (
              <motion.button
                key={i}
                type="button"
                disabled={locked}
                aria-label={tx("ui.stripBox", { n: i + 1 })}
                aria-pressed={on}
                onClick={() => {
                  const n = on && i === board.stripFilled - 1 ? i : i + 1;
                  update({ stripFilled: n });
                  sound("pop");
                  say(spokenMoney(s.from + n, c));
                }}
                animate={on && motionOK ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                transition={SPRING.tap}
                className={`h-11 flex-1 rounded-lg border-2 text-[10px] font-black transition-colors ${on ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-300 bg-surface text-indigo-700 dark:text-indigo-300"}`}
              >
                +{units(1, c)}
              </motion.button>
            );
          })}
        </div>
        <div className="flex justify-between text-xs font-black tabular-nums text-ink">
          <span>{m(s.from)}</span>
          <span>{m(s.to)}</span>
        </div>
        <span className="self-center rounded-full bg-indigo-50 px-3 py-1 text-sm font-black text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200">
          {tx("ui.countedUp", { amount: m(board.stripFilled) })}
        </span>
      </div>
    );
  };

  const renderJar = () => {
    const j = q.jar!;
    const saved = j.per * board.days;
    const enough = saved >= j.goal;
    return (
      <Stall motionOK={motionOK}>
        <div className="flex w-full items-end justify-center gap-5">
          <div className="flex flex-col items-center gap-1">
            <motion.span animate={enough && motionOK ? { y: [0, -14, 0] } : { y: 0 }} transition={SPRING.celebrate}>
              <ItemPicture item={q.items[0].item} size={76} float={motionOK && !enough} />
            </motion.span>
            <PriceTag text={m(j.goal)} />
          </div>
          <div className="flex flex-col items-center gap-1">
            <div aria-hidden="true" className="h-2.5 w-20 rounded bg-slate-400 dark:bg-slate-500" />
            <div role="img" aria-label={tx("ui.jar", { amount: m(saved) })} className="flex h-36 w-24 flex-col-reverse items-center gap-0.5 overflow-hidden rounded-b-3xl border-4 border-t-0 border-slate-400 bg-white/70 p-1.5 dark:border-slate-500 dark:bg-slate-900/60">
              {Array.from({ length: board.days }, (_, i) => (
                <motion.span key={i} initial={motionOK ? { y: -80, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={SPRING.settle}>
                  <NoteFace steps={j.per} currency={c} size="sm" className="!h-4 !min-w-[4.5rem] !text-[9px]" />
                </motion.span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-black text-ink">{tx("ui.day", { n: board.days })} · {tx("ui.saved", { amount: m(saved) })}</span>
          {enough && <motion.span initial={motionOK ? { scale: 0 } : false} animate={{ scale: 1 }} transition={SPRING.celebrate} className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{tx("ui.enoughNow")}</motion.span>}
        </div>
        <button
          type="button"
          disabled={locked || board.days >= j.days + 3}
          onClick={() => {
            const d = board.days + 1;
            update({ days: d });
            sound("pop");
            say(spokenMoney(j.per * d, c));
          }}
          className={`${card} !text-base`}
        >
          + {tx("ui.saveDay")}
        </button>
      </Stall>
    );
  };

  const renderBasket = (withBar: boolean) => {
    const prices = q.items.map((s) => s.price);
    const all = sum(prices);
    return (
      <Stall motionOK={motionOK}>
        <div className="flex w-full items-center justify-center gap-1">
          {q.items.map((s, i) => (
            <React.Fragment key={s.key}>
              {i > 0 && <span aria-hidden="true" className="text-2xl font-black text-indigo-600 dark:text-indigo-300">+</span>}
              <div className="flex flex-col items-center gap-1">
                <ItemOnStall s={s} i={i} size={q.items.length > 2 ? 56 : 68} />
                {q.stage === "C" && (
                  <div className="flex max-w-[7rem] flex-wrap justify-center gap-0.5">
                    {fewestOf(s.price).map((n, k) => <NoteFace key={k} steps={n} currency={c} size="sm" />)}
                  </div>
                )}
              </div>
            </React.Fragment>
          ))}
        </div>
        {withBar && (
          <div className="flex w-full flex-col gap-1">
            <div className="flex h-11 w-full gap-0.5 overflow-hidden rounded-xl">
              {q.items.map((s, i) => (
                <motion.span
                  key={s.key}
                  initial={motionOK ? { scaleX: 0 } : false}
                  animate={{ scaleX: 1 }}
                  transition={{ ...SPRING.settle, delay: motionOK ? stagger(i, 0.15) : 0 }}
                  style={{ flexGrow: s.price, flexBasis: 0, transformOrigin: "left" }}
                  className={`grid place-items-center text-xs font-black text-white ${["bg-sky-600", "bg-rose-600", "bg-purple-600"][i % 3]}`}
                >
                  {priceText(s)}
                </motion.span>
              ))}
            </div>
            <div aria-hidden="true" className="h-2.5 rounded-b-lg border-2 border-t-0 border-slate-500" />
            <span className="self-center rounded-full bg-indigo-50 px-3 py-0.5 text-base font-black tabular-nums text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200">
              {tx("ui.total")} {solved ? m(all) : "?"}
            </span>
          </div>
        )}
      </Stall>
    );
  };

  function fewestOf(steps: number): number[] {
    const out: number[] = [];
    let left = steps;
    for (const n of [100, 50, 20, 10, 5, 1]) while (left >= n) { out.push(n); left -= n; }
    return out;
  }

  const renderBody = () => {
    switch (q.mode) {
      case "name":
        return (
          <Stall motionOK={motionOK}>
            {choiceButtons(q.choices, q.choices.length > 3 ? 2 : 3)}
          </Stall>
        );
      case "order-notes":
      case "order": {
        const byValue = new Map(q.choices.map((ch) => [ch.value, ch]));
        const notesMode = q.mode === "order-notes";
        return (
          <>
            <Stall motionOK={motionOK}>
              <div role="group" aria-label={tx("ui.choices")} className="flex w-full flex-wrap justify-center gap-2">
                {q.choices.map((ch, i) => {
                  const rank = board.placed.indexOf(ch.value);
                  if (notesMode) {
                    return (
                      <motion.button key={ch.value} type="button" disabled={locked} aria-label={ch.spoken ?? ch.label} aria-pressed={rank >= 0} onClick={() => place(ch.value)} {...wiggleProps(ch.value)}
                        className={`relative rounded-xl p-1 ${rank >= 0 ? "opacity-50" : ""}`}>
                        <NoteFace steps={ch.note!} currency={c} size="lg" />
                        {rank >= 0 && <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">{rank + 1}</span>}
                      </motion.button>
                    );
                  }
                  const s = q.items.find((x) => x.key === ch.value)!;
                  return <ItemOnStall key={s.key} s={s} i={i} size={64} onTap={() => place(s.key)} disabled={locked} ariaLabel={ch.spoken} rank={rank >= 0 ? rank + 1 : undefined} />;
                })}
              </div>
            </Stall>
            <ol aria-label={tx("ui.placed")} className="flex w-full justify-center gap-2">
              {(q.order ?? []).map((_, k) => {
                const v = board.placed[k];
                const ch = v ? byValue.get(v) : undefined;
                return (
                  <li key={k} className="grid h-16 min-w-20 flex-1 place-items-center rounded-2xl border-2 border-dashed border-line bg-surface/70 text-sm font-black tabular-nums text-ink">
                    {ch ? (
                      <motion.span initial={motionOK ? { y: -20, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={SPRING.settle} className="flex flex-col items-center">
                        {ch.note !== undefined ? <NoteFace steps={ch.note} currency={c} size="sm" /> : <><ItemPicture item={ch.item!} size={30} /><span>{ch.price}</span></>}
                      </motion.span>
                    ) : <span className="text-xl text-muted">{k + 1}</span>}
                  </li>
                );
              })}
            </ol>
          </>
        );
      }
      case "count":
        return (<>{renderPile()}{choiceButtons(q.choices)}</>);
      case "single":
      case "mixed":
      case "fewest":
      case "two-ways":
      case "change-build":
        return (
          <>
            {singleItem(<>
              <span className={label}>{tx("ui.price")}</span>
              <PriceTag text={m(q.price!)} className="!text-lg" />
              {changeMode && paidBlock}
            </>)}
            {renderTray()}
          </>
        );
      case "read":
      case "compare":
        return (
          <Stall motionOK={motionOK}>
            <div role="group" aria-label={tx("ui.choices")} className="flex w-full flex-wrap justify-center gap-3">
              {q.items.map((s, i) => (
                <ItemOnStall key={s.key} s={s} i={i} size={q.items.length > 2 ? 64 : 84} disabled={locked} ariaLabel={q.choices[i].spoken} onTap={() => choose(q.choices[i])} pressed={solved && s.key === q.answer} />
              ))}
            </div>
          </Stall>
        );
      case "enough":
        return (<>{singleItem(<><span className={label}>{tx("ui.have")}</span><PriceTag text={m(q.have!)} className="!bg-emerald-700 !text-lg !text-white" /></>)}{choiceButtons(q.choices, 2)}</>);
      case "budget":
      case "budget-pair":
        return (
          <>
            <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
              <span className={label}>{tx("ui.wallet")}</span>
              <div className="flex flex-wrap justify-end gap-1">
                {q.wallet.map((n, k) => <NoteFace key={k} steps={n} currency={c} size="sm" />)}
              </div>
              <span className="text-base font-black tabular-nums text-ink">{m(q.have!)}</span>
            </div>
            <Stall motionOK={motionOK}>
              <div role="group" aria-label={tx("ui.choices")} className="grid w-full grid-cols-2 gap-2">
                {q.items.map((s, i) => {
                  const on = board.selected.includes(s.key);
                  return <ItemOnStall key={s.key} s={s} i={i} size={64} pressed={on} disabled={locked} ariaLabel={tx(on ? "ui.unpick" : "ui.pick", { item: `${itemName(s.item)}, ${spokenMoney(s.price, c)}` })} onTap={() => toggle(s.key)} />;
                })}
              </div>
            </Stall>
            <button type="button" onClick={done} disabled={locked} className={mainButton}>{tx("ui.done")}</button>
          </>
        );
      case "deal":
        return (<>{singleItem()}{choiceButtons(q.choices, 2)}</>);
      case "total":
        return (<>{renderBasket(q.stage !== "C")}{q.kind === "pad" ? renderPad() : choiceButtons(q.choices)}</>);
      case "estimate":
        return (<>{renderBasket(false)}{choiceButtons(q.choices)}</>);
      case "check":
        return (
          <>
            <div className="w-full max-w-xs rounded-2xl border border-line bg-surface p-4 font-mono shadow-sm">
              <p className={`${label} mb-2 text-center`}>{tx("ui.receipt")}</p>
              {q.items.map((s, i) => (
                <motion.div key={s.key} initial={motionOK ? { opacity: 0, y: -6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING.enter, delay: motionOK ? 0.15 * i : 0 }} className="flex items-center justify-between gap-2 py-0.5 text-base text-ink">
                  <span className="flex items-center gap-2"><ItemPicture item={s.item} size={26} />{itemName(s.item)}</span>
                  <span className="font-black tabular-nums">{priceText(s)}</span>
                </motion.div>
              ))}
              <div className="my-2 border-t-2 border-dashed border-line" />
              <div className="flex justify-between text-lg font-black tabular-nums text-ink"><span>{tx("ui.total")}</span><span>{m(q.receiptTotal!)}</span></div>
            </div>
            {choiceButtons(q.choices, 1)}
          </>
        );
      case "change":
      case "pay-dollar":
        return (
          <>
            {singleItem(<>
              <span className={label}>{tx("ui.price")}</span>
              <PriceTag text={m(q.price!)} className="!text-lg" />
              {paidBlock}
            </>)}
            {q.mode === "pay-dollar" && <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-black text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{tx("ui.rate")} · $1 = {m(RIEL_STEPS_PER_DOLLAR)}</span>}
            {q.strip && renderStrip()}
            {q.kind === "pad" ? renderPad() : choiceButtons(q.choices)}
          </>
        );
      case "check-change":
        return (
          <>
            {singleItem(<>
              <span className={label}>{tx("ui.price")}</span>
              <PriceTag text={m(q.price!)} />
              {paidBlock}
            </>)}
            <div className="flex w-full flex-col items-center gap-1 rounded-2xl border border-line bg-surface p-2">
              <span className={label}>{tx("ui.trayChange")}</span>
              <div className="flex flex-wrap justify-center gap-1">
                {q.wallet.map((n, k) => (
                  <motion.span key={k} initial={motionOK ? { x: 40, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ ...SPRING.settle, delay: motionOK ? stagger(k, 0.12) : 0 }}>
                    <NoteFace steps={n} currency={c} size="sm" />
                  </motion.span>
                ))}
              </div>
            </div>
            {choiceButtons(q.choices, 1)}
          </>
        );
      case "save":
        return (<>{renderJar()}{choiceButtons(q.choices)}</>);
      case "convert":
        return (
          <>
            <Stall motionOK={motionOK}>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-base font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{tx("ui.rate")}</span>
              <div className="flex flex-wrap justify-center gap-1.5">
                {q.paidCurrency === "USD"
                  ? Array.from({ length: q.paid! }, (_, i) => <NoteFace key={i} steps={1} currency="USD" size="lg" />)
                  : <PriceTag text={money(q.paid!, "KHR")} className="!text-2xl" />}
              </div>
            </Stall>
            {choiceButtons(q.choices)}
          </>
        );
      case "mix-total":
        return (
          <>
            {renderBasket(false)}
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-black text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{tx("ui.rate")}</span>
            {choiceButtons(q.choices)}
          </>
        );
    }
  };

  const startOver = () => setStored({ ...fresh(q.id), firstWay: board.firstWay });
  const dirty = board.tray.length > 0 || board.placed.length > 0 || board.selected.length > 0 || board.pad !== "";

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={tx("title")}
      round={round}
      totalQuestions={total}
      prompt={q.prompt}
      onExit={() => koda.ui.exit()}
      hints={hints}
      iconName="store"
      iconTone="emerald"
      onStartOver={!locked && dirty ? startOver : undefined}
      onReadAloud={practising || !speechEnabled ? undefined : () => {
        round.useSupport("audio_replay");
        void koda.speech.say(q.spoken, { rate: koda.config.get("speechRate", 1) });
      }}
    >
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3">
        {renderBody()}
        {board.note && <p role="status" className="text-center text-sm font-bold text-rose-600 dark:text-rose-300">{board.note}</p>}
      </div>
    </SkillRound>
  );
};
