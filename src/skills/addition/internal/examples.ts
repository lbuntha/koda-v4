import { translate } from "../../../lib/i18n";
import type { WorkedExample } from "../../kit";
import { lessons } from "../lessons.json";

export const teachingLessons = lessons.filter(l => l.params.question.mode);

export function doublesExample(n: 3 | 4, lang?: string): WorkedExample {
  const line = (key: string) => translate(`skills.addition.doubleLesson.${key}`, { n, total: n * 2 }, lang);
  const row = Array(n).fill("●").join("  ");
  const numbers = Array.from({ length: n }, (_, i) => n + i + 1).join("  ");
  return {
    question: line("question"),
    questionVisual: `${n} + ${n} = ?`,
    steps: [
      { text: line("top"), visual: row },
      { text: line("bottom"), visual: `${row}\n${row}` },
      { text: line(`count${n}`), visual: `${row}\n${numbers}` },
    ],
    solution: line("solution"),
    solutionVisual: `${n} + ${n} = ${2 * n}`,
    returnLabel: line("back"),
    readSteps: true,
  };
}

// Two fixed, recordable problems for each method. Never demonstrate the live pair.
type ExampleSpec = [string, number[], number[]];
const examples: Record<string, ExampleSpec> = {
  count_all: ["count", [2,3], [1,3]],
  combine: ["combine", [3,2], [2,4]],
  count_on: ["on", [5,3], [6,2]],
  count_on_larger: ["larger", [2,7], [3,5]],
  add_zero: ["zero", [4,0], [6,0]],
  add_one: ["one", [6,1], [4,1]],
  fingers: ["fingers", [3,2], [4,3]],
  five: ["frame", [2,2], [1,2]],
  ten: ["frame", [5,3], [4,2]],
  whole_unknown: ["whole", [4,3], [3,2]],
  path: ["hop", [3,4], [6,2]],
  open: ["hop", [26,4], [31,6]],
  build_add: ["blocks", [13,12], [22,14]],
  chart_add: ["columns", [24,13], [35,22]],
  near_up: ["up", [4,5], [6,7]],
  near_down: ["down", [6,5], [4,3]],
  make_five: ["fill", [3,2], [1,4]],
  make_ten: ["fill", [7,3], [6,4]],
  bridge_ten: ["bridge", [36,4], [42,8]],
  bridge_hundred: ["bridge", [260,40], [370,30]],
  split_one: ["split", [8,5], [7,7]],
  split_both: ["parts", [23,14], [32,25]],
  known_fact: ["known", [6,7], [4,5]],
  family: ["family", [3,5], [2,4]],
  commute: ["swap", [2,6], [3,7]],
  pairs: ["pair", [4,3,6,2], [7,4,3,5]],
  compensate: ["adjust", [25,19], [32,28]],
  multiples_ten: ["tens", [30,40], [20,30]],
  multiples_hundred: ["hundreds", [300,400], [200,300]],
  jump_tens_ones: ["jump", [34,23], [42,15]],
  chart_three: ["three", [123,214], [342,125]],
  expanded: ["parts", [132,215], [241,316]],
  partial_sums: ["partial", [46,37], [35,28]],
  left_right: ["jump", [47,35], [26,17]],
  trade_ones: ["trade", [17,15], [26,18]],
  trade_tens: ["tradeTen", [170,150], [260,180]],
  cascade: ["cascade", [186,127], [275,148]],
  standard: ["carry", [46,35], [28,17]],
  chain: ["chain", [3,4,5], [6,2,7]],
  compatible: ["pair", [3,6,7,4,2], [2,5,8,5,4]],
  running: ["chain", [6,5,4], [3,7,2]],
  round_estimate: ["estimate", [38,21], [53,29]],
  reasonable: ["reasonable", [382,213], [531,281]],
  part_unknown: ["missingPart", [4,5], [6,2]],
  join: ["join", [3,2], [4,3]],
  ppw: ["whole", [4,2], [3,5]],
  change_unknown: ["missingPart", [5,3], [3,4]],
  start_unknown: ["start", [6,3], [4,2]],
  compare: ["compare", [4,2], [5,3]],
  multi_step: ["multi", [3,5,4], [5,2,3]],
  compare_paths: ["routes", [9,6], [8,7]],
};

export function methodSteps(mode: string, lang?: string) {
  const [kind] = examples[mode];
  return ["first", "next", "finish"].map(key =>
    translate(`skills.addition.worked.${kind}.${key}`, undefined, lang));
}

