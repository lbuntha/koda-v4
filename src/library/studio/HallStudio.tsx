import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Library } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { LIBRARY_FLOORS, MAX_READERS, NO_CATEGORY, saveLibraryDesign, shelvesFor, standShelves, useLibraryDesign, type LibraryDesign, type LibraryFloor, type LibraryPlace, type LibraryShelf, type ReadingPlace } from "../../lib/libraryDesign";
import { STAND_COLOURS, STORE_LOOKS } from "../../lib/storeDesign";
import { UIButton, UIToggle } from "../../components/ui";
import { World3D } from "../../skills/kit/world3d/World3D";
import { buildLibraryHall, type HallShelf, type LibraryHallHandle } from "../../world/reading/libraryHall";
import { LOOKS } from "../../world/shop/departments";
import { useShelf } from "../bookStore";

const card = "space-y-3 rounded-2xl border border-line bg-surface p-4";
const choice = "flex min-h-11 items-center gap-2 rounded-xl border-2 border-line px-3 text-sm font-bold text-ink hover:bg-surface-muted aria-pressed:border-violet-500 aria-pressed:bg-violet-50 dark:aria-pressed:bg-violet-950";

/**
 * Library Studio → 3D library: the owner sets out the hall children walk around
 * in and sees it in 3D before publishing. Which books stand there comes from
 * the published books and their categories.
 */
