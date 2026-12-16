import { useMemo, useState, type ReactNode } from "react";
import { Check, Search, ToyBrick } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { GLASS_NOTE, glassChip, glassTile } from "../../skills/kit/world3d/ui/glass";

export interface Thing {
  id: string;
  label: string;
  /** What it is (a bed, a desk): a filter and a section. */
  kind: string;
  kindLabel: string;
  /** The set it came from (Starter, Khmer house…): a filter. */
  set: string;
  setLabel: string;
  /** In the room, or waiting in the toy box. */
  inRoom: boolean;
  picture(size: number): ReactNode;
}

/** Cards a section shows before "See all": two rows of three. */
const FOLD = 6;
/** Up to this many pieces in the room show as one grid; more, a section per kind. */
const SPLIT_FROM = 12;
/** Below this many things, no search box: there is nothing to find. */
const SEARCH_FROM = 9;

/**
 * My things: everything the child owns, made for a lot of it — the toy box
 * first (what can still go in the room), then a section per kind, each folded
 * to two rows with "See all", filters by kind and set, and a search once there
 * are many. Tapping a piece moves it (from the toy box: into the room). The
 * place gives the things and what a tap does, so any place can list its things.
 */
export function ThingsPanel({ things, onPick }: { things: readonly Thing[]; onPick(id: string): void }) {
  const { t, language } = useT();
  const num = (n: number) => formatNumber(n, language);
  const [kind, setKind] = useState("all");
  const [set, setSet] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const kinds = useMemo(() => countBy(things, (x) => x.kind, (x) => x.kindLabel), [things]);
  const sets = useMemo(() => countBy(things, (x) => x.set, (x) => x.setLabel), [things]);
  const needle = query.trim().toLowerCase();
  const shown = things.filter((x) =>
    (kind === "all" || x.kind === kind) && (set === "all" || x.set === set) &&
    (!needle || [x.label, x.kindLabel, x.setLabel].some((s) => s.toLowerCase().includes(needle))));
  const waiting = shown.filter((x) => !x.inRoom);
  /* A few pieces: one grid. Many: a section per kind, so the child can find their beds. */
  const placed = kinds.flatMap((k) => shown.filter((x) => x.kind === k.id && x.inRoom));
  const sections = [
    ...(waiting.length ? [{ id: "box", title: t("world.home.things.inBox"), sub: t("world.home.things.boxHint"), items: waiting }] : []),
    ...(placed.length <= SPLIT_FROM || kind !== "all"
      ? [{ id: "room", title: t("world.home.things.inRoomTitle"), sub: "", items: placed }]
      : kinds.map((k) => ({ id: k.id, title: k.label, sub: "", items: placed.filter((x) => x.kind === k.id) })))
      .filter((s) => s.items.length),
  ];
  const boxCount = things.filter((x) => !x.inRoom).length;

  return (
    <div className="flex flex-col gap-3">
      <p className="px-1 text-sm font-semibold text-slate-700">
        {t("world.home.things.count", { n: num(things.length) })}
        {boxCount ? ` · ${t("world.home.things.waiting", { n: num(boxCount) })}` : ""}
      </p>
      {things.length >= SEARCH_FROM && (
        <label className="koda-glass-chip flex min-h-11 items-center gap-2 rounded-full px-3.5">
          <Search className="size-4 shrink-0 text-slate-600" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("world.home.things.find")}
            aria-label={t("world.home.things.find")} className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-500" />
        </label>
      )}
      {kinds.length > 1 && (
        <Chips label={t("world.home.things.kinds")} value={kind} onChange={setKind}
          options={[{ id: "all", label: t("world.home.things.all"), n: things.length }, ...kinds]} num={num} />
      )}
      {sets.length > 1 && (
        <Chips label={t("world.home.things.sets")} value={set} onChange={setSet}
          options={[{ id: "all", label: t("world.home.things.allSets") }, ...sets]} num={num} />
      )}
      {!sections.length && <p className={`${GLASS_NOTE} text-center`}>{t("world.home.things.nothing")}</p>}
      {sections.map((s) => {
        const all = open[s.id] || s.items.length <= FOLD + 1;
        const items = all ? s.items : s.items.slice(0, FOLD);
        return (
          <section key={s.id} aria-label={s.title} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2 px-1">
              <h3 className="text-sm font-black text-slate-900">{s.title} <span className="font-bold text-slate-600">{num(s.items.length)}</span></h3>
              {s.sub && <span className="text-xs font-semibold text-slate-600">{s.sub}</span>}
            </div>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {items.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => onPick(x.id)}
                    aria-label={`${x.label}, ${x.inRoom ? t("world.home.things.inRoom") : t("world.home.things.inBox")}`}
                    className={`${glassTile(!x.inRoom)} relative flex w-full flex-col items-center gap-1 px-1.5 pb-2 pt-2 text-center`}>
                    <span className="grid size-14 place-items-center" aria-hidden>{x.picture(56)}</span>
                    <span className="line-clamp-2 text-xs font-bold leading-tight text-slate-900">{x.label}</span>
                    <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${x.inRoom ? "text-emerald-700" : "text-violet-800"}`}>
                      {x.inRoom ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <ToyBrick className="size-3" aria-hidden />}
                      {x.inRoom ? t("world.home.things.inRoomShort") : t("world.home.things.inBoxShort")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!all && (
              <button type="button" onClick={() => setOpen((o) => ({ ...o, [s.id]: true }))}
                className="koda-press self-center rounded-full px-3 py-1.5 text-sm font-bold text-violet-800 hover:bg-white/60">
                {t("world.home.things.seeAll", { n: num(s.items.length) })}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

function countBy(things: readonly Thing[], id: (x: Thing) => string, label: (x: Thing) => string) {
  const out = new Map<string, { id: string; label: string; n: number }>();
  for (const x of things) {
    const k = id(x);
    const e = out.get(k) ?? { id: k, label: label(x), n: 0 };
    e.n += 1;
    out.set(k, e);
  }
  return [...out.values()];
}

/** One row of filter pills that scrolls sideways, however many there are. */
function Chips({ label, value, onChange, options, num }: {
  label: string; value: string; onChange(id: string): void;
  options: readonly { id: string; label: string; n?: number }[]; num(n: number): string;
}) {
  return (
    <div role="group" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={glassChip(value === o.id)}>
          {o.label}
          {o.n !== undefined && <span className={value === o.id ? "text-white/80" : "text-slate-600"}>{num(o.n)}</span>}
        </button>
      ))}
    </div>
  );
}