export function liveExpression(mode: string, values: number[]) {
  const [a,b] = values;
  switch (mode) {
    case "start_unknown": return `? + ${a} = ${b}`;
    case "change_unknown": case "part_unknown": case "make_five": case "make_ten":
    case "bridge_ten": case "bridge_hundred": return `${a} + ? = ${b}`;
    case "round_estimate": case "reasonable": return `${a} + ${b} ≈ ?`;
    case "split_one": return `${a} + ${b} → 10 + ?`;
    case "split_both": return `${a} = ? + ? · ${b} = ? + ?`;
    case "commute": return `${a} + ${b} = ? + ?`;
    case "family": return `${a}    ${b}    ${a+b}`;
    default: return `${values.join(" + ")} = ?`;
  }
}

const dots = (n: number, symbol = "●") => Array(n).fill(symbol).join(" ") || "0";
const hops = (a: number, b: number) => Array.from({length:b+1}, (_,i)=>a+i).join(" → ");
const add = (a: number, b: number) => `${a} + ${b} = ${a+b}`;
const split = (n: number) => [n-n%100, n%100-n%10, n%10].filter(Boolean).join(" + ");
const blocks = (n: number) => `${"▰ ".repeat(Math.floor(n/10))}${dots(n%10)}`;
const bar = (a: number, b: number) => `[ ${a} ] [ ${b} ]`;
function frame(a: number, b: number, size: number) {
  const cells = Array.from({length:size}, (_,i)=> i<a ? "●" : i<a+b ? "○" : "□");
  return [cells.slice(0,5),cells.slice(5)].filter(row=>row.length).map(row=>row.join(" ")).join("\n");
}

