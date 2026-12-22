import { useTogether, TogetherCue, TOGETHER_RING, TOGETHER_WAITING, type UseTogetherOptions } from "../../kit";
import type { ActivityProps } from "../../types";
import { CountDouble, DoubleRows } from "./ui/DoubleRows";
import { numberWord } from "./data/additionNumbers";
import { speechRate } from "./data/additionChrome";
import { ta } from "./i18n";
import { additionExample, liveExpression } from "./examples";

export function useAdditionTeaching(
  mode: string, questionId: string, practising: boolean, koda: ActivityProps["koda"],
  useSupport: UseTogetherOptions["useSupport"], values: number[], target?: number,
  claim?: number, paths?: string[],
) {
  const [a,b] = values;
  const doubles = mode === "doubles";
  const frame = ["five","ten","make_five","make_ten"].includes(mode);
  const complement = mode === "make_five" || mode === "make_ten";
  const frameSize = mode.endsWith("five") ? 5 : 10;
  const count = doubles ? 2*a : complement ? b-a : frame ? b : mode === "fingers" ? a+b : 0;
  const tiles = paths ?? methodTiles(mode, values, target);
  const example = practising ? undefined : additionExample(mode, undefined, values);
  const steps = example?.steps ?? [];
  const read = (text?: string) => {
    if (text && koda.config.isEnabled("guide_voice", true) && koda.config.isEnabled("audio_speech", true)) {
      return koda.speech.say(text, speechRate(koda));
    }
  };
  const together = useTogether({
    questionId, useSupport,
    order: Array.from({length: count || tiles.length}, (_,i) => i),
    sayStart: () => read(doubles ? ta("doubleLesson.first") : steps[0]?.text),
    sayStep: n => {
      if (count) {
        if (n < count) return read(numberWord(frame && !complement ? n+a : n));
        return;
      }
      if (n === 1 && n < tiles.length) return read(steps[1]?.text);
    },
    sayDone: () => read(doubles ? ta("doubleLesson.finish") : steps[2]?.text),
  });
  const walking = together.active && !together.done;
  const expression = liveExpression(mode,values);
  const picture = (
    <div className="mt-3 space-y-2 text-center text-ink">
      <p className="text-2xl font-black tabular-nums" dir="ltr">{expression}</p>
      {claim !== undefined && <p className="text-lg font-bold">{ta("estimate.promptClaim",{a,b,claim})}</p>}
      {["compare","join","ppw","multi_step","change_unknown","start_unknown"].includes(mode) && (
        <div className="mx-auto max-w-56 text-base font-bold" dir="ltr">
          {mode === "compare" && <div className="mb-1 w-1/2 rounded-lg bg-violet-100 p-2 text-violet-900">{a}</div>}
          <div className="grid grid-cols-2 gap-1">
            <span className="rounded-lg bg-violet-100 p-2 text-violet-900">{mode === "start_unknown" ? "?" : a}</span>
            <span className="rounded-lg bg-sky-100 p-2 text-sky-900">{mode === "change_unknown" ? "?" : mode === "start_unknown" ? a : b}</span>
          </div>
        </div>
      )}
      {doubles && <DoubleRows n={a} />}
      {frame && (
        <div className="mx-auto grid max-w-[17rem] grid-cols-5 gap-1" dir="ltr">
          {Array.from({length:frameSize},(_,i)=>{
            const index = i-a;
            const active = walking && index === together.glowing;
            const filled = walking && together.counted.includes(index);
            const style = "grid aspect-square place-items-center rounded-lg border-2 border-line bg-surface font-black";
            if (!walking || index < 0 || index >= count) return (
              <span key={i} className={style}>
                {index < 0 && <span className="size-2/3 rounded-full bg-violet-600" />}
              </span>
            );
            return (
              <button type="button" key={i} disabled={!active} onClick={()=>together.tap(index)}
                className={`${style} ${active ? TOGETHER_RING : filled ? "" : TOGETHER_WAITING}`}>
                {filled ? <span className="grid size-4/5 place-items-center rounded-full bg-sky-700 text-white">{complement ? index+1 : i+1}</span> : "+"}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
  return {
    example,
    retry: doubles ? ta("doubleLesson.retry") : paths ? steps[2]?.text : steps[0]?.text,
    safeHints: doubles ? undefined : steps.map(step=>step.text),
    retryVisual: example && picture,
    together: example && (count || tiles.length) ? { start: together.start } : undefined,
    walkthrough: walking && (doubles ? <CountDouble n={a} together={together} /> :
      <section className="space-y-5 py-5 text-center text-ink">
        <TogetherCue />
        <p className="text-lg font-bold">{steps[Math.min(together.counted.length, 1)]?.text}</p>
        {picture}
        {!frame && <div className="flex flex-wrap justify-center gap-4">
          {(count ? Array.from({length:count},(_,i)=>i<a ? "●" : "○") : tiles).map((value, i) => (
            <button type="button" key={i} disabled={i !== together.glowing}
              className={`max-w-full break-words min-h-14 min-w-14 rounded-2xl bg-violet-100 px-3 text-2xl font-black text-violet-900 ${i === together.glowing ? TOGETHER_RING : together.counted.includes(i) ? "" : TOGETHER_WAITING}`}
              onClick={() => together.tap(i)}>
              {count && together.counted.includes(i) ? i+1 : value}
            </button>
          ))}
        </div>}
      </section>
    ),
  };
}

// Show the intermediate operation on the child's numbers. The final
// calculation and any missing part stay blank for the child to complete.
export function methodTiles(mode: string, values: number[], target = 10): (number | string)[] {
  const [a, b] = values;
  const tens = (n: number) => n - n % 10;
  const dots = (n: number) => "● ".repeat(n).trim() || "0";
  switch (mode) {
    case "count_all":
    case "combine":
    case "fingers":
    case "five":
    case "ten":
      return [dots(a), dots(b)];
    case "make_five":
    case "make_ten":
      return [dots(a), "□ ".repeat(b - a).trim()];
    case "count_on":
    case "count_on_larger":
    case "path":
      return [a, ...Array.from({ length: b }, (_,i) => i === b-1 ? "+ 1" : `→ ${a+i+1}`)];
    case "add_zero":
    case "add_one":
      return [Math.max(a,b), `+ ${Math.min(a,b)}`];
    case "start_unknown":
      return [b, `− ${a}`];
    case "join":
    case "ppw":
    case "compare":
    case "multi_step":
      return [`[ ${a} ]`, `[ ${a} ] [ ${b} ]`];
    case "whole_unknown":
    case "build_add":
    case "open":
      return [a, `+ ${b}`];
    case "multiples_ten":
    case "multiples_hundred": {
      const unit = mode === "multiples_ten" ? 10 : 100;
      return [a,b].map(n => `${n/unit} × ${unit}`);
    }
    case "family":
      return [`${a} + ${b}`, `${b} + ${a}`, `${a+b} − ?`];
    case "commute":
      return [b, a];
    case "known_fact":
      return [`${a} + ${a}`, `${b >= a ? "+" : "−"} ${Math.abs(b-a)}`];
    case "near_up":
    case "near_down":
      return [`${a} + ${a}`, b > a ? "+ 1" : "− 1"];
    case "split_one":
      return [`${a} + ? = 10`, `${b} = ? + ?`];
    case "split_both":
    case "expanded":
      return values.map(n => `${n} = ${n >= 100 ? "? + " : ""}? + ?`);
    case "compensate": {
      const rounded = Math.ceil(b / 10) * 10;
      return [`${a} + ${rounded}`, `− ${rounded - b}`];
    }
    case "left_right":
    case "jump_tens_ones":
      return [`${a} + ${tens(b)}`, `+ ${b % 10}`];
    case "partial_sums":
      return [`${tens(a)} + ${tens(b)}`, `${a % 10} + ${b % 10}`];
    case "standard":
    case "cascade":
    case "chart_add":
    case "chart_three":
    case "trade_ones":
    case "trade_tens":
      return [1, 10, 100].filter(place => place <= Math.max(a, b)).map(place => {
        const digit = (n: number) => Math.floor(n / place) % 10;
        const carry = a % place + b % place >= place;
        return `${digit(a)} + ${digit(b)}${carry ? " + 1" : ""}`;
      });
    case "round_estimate":
    case "reasonable":
      return [a,b].map(n => {
        const low = Math.floor(n/target)*target;
        return `${low}  ←  ${n}  →  ${low+target}`;
      });
    case "change_unknown":
    case "part_unknown":
    case "bridge_ten":
    case "bridge_hundred":
      return [a, `+ ? = ${b}`];
    case "pairs":
    case "compatible": {
      const remaining = [...values];
      const ordered: number[] = [];
      const leftover: number[] = [];
      while (remaining.length) {
        const first = remaining.shift()!;
        const match = remaining.indexOf(target - first);
        if (match < 0) leftover.push(first);
        else ordered.push(first, ...remaining.splice(match, 1));
      }
      return [...ordered, ...leftover];
    }
    default:
      return values;
  }
}
