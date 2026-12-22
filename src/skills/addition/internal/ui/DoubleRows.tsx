import { TogetherCue, TOGETHER_RING, TOGETHER_WAITING, type TogetherController } from "../../../kit";
import { ADDEND_A, ADDEND_B } from "../data/additionPalette";
import { ta } from "../i18n";

export function DoubleRows({ n }: { n: number }) {
  return (
    <div role="img" aria-label={ta("doubleLesson.label", { n })}
      className="mx-auto grid w-full max-w-64 justify-center gap-y-2"
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1.875rem))` }}>
      {Array.from({ length: n * 2 }, (_, i) => (
        <span key={i} className={`mx-auto aspect-square w-4/5 rounded-full ${i < n ? ADDEND_A.solid : ADDEND_B.solid}`} />
      ))}
    </div>
  );
}

export function CountDouble({ n, together }: { n: number; together: TogetherController }) {
  const second = together.counted.length >= n;
  // Keep five large targets per line and separate the two equal groups.
  return (
    <section className="space-y-5 py-3 text-center text-ink">
      <p className="text-3xl font-black">{n} + {n} = ?</p>
      <TogetherCue text={ta(second ? "doubleLesson.next" : "doubleLesson.first")} />
      {[0, 1].map(row => (
        <div key={row} className="mx-auto flex max-w-[17rem] flex-wrap justify-center gap-2">
          {Array.from({ length: n }, (_, i) => {
            const index = i + row * n;
            const glowing = together.glowing === index;
            const counted = together.counted.includes(index);
            return (
              <button type="button" key={index} disabled={!glowing}
                aria-label={glowing ? ta("doubleLesson.dot") : undefined}
                className={`size-12 rounded-full text-xl font-black text-white ${row ? "bg-sky-700" : "bg-violet-700"} ${glowing ? TOGETHER_RING : counted ? "" : TOGETHER_WAITING}`}
                onClick={() => together.tap(index)}>
                {counted ? index + 1 : "●"}
              </button>
            );
          })}
        </div>
      ))}
    </section>
  );
}