export function additionExample(mode: string, lang?: string, live?: number | number[] | "alternate"): WorkedExample {
  const inputs = live === "alternate" ? [] : typeof live === "number" ? [live] : live ?? [];
  if (mode === "doubles") return doublesExample(inputs[0] === 3 ? 4 : 3, lang);
  const [kind, original, alternate] = examples[mode];
  const values = live === "alternate" || (mode === "start_unknown" ? inputs[0] === original[1]
    : original.every(n => inputs.includes(n)) || inputs[0] === original[0] ||
      (mode === "count_on_larger" && inputs[0] === original[1]))
    ? alternate : original;
  const [a,b,c,d,e] = values;
  const sum = values.reduce((x,y)=>x+y,0);
  const x = a%10, y = b%10;
  const tens = a-x+b-y;
  const unit = mode === "reasonable" ? 100 : 10;
  const ra = Math.round(a/unit)*unit, rb = Math.round(b/unit)*unit;
  const total = kind === "estimate" || kind === "reasonable" ? ra+rb : sum;
  const claim = sum * 10;
  const line = (key: string) => translate(`skills.addition.worked.${key}`,
    {a,b,c:c ?? 0,total,claim,list:values.join(" + ")},lang);
  const row = () => `${dots(a)}  |  ${dots(b,"○")}`;
  let question = line("sum"), solution = line("total");
  let questionVisual = liveExpression(mode, values);
  let solutionVisual = `${values.join(" + ")} = ${sum}`;
  let visuals: [string,string,string];
  switch (kind) {
    case "count": case "combine": case "fingers":
      visuals = [dots(a), row(), Array.from({length:sum},(_,i)=>i+1).join("  ")]; break;
    case "on": visuals = [String(a), dots(b), hops(a,b)]; break;
    case "larger": visuals = [`${a} < ${b}`, `${b} + ${a}`, hops(b,a)]; break;
    case "zero": visuals = [dots(a), "+ 0", dots(a)]; break;
    case "one": visuals = [dots(a), "+ ●", hops(a,1)]; break;
    case "frame": case "fill": {
      const size = mode.endsWith("five") ? 5 : 10;
      const fill = kind === "fill";
      if (fill) {
        question = line("more"); questionVisual = `${a} + ? = ${size}`; solution = line("missing");
      }
      visuals = [frame(a,0,size), frame(a,b,size), fill ? dots(b,"○") : hops(a,b)];
      break;
    }
    case "whole": visuals = [bar(a,b),row(),add(a,b)]; break;
    case "hop": visuals = [String(a), mode === "path" ? hops(a,b) : `${a}  ⟶  +${b}`,String(sum)]; break;
    case "blocks": visuals = [blocks(a),blocks(b),blocks(sum)]; break;
    case "columns": visuals = [add(x,y),add(a-x,b-y),add(tens,x+y)]; break;
    case "up": case "down": case "known":
      visuals = kind === "known" ? [add(a,a),`${b} = ${a} + 1`,add(2*a,1)] :
        [`${b} = ${a} ${b>a ? "+" : "−"} 1`,add(a,a),`${2*a} ${b>a ? "+" : "−"} 1 = ${sum}`]; break;
    case "bridge":
      question = line("more"); solution = line("missing"); questionVisual = `${a} + ? = ${sum}`;
      visuals = [`${a} → ${sum}`, `${sum} − ${a} = ${b}`,add(a,b)]; break;
    case "split": {
      questionVisual = `${a} + ${b} = ?`;
      const gap = 10-a;
      visuals = [frame(a,0,10), `${frame(a,gap,10)}\n${b} = ${gap} + ${sum-10}`,add(10,sum-10)]; break;
    }
    case "parts": questionVisual = `${a} + ${b} = ?`; visuals = [`${a} = ${split(a)}`,`${b} = ${split(b)}`,split(sum)]; break;
    case "family":
      question = line("familyQ"); solution = line("familyA"); solutionVisual = "";
      visuals = [add(a,b),add(b,a),`${sum} − ${a} = ${b}\n${sum} − ${b} = ${a}`]; break;
    case "swap":
      question = line("switch"); solutionVisual = add(b,a);
      visuals = [`${a} + ${b}`,`${b} + ${a}`,`${a} + ${b} = ${b} + ${a}`]; break;
    case "pair":
      question = line("chainQ");
      visuals = [`${a} + ${c}`,e ? `${add(a,c)}\n${add(b,d)}` : add(a,c),e ? `10 + 10 + ${e}` : `10 + ${b} + ${d}`]; break;
    case "adjust": visuals = [add(b,rb-b),add(a,rb),`${a+rb} − ${rb-b} = ${sum}`]; break;
    case "tens": case "hundreds": {
      const scale = kind === "tens" ? 10 : 100;
      const symbol = scale === 10 ? "▰" : "▦";
      visuals = [`${dots(a/scale,symbol)}  |  ${dots(b/scale,symbol)}`, add(a/scale,b/scale),`${sum/scale} × ${scale} = ${sum}`]; break;
    }
    case "jump": visuals = [`${b} = ${split(b)}`,add(a,b-y),add(a+b-y,y)]; break;
    case "three": visuals = [add(x,y),add(a%100-x,b%100-y),add(a-a%100,b-b%100)]; break;
    case "partial": visuals = [add(a-x,b-y),add(x,y),add(tens,x+y)]; break;
    case "trade": case "carry": visuals = [add(x,y),`${x+y} = 10 + ${sum%10}`,`${a-x} + ${b-y} + 10 = ${tens+10}`]; break;
    case "tradeTen": visuals = [add(a%100,b%100),`${a%100+b%100} = 100 + ${sum%100}`,split(sum)]; break;
    case "cascade": visuals = [add(x,y),`${a%100-x} + ${b%100-y} + 10 = ${100+sum%100-sum%10}`,split(sum)]; break;
    case "chain": case "multi":
      question = line("chainQ"); visuals = [String(a),add(a,b),add(a+b,c)]; break;
    case "estimate": case "reasonable":
      if (kind === "estimate") {
        question = line("estimateQ"); solution = line("estimateA");
        visuals = [`${a} → ${ra}`,`${b} → ${rb}`,add(ra,rb)];
      } else {
        question = line("claim"); questionVisual = `${a} + ${b} = ${claim} ?`; solution = line("high");
        visuals = [`${a} → ${ra}\n${b} → ${rb}`,add(ra,rb),`${claim} > ${total}`];
      }
      solutionVisual = `${a} + ${b} ≈ ${total}`; break;
    case "missingPart":
      question = line("more"); solution = line("missing"); questionVisual = `${a} + ? = ${sum}`;
      visuals = [`${a} → ${sum}`,hops(a,b),`${sum} − ${a} = ${b}`]; break;
    case "join": visuals = [dots(a),dots(b,"○"),bar(a,b)]; break;
    case "start":
      questionVisual = `? + ${b} = ${sum}`; solution = line("startA");
      visuals = [String(sum),`${sum} − ${b} = ${a}`,add(a,b)]; break;
    case "compare": visuals = [dots(a),`${dots(a)}\n${dots(a)}`,`${dots(a)}\n${dots(a)} ${dots(b,"○")}`]; break;
    case "routes":
      question = line("routesQ"); solution = line("routesA");
      visuals = [add(a,10-a),`10 + ${sum-10} = ${sum}`,hops(a,b)]; break;
    default: throw new Error(`Missing addition model for ${mode}`);
  }
  if (["join","ppw","change_unknown","start_unknown","compare","multi_step"].includes(mode)) question = line(mode+"Q");
  return {
    question, questionVisual, solution, solutionVisual,
    steps: methodSteps(mode,lang).map((text,i)=>({text,visual:visuals[i]})),
    returnLabel: translate("skills.addition.doubleLesson.back",undefined,lang), readSteps: true,
  };
}