export function HallStudio() {
  const { t } = useT();
  const w = (key: string, vars?: Record<string, string>) => t(`studio.hall.${key}`, vars);
  const saved = useLibraryDesign();
  const books = useShelf();
  const [draft, setDraft] = useState<LibraryDesign>();
  const design = draft ?? saved;
  const [state, setState] = useState<"" | "saving" | "published" | "error">("");
  const change = (next: Partial<LibraryDesign>) => {
    setDraft({ ...design, ...next });
    setState("");
  };
  const shelves = useMemo(() => shelvesFor(design, books.map((b) => b.category ?? NO_CATEGORY)), [design, books]);
  /* A category with no book now keeps its place for when it has one again. */
  const setShelves = (next: LibraryShelf[]) => change({ shelves: [...next, ...design.shelves.filter((s) => !next.some((x) => x.category === s.category))] });
  const edit = (category: string, next: Partial<LibraryShelf>) => setShelves(shelves.map((s) => (s.category === category ? { ...s, ...next } : s)));
  const move = (from: number, to: number) => {
    const next = [...shelves];
    next.splice(to, 0, ...next.splice(from, 1));
    setShelves(next);
  };
  const editPlace = (id: ReadingPlace, next: Partial<LibraryPlace>) => change({ places: design.places.map((p) => (p.id === id ? { ...p, ...next } : p)) });
  const floorPicker = (name: string, floor: LibraryFloor, pick: (f: LibraryFloor) => void) => (
    <div role="group" aria-label={w("floorOf", { name })} className="flex rounded-xl border border-line p-0.5">
      {LIBRARY_FLOORS.map((f) => (
        <button key={f} type="button" aria-pressed={floor === f} title={t(`world.reading.floors.${f}`)} aria-label={t(`world.reading.floors.${f}`)} onClick={() => pick(f)}
          className="min-h-9 min-w-9 rounded-lg px-2 text-sm font-bold text-muted hover:bg-surface-muted aria-pressed:bg-violet-600 aria-pressed:text-white">{w(`floorShort.${f}`)}</button>
      ))}
    </div>
  );

  async function publish() {
    setState("saving");
    try {
      await saveLibraryDesign(design);
      setDraft(undefined);
      setState("published");
    } catch {
      setState("error");
    }
  }

  const room = useRef<LibraryHallHandle | null>(null);
  const ready = design.places.some((p) => !p.hidden);
  const key = JSON.stringify([design.look, design.readers, design.places]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const build = useMemo(() => buildLibraryHall(design), [key]);
  const cases = useMemo<HallShelf[]>(
    () => standShelves({ shelves }, shelves.map((s) => s.category)).map(({ category, holds, ...stand }) => ({
      ...stand, id: category ?? "…", name: category ?? t("world.reading.moreShelves"),
      books: books.filter((b) => holds.includes(b.category ?? NO_CATEGORY)).map((b) => ({ id: b.id, title: b.title, picture: b.picture })),
    })),
    [shelves, books, t],
  );
  useEffect(() => room.current?.setShelves(cases), [cases]);

  return (
    <div className="mx-auto max-w-[100rem] space-y-4 p-4 sm:px-6" data-testid="hall-studio">
      <div>
        <h2 className="koda-admin-section-title">{w("title")}</h2>
        <p className="text-sm text-muted">{w("help")}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <fieldset disabled={state === "saving"} className="min-w-0 space-y-4">
          <section className={card}>
            <h3 className="koda-admin-section-title">{w("look")}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STORE_LOOKS.map((id) => (
                <button key={id} type="button" aria-pressed={design.look === id} className={choice} onClick={() => change({ look: id })}>
                  <span aria-hidden className="size-6 shrink-0 rounded-full border border-line" style={{ background: `linear-gradient(135deg, ${LOOKS[id].floor[1]} 50%, ${LOOKS[id].trim} 50%)` }} />
                  {t(`admin.shop.store.looks.${id}`)}
                </button>
              ))}
            </div>
          </section>
          <section className={card}>
            <h3 className="koda-admin-section-title">{w("places")}</h3>
            <p className="text-xs text-muted">{w("placesHelp")}</p>
            <ul className="space-y-2">
              {design.places.map((p) => {
                const name = t(`world.reading.places.${p.id}`);
                return (
                  <li key={p.id} data-testid={`hall-place-${p.id}`} className={`flex flex-wrap items-center gap-2 rounded-2xl border border-line p-2 pl-3 ${p.hidden ? "opacity-60" : ""}`}>
                    <span className="min-w-0 flex-1 truncate font-bold text-ink">{name}</span>
                    {floorPicker(name, p.floor, (floor) => editPlace(p.id, { floor }))}
                    <UIToggle checked={!p.hidden} onChange={() => editPlace(p.id, { hidden: p.hidden ? undefined : true })} label={w("show", { name })} tone="emerald" />
                  </li>
                );
              })}
            </ul>
            {!ready && <p role="alert" className="text-sm font-bold text-rose-700">{w("onePlace")}</p>}
            <label className="block space-y-1 text-sm font-bold text-ink">
              {w("readers")}: {formatNumber(design.readers)}
              <input type="range" min={0} max={MAX_READERS} value={design.readers} onChange={(e) => change({ readers: Number(e.target.value) })} className="block h-11 w-full accent-violet-600" />
            </label>
            <p className="text-xs text-muted">{w("readersHelp")}</p>
          </section>
          <section className={card}>
            <h3 className="koda-admin-section-title">{w("shelves")}</h3>
            <p className="text-xs text-muted">{w("shelvesHelp")}</p>
            {shelves.length === 0 && <p className="text-sm text-muted">{w("noShelves")}</p>}
            <ul className="space-y-2">
              {shelves.map((s, i) => (
                <li key={s.category} data-testid={`hall-shelf-${s.category}`} className={`space-y-2 rounded-2xl border border-line p-3 ${s.hidden ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-2">
                    <Library aria-hidden className="size-6 shrink-0" style={{ color: s.colour }} />
                    <span className="min-w-0 flex-1 truncate font-bold text-ink">{s.category}</span>
                    <UIButton size="icon" variant="ghost" icon={<ArrowUp aria-hidden />} aria-label={w("up", { name: s.category })} disabled={i === 0} onClick={() => move(i, i - 1)} />
                    <UIButton size="icon" variant="ghost" icon={<ArrowDown aria-hidden />} aria-label={w("down", { name: s.category })} disabled={i === shelves.length - 1} onClick={() => move(i, i + 1)} />
                    <UIToggle checked={!s.hidden} onChange={() => edit(s.category, { hidden: s.hidden ? undefined : true })} label={w("show", { name: s.category })} tone="emerald" />
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {floorPicker(s.category, s.floor, (floor) => edit(s.category, { floor }))}
                    {STAND_COLOURS.map((c, n) => (
                      <button key={c} type="button" aria-pressed={s.colour === c} aria-label={w("colour", { n: formatNumber(n + 1) })} onClick={() => edit(s.category, { colour: c })}
                        className="grid size-9 place-items-center rounded-full border-2 border-transparent aria-pressed:border-violet-500"><span className="size-6 rounded-full" style={{ background: c }} /></button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </fieldset>
        <section className={`${card} self-start lg:sticky lg:top-4`}>
          <h3 className="koda-admin-section-title">{w("preview")}</h3>
          <div className="h-[32rem] overflow-hidden rounded-2xl bg-violet-50">
            {ready && <World3D key={key} build={build} label={w("preview")} fallback={<div className="h-full" />}
              onPick={(id) => {
                if (id.startsWith("shelf:")) room.current?.visit(id.slice(6));
                else if (id === "stairs" || id === "lift") room.current?.goFloor(id);
              }}
              onReady={(handle) => {
                room.current = handle;
                handle.setShelves(cases);
              }} />}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {LIBRARY_FLOORS.map((f) => <UIButton key={f} size="sm" variant="secondary" onClick={() => room.current?.goFloor(f)}>{t(`world.reading.floors.${f}`)}</UIButton>)}
          </div>
          <p className="text-xs text-muted">{w("previewHelp")}</p>
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <UIButton isLoading={state === "saving"} disabled={!draft || !ready} onClick={() => void publish()}>{w("publish")}</UIButton>
        {draft && <UIButton variant="ghost" disabled={state === "saving"} onClick={() => { setDraft(undefined); setState(""); }}>{w("undo")}</UIButton>}
        {(state === "published" || state === "error") && <p role={state === "error" ? "alert" : "status"} className="text-sm font-bold text-ink">{w(state)}</p>}
      </div>
    </div>
  );
}
