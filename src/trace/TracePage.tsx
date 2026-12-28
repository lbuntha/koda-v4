import { loadSkillVoice } from "../lib/skillVoice";
import { COMMON_VOICE } from "../lib/voiceClips";
/**
 * Koda Trace — the learner's page, laid out like a streaming home: one banner
 * for the collection to carry on with, then rows that scroll sideways —
 * check-ups due, items in progress, and the collections by where the child is
 * with them (under way, not tried, finished). A row with many in it can be
 * opened out into a grid, so a long shelf never becomes one endless scroll. Collections are kept on the device (see
 * data/shelf.ts), so the page opens and plays offline.
 *
 * People with the Trace Studio permission also see their drafts, to try them
 * as a child would before publishing.
 */

import { ArtShelf, ArtWorkshop } from "./art/ArtWorkshop";
import { artBand, type Activity } from "./art/projects";
import { isGuided, paintId, readyToPaint, shippedItems, wordIn } from "./art/pictures";
import { fitsAge, type AgeRange } from "../lib/ages";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AlarmClock, ArrowLeft, ArrowRight, Check, Images, LayoutGrid, PenLine, Play, RotateCcw } from "lucide-react";
import { UIButton, UICarousel, UIProgressBar } from "../components/ui";
import { useSession } from "../lib/sync";
import { useT } from "../lib/i18n";
import { themeSystem } from "../lib/themeSystem";
import { useTraceShelf } from "./data/shelf";
import type { TraceItem } from "./geometry/types";
import { activityOf, hasArt, modeOf } from "./geometry/types";
import { ColorPlayer } from "./paint/ColorPlayer";
import { crayonHex } from "./paint/palette";
import { PaintingTile, PaintingViewer, usePaintings } from "./paint/MyPictures";
import { OwnPageMaker } from "./paint/OwnPageMaker";
import { PhotoPages, isPhotoPage } from "./paint/photoPages";
import type { StepPlan } from "./progress/ladder";
import { defaultPlan, isRecheckDue } from "./progress/ladder";
import { homeRows, isFinished, needsColoring, uniqueById, type RowId } from "./home";
import { TraceProgress } from "./progress/store";
import { TracePlayer } from "./player/TracePlayer";
import { ItemThumb } from "./player/Thumb";
import { Picture } from "../library/Picture";
import { isPhoto } from "../library/photos";
import { TraceDrafts } from "./studio/drafts";
import { useTodayContext, writePickFrom } from "../components/learn/useToday";

interface Props {
  /** Has the Trace Studio permission: also show drafts and test items. */
  canCreate?: boolean;
  /** Leave Trace for the home screen, offered when an item is finished. */
  onGoHome?(): void;
  /** An item or a collection is open — the host hides what is around the page. */
  onDeepChange?(deep: boolean): void;
  /** An item itself is open (being written or coloured) — the host can give it the phone's whole screen. */
  onPlayingChange?(playing: boolean): void;
  /** Shown inside Learn, which carries the page's title. */
  embedded?: boolean;
  /** Open this collection's page straight away — a Today pick on Home. */
  openCollectionId?: string | null;
  /** The collection above was opened (or is not on the shelf), so the host can forget it. */
  onOpened?(): void;
}

interface Entry {
  item: TraceItem;
  plan?: StepPlan;
  source?: { collectionId: string; rev: number };
}

/** What a step of this entry pays at three stars: its collection's setting, if it has one. */

export function TracePage({ canCreate = false, onGoHome, onDeepChange, onPlayingChange, embedded = false, openCollectionId, onOpened }: Props) {
  const { t, language } = useT();
  useEffect(() => { void loadSkillVoice(COMMON_VOICE, language); }, [language]);
  const [open, setOpen] = useState<Entry | null>(null);
  const learnerKey = useSession()?.learnerId ?? "me";
  /** The collection whose cover was tapped: its page, until the child goes back. */
  const [shelfId, setShelfId] = useState<string | null>(null);
  /** A page made from the child's own photo, open to paint. */
  const [photoItem, setPhotoItem] = useState<TraceItem | null>(null);
  const [art,setArt] = useState<{ play: Activity; source?: { collectionId: string; rev: number; ages?: AgeRange | null } } | { paint: TraceItem; source?: { collectionId: string; rev: number; ages?: AgeRange | null } } | null>(null);
  const deep = Boolean(open || shelfId || photoItem || art);
  useEffect(() => {
    onDeepChange?.(deep);
  }, [onDeepChange, deep]);
  useEffect(() => {
    onPlayingChange?.(Boolean(open || photoItem || art));
    return () => onPlayingChange?.(false);
  }, [onPlayingChange, open, photoItem, art]);
  const shelf = useTraceShelf();
  const todayContext = useTodayContext();
  // A Today pick from Home: open its collection once, then let the host forget it.
  useEffect(() => {
    if (!openCollectionId) return;
    setOpen(null);
    setArt(null);
    setShelfId(openCollectionId);
    onOpened?.();
  }, [openCollectionId]); // eslint-disable-line react-hooks/exhaustive-deps -- once per target
  useSyncExternalStore(TraceProgress.subscribe, TraceProgress.version);
  // Read once per opening (not on every progress change), so the player that earns "can draw" keeps the screen.
  const colorOnOpen = useMemo(() => (open ? needsColoring(open.item, TraceProgress.get(open.item.id)) : false), [open]);
  useSyncExternalStore(TraceDrafts.subscribe, TraceDrafts.version);
  /* The child's finished paintings: My pictures, and each coloured picture's tile. */
  const paintings = usePaintings();
  const paintingOf = useMemo(() => new Map(paintings.map((p) => [p.itemId, p.url])), [paintings]);
  const [viewing, setViewing] = useState<string | null>(null);

  // Collections for this child's age come first; a guided picture is named in the child's language.
  const collections = shelf.collections
    .flatMap((c) => (shelf.bundles[c.id] ? [shelf.bundles[c.id]] : []))
    .sort((a, b) => Number(fitsAge(b.ages, todayContext.age)) - Number(fitsAge(a.ages, todayContext.age)))
    .map((c) => (c.items.some((e) => e.item.guided) ? { ...c, items: c.items.map((e) => (e.item.guided ? { ...e, item: { ...e.item, title: wordIn(e.item.guided.title, language) } } : e)) } : c));

  const band = artBand(todayContext.age);
  const guidedPainting = useMemo(() => (art && "paint" in art ? readyToPaint({ ...art.paint, title: wordIn(art.paint.guided?.title, language) || art.paint.title }) : null), [art, language]);
  if (art && guidedPainting)
    return (
      <ColorPlayer
        key={learnerKey + guidedPainting.id}
        item={guidedPainting}
        ageBand={band}
        ages={art.source?.ages ?? guidedPainting.guided?.ages}
        source={art.source ?? { collectionId: "art-basics", rev: 1 }}
        onExit={() => setArt(null)}
        onGoHome={onGoHome}
      />
    );
  if (art && "play" in art)
    return (
      <ArtWorkshop
        key={learnerKey + (typeof art.play === "string" ? art.play : art.play.id)}
        activity={art.play}
        band={band}
        source={art.source}
        onPaint={(paint) => setArt({ paint, source: art.source })}
        onBack={() => setArt(null)}
      />
    );
  if (photoItem) return <ColorPlayer ageBand={band} key={photoItem.id} item={photoItem} freePaint onExit={() => setPhotoItem(null)} onGoHome={onGoHome} />;

  if (open && isGuided(open.item)) {
    const source = open.source && { ...open.source, ages: collections.find((c) => c.id === open.source?.collectionId)?.ages };
    return (
      <ArtWorkshop
        key={learnerKey + open.item.id}
        activity={open.item}
        band={band}
        source={source}
        onPaint={(paint) => {
          setOpen(null);
          setArt({ paint, source });
        }}
        onBack={() => setOpen(null)}
      />
    );
  }
  if (open) {
    const place = placeOf(open, collections, setOpen);
    const ages = collections.find((c) => c.id === open.source?.collectionId)?.ages;
    // Drawn already, colour step still to do: open straight on colouring. Decided once, as it opens —
    // earning "can draw" inside the player hands over to colouring there, with its own card.
    if (colorOnOpen)
      return <ColorPlayer ageBand={band} key={`${open.item.id}#color`} item={open.item} afterTrace source={open.source} place={place} ages={ages} onExit={() => setOpen(null)} onGoHome={onGoHome} />;
    if (activityOf(open.item) === "color")
      return <ColorPlayer ageBand={band} key={open.item.id} item={open.item} source={open.source} place={place} ages={ages} onExit={() => setOpen(null)} onGoHome={onGoHome} />;
    return <TracePlayer ageBand={band} key={open.item.id} item={open.item} plan={open.plan} source={open.source} place={place} ages={ages} onExit={() => setOpen(null)} onGoHome={onGoHome} />;
  }

  const entriesOf = (c: (typeof collections)[number]): Entry[] => c.items.map((e) => ({ ...e, source: { collectionId: c.id, rev: c.rev } }));
  const coverOf = (c: (typeof collections)[number]) => shelf.collections.find((x) => x.id === c.id)?.cover ?? c.items[0]?.item ?? null;
  /** A cover picture made in the Studio; the bundle's, since that is what the device keeps. */
  const pictureOf = (c: (typeof collections)[number]) => c.picture ?? null;

  const chosen = collections.find((c) => c.id === shelfId);
  if (chosen) {
    return (
      <PaintingsContext.Provider value={paintingOf}>
      <CollectionView
        title={chosen.title}
        description={chosen.description}
        cover={coverOf(chosen)}
        picture={pictureOf(chosen)}
        tone={toneOf(chosen.id)}
        entries={entriesOf(chosen)}
        onOpen={setOpen}
        onBack={() => setShelfId(null)}
      />
      </PaintingsContext.Provider>
    );
  }

  // Each item once: an item in two collections, or an author's draft of a
  // published item, would otherwise be listed twice.
  const published: Entry[] = uniqueById(collections.flatMap(entriesOf));
  const publishedIds = new Set(published.map((e) => e.item.id));
  const drafts = canCreate ? TraceDrafts.list().filter((d) => hasArt(d.item) && !publishedIds.has(d.item.id)) : [];
  const draftEntries: Entry[] = drafts.map((d) => ({ item: d.item, plan: d.plan }));
  const everything: Entry[] = [...published, ...draftEntries];

  const progressOf = (e: Entry) => TraceProgress.get(e.item.id);
  const due = everything.filter((e) => isRecheckDue(progressOf(e)));
  const going = everything
    .filter((e) => {
      const p = progressOf(e);
      return !isRecheckDue(p) && ((p.status === "learning" && p.step !== "watch") || p.status === "needsPractice");
    })
    .sort((a, b) => progressOf(b).updatedAt - progressOf(a).updatedAt)
    .slice(0, 12);

  const shelfOf = collections.map((c) => ({ id: c.id, itemIds: c.items.map((e) => e.item.id), c }));
  const { hero: shelfHero, rows } = homeRows(shelfOf, (id) => TraceProgress.get(id));
  /* The banner is Today's Write pick — the same one Home offers — so a child who
     tapped it there finds it here. The shelf's own choice is the fallback. */
  const todayPick = writePickFrom(collections, todayContext, "trace") ?? writePickFrom(collections, todayContext, "color");
  const hero = (todayPick && shelfOf.find((s) => s.id === todayPick.collection.id)) ?? shelfHero;

  return (
    <PaintingsContext.Provider value={paintingOf}>
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 pb-10">
      {/* As the Library does: on a phone the app bar names the page and the
          tagline is a sentence read once, so the banner leads. With no counts
          to show the header is empty there, and the column's gap is taken
          back so the banner sits at the top instead of under a blank band. */}
      {!embedded && (
        <header className="flex flex-wrap items-end justify-between gap-3 max-sm:-mb-7">
          <div className="flex min-w-0 flex-col gap-1">
            {/* Below `rail:` the app bar already names the page; the heading stays for screen readers. */}
            <h1 className="sr-only items-center gap-2 text-3xl font-bold text-ink rail:not-sr-only rail:flex">
              {t("trace.title")}
            </h1>
            <p className="hidden text-sm text-muted sm:block">{t("trace.subtitle")}</p>
          </div>
        </header>
      )}

      <ArtShelf items={shippedItems} age={todayContext.age} first={todayContext.interests?.includes("animals") ? "art-fish" : undefined} onOpen={(play) => setArt({ play })} />
      {hero && (
        <Hero
          title={hero.c.title}
          description={hero.c.description}
          cover={coverOf(hero.c)}
          picture={pictureOf(hero.c)}
          tone={themeSystem.heroGradient}
          entries={entriesOf(hero.c)}
          onPlay={setOpen}
          onBrowse={() => setShelfId(hero.c.id)}
        />
      )}

      {due.length > 0 && (
        <UICarousel title={t("trace.home.due")} icon={<AlarmClock className="h-5 w-5 text-indigo-600" />} count={due.length} {...TILES}>
          {due.map((e) => <Tile key={e.item.id} entry={e} onOpen={() => setOpen(e)} />)}
        </UICarousel>
      )}
      <OwnPageMaker onMade={setPhotoItem} />
      {paintings.length > 0 && (
        <UICarousel title={t("paint.myPictures")} subtitle={t("paint.myPicturesNote")} icon={<Images className="h-5 w-5 text-indigo-600" />} count={paintings.length} {...PICTURES}>
          {paintings.map((p) => (
            <PaintingTile key={p.key} p={p} onOpen={() => setViewing(p.key)} />
          ))}
        </UICarousel>
      )}
      <PaintingViewer
        p={paintings.find((p) => p.key === viewing) ?? null}
        onClose={() => setViewing(null)}
        onColourAgain={(itemId) => {
          setViewing(null);
          // A photo page lives on the device that made it; elsewhere there is only the painting.
          if (isPhotoPage(itemId)) return void PhotoPages.get(itemId).then((item) => item && setPhotoItem(item));
          const paint = [...shippedItems, ...everything.map((x) => x.item).filter(isGuided)].find((x) => paintId(x.id) === itemId);
          if (paint) return setArt({ paint });
          const e = everything.find((x) => x.item.id === itemId);
          if (e) setOpen(e);
        }}
      />

      {going.length > 0 && (
        <UICarousel title={t("trace.home.continue")} icon={<Play className="h-5 w-5 text-indigo-600" />} count={going.length} {...TILES}>
          {going.map((e) => <Tile key={e.item.id} entry={e} onOpen={() => setOpen(e)} />)}
        </UICarousel>
      )}

      {rows.map((row) => (
        <UICarousel key={row.id} title={t(`trace.home.row.${row.id satisfies RowId}`)} count={row.collections.length} {...POSTERS}>
          {row.collections.map(({ c }) => (
            <li key={c.id}>
              <Poster title={c.title} cover={coverOf(c)} picture={pictureOf(c)} tone={toneOf(c.id)} entries={entriesOf(c)} onOpen={() => setShelfId(c.id)} />
            </li>
          ))}
        </UICarousel>
      ))}

      {collections.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-line px-6 py-14 text-center">
          <PenLine className="h-10 w-10 text-indigo-500" />
          <p className="max-w-md text-body">{shelf.checkedAt ? t("trace.noCollections") : t("trace.loadingShelf")}</p>
        </div>
      )}

      {canCreate && draftEntries.length > 0 && (
        <UICarousel title={t("trace.draftsShelf")} subtitle={t("trace.draftsShelfNote")} count={draftEntries.length} {...TILES}>
          {draftEntries.map((e) => <Tile key={e.item.id} entry={e} draft onOpen={() => setOpen(e)} />)}
        </UICarousel>
      )}
    </div>
    </PaintingsContext.Provider>
  );
}

type Bundle = { id: string; rev: number; items: Omit<Entry, "source">[] };

/**
 * Where an open item sits, and what to offer when it is finished: the next item
 * of its collection, or — after the last — the first not-yet-done item of the
 * next collection. Drafts and test items have no place.
 */
function placeOf(open: Entry, collections: Bundle[], go: (e: Entry) => void) {
  const at = collections.findIndex((c) => c.id === open.source?.collectionId);
  if (at < 0) return undefined;
  const c = collections[at];
  const i = c.items.findIndex((e) => e.item.id === open.item.id);
  if (i < 0) return undefined;
  const entry = (b: Bundle, e: Omit<Entry, "source">): Entry => ({ ...e, source: { collectionId: b.id, rev: b.rev } });
  if (i + 1 < c.items.length) return { n: i + 1, total: c.items.length, next: { n: i + 2, newCollection: false, open: () => go(entry(c, c.items[i + 1])) } };
  for (const b of collections.slice(at + 1)) {
    const j = b.items.findIndex((e) => !isFinished(e.item, TraceProgress.get(e.item.id)));
    if (j >= 0) return { n: i + 1, total: c.items.length, next: { n: j + 1, newCollection: true, open: () => go(entry(b, b.items[j])) } };
  }
  return { n: i + 1, total: c.items.length };
}

/* ------------------------------------------------------------ covers */

/** Each collection keeps one colour, picked from its id, so a child finds it again by colour. Never yellow. */
const TONES = [
  "from-indigo-500 to-purple-600",
  "from-pink-500 to-rose-600",
  "from-emerald-500 to-cyan-600",
  "from-cyan-500 to-indigo-600",
  "from-purple-500 to-pink-500",
] as const;

const toneOf = (id: string) => TONES[[...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TONES.length];

/** The collection's picture: its cover item drawn large on the collection's colour, two more items faint behind. */
function CoverArt({ item, picture, others, tone, className = "" }: { item: TraceItem | null; picture?: string | null; others: TraceItem[]; tone: string; className?: string }) {
  if (picture)
    return (
      <span className={`relative block overflow-hidden ${tone ? `bg-gradient-to-br ${tone}` : ""} ${className}`} aria-hidden="true">
        {/* A photo fills the frame; a drawing is shown whole, as the Library's shelf does. */}
        {isPhoto(picture) ? (
          <Picture name={picture} fill className="transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <span className="absolute inset-0 p-3 transition-transform duration-300 group-hover:scale-105"><Picture name={picture} /></span>
        )}
      </span>
    );
  return (
    <span className={`relative flex items-center justify-center overflow-hidden text-white ${tone ? `bg-gradient-to-br ${tone}` : ""} ${className}`} aria-hidden="true">
      {others.slice(0, 2).map((o, i) => (
        <span key={o.id} className={`absolute opacity-20 ${i === 0 ? "-left-3 -top-2 rotate-[-12deg]" : "-bottom-3 -right-2 rotate-[10deg]"}`}>
          <Glyph item={o} className="h-20 w-20 text-6xl" />
        </span>
      ))}
      {item && (
        <span className="relative drop-shadow-sm transition-transform duration-300 group-hover:scale-110">
          <Glyph item={item} className="h-24 w-24 text-7xl sm:h-28 sm:w-28 sm:text-8xl" />
        </span>
      )}
    </span>
  );
}

/** A short letter reads best as itself; anything else as its own strokes. */
function Glyph({ item, className }: { item: TraceItem; className: string }) {
  if (modeOf(item.kind) === "writing" && item.title.length <= 4)
    return (
      <span className={`flex items-center justify-center font-bold leading-none ${className}`} lang={item.script === "khmer" ? "km" : undefined}>
        {item.carrier ? `${item.carrier.text}${item.title}` : item.title}
      </span>
    );
  return <ItemThumb item={item} className={className} />;
}

function collectionProgress(entries: Entry[]) {
  const done = entries.filter((e) => isFinished(e.item, TraceProgress.get(e.item.id))).length;
  const started = entries.some((e) => TraceProgress.get(e.item.id).step !== "watch");
  // Where Play goes: the first item not yet done, or the first item once all are.
  const next = entries.find((e) => !isFinished(e.item, TraceProgress.get(e.item.id))) ?? entries[0];
  return { done, started, next, pct: entries.length ? Math.round((100 * done) / entries.length) : 0, all: entries.length > 0 && done === entries.length };
}

/**
 * The banner's picture, as the Library's: a band across the top on a phone and
 * the right-hand side on a wider screen. A photo fills it and fades into the
 * colour; a drawing floats whole, since cropping one cuts off what it shows.
 */
function Banner({ item, picture, others }: { item: TraceItem | null; picture: string | null; others: TraceItem[] }) {
  if (picture && isPhoto(picture))
    return (
      <span className="relative block h-44 [mask-image:linear-gradient(to_bottom,black_55%,transparent)] sm:order-last sm:h-auto sm:min-h-64 sm:[mask-image:linear-gradient(to_right,transparent,black_35%)]" aria-hidden="true">
        <Picture name={picture} fill />
      </span>
    );
  if (picture)
    return (
      <span className="relative flex h-40 items-center justify-center p-4 sm:order-last sm:h-auto sm:min-h-64 sm:p-8" aria-hidden="true">
        <span className="block h-full w-full max-w-56 drop-shadow-lg"><Picture name={picture} /></span>
      </span>
    );
  return <CoverArt item={item} others={others} tone="" className="h-40 sm:order-last sm:h-auto sm:min-h-56" />;
}

/** The collection to carry on with, large, with Play going straight to its next item. */
function Hero({ title, description, cover, picture, tone, entries, onPlay, onBrowse }: { title: string; description: string; cover: TraceItem | null; picture: string | null; tone: string; entries: Entry[]; onPlay(e: Entry): void; onBrowse(): void }) {
  const { t } = useT();
  const p = collectionProgress(entries);
  /* A check-up due here leads: the banner says so and its button opens that item,
     as Home's "Warm up" card promised. */
  const due = entries.find((e) => isRecheckDue(TraceProgress.get(e.item.id)));
  return (
    <section className={`relative grid overflow-hidden rounded-3xl bg-gradient-to-br text-white sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] ${tone}`} aria-label={title}>
      <Banner item={cover} picture={picture} others={entries.map((e) => e.item).filter((i) => i.id !== cover?.id)} />
      <div className="relative z-10 flex flex-col gap-3 p-5 pt-1 sm:p-8">
        <span className="text-xs font-extrabold uppercase tracking-widest text-white/80">{due ? t("trace.home.due") : p.all ? t("trace.hero.again") : p.started ? t("trace.hero.carryOn") : t("trace.hero.tryNew")}</span>
        <h2 className="text-3xl font-extrabold leading-tight text-white sm:text-4xl">{title}</h2>
        {description && description !== title && <p className="line-clamp-2 max-w-lg text-sm text-white/85 sm:text-base">{description}</p>}
        <UIProgressBar onColor value={p.done} max={entries.length} label={title} caption={t("trace.shelfProgress", { done: p.done, total: entries.length })} className="max-w-sm" />
        {/* Medium, not large: two large buttons outweighed the title. On a phone
            they share the row half and half rather than wrapping ragged. */}
        <div className="mt-1 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {(due ?? p.next) && (
            <UIButton variant="light" icon={<Play className="fill-current" />} onClick={() => onPlay(due ?? p.next!)} className="w-full sm:w-auto">
              {due ? t("trace.checkUp") : p.all ? t("trace.cover.again") : p.started ? t("trace.action.continue") : t("trace.flow.start")}
            </UIButton>
          )}
          <UIButton variant="glass" icon={<LayoutGrid />} onClick={onBrowse} className={`w-full sm:w-auto ${p.next ? "" : "col-span-2"}`}>
            {t("trace.hero.allItems")}
          </UIButton>
        </div>
      </div>
    </section>
  );
}

/** One collection in a row, as the Library shows a book: a wide cover, then its name and how far the child is. */
function Poster({ title, cover, picture, tone, entries, onOpen }: { title: string; cover: TraceItem | null; picture: string | null; tone: string; entries: Entry[]; onOpen(): void }) {
  const { t } = useT();
  const p = collectionProgress(entries);
  const status = p.all ? t("trace.cover.allDone") : t("trace.shelfProgress", { done: p.done, total: entries.length });
  return (
    <button type="button" onClick={onOpen} aria-label={`${title} · ${status}`}
      className={`group grid w-full overflow-hidden rounded-2xl text-left text-white shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${themeSystem.heroGradient}`}>
      {/* The banner's violet, with the cover fading down into it as the Library's "pick up where you left off" card does. */}
      <span className="relative block overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
        <CoverArt item={cover} picture={picture} others={entries.map((e) => e.item).filter((i) => i.id !== cover?.id)} tone={tone} className="aspect-[2/1] w-full" />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-black text-slate-900">{t("trace.cover.count", { count: entries.length })}</span>
        {p.all && (
          <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
            <Check className="h-4 w-4" />
          </span>
        )}
      </span>
      <span className="grid gap-2 p-3 pt-0">
        <span className="line-clamp-2 text-lg font-extrabold leading-tight text-white">{title}</span>
        <UIProgressBar onColor value={p.done} max={entries.length} />
        <span className="flex min-h-10 items-center justify-between gap-3">
          <span className="text-sm font-semibold tabular-nums text-white/90">{status}</span>
          <span className={themeSystem.button("light", "icon", "shrink-0")} aria-hidden="true"><ArrowRight /></span>
        </span>
      </span>
    </button>
  );
}

/* As the Library's rows: one card across a phone, a sideways row on wider screens. */
const POSTERS = { itemClass: "[&>li]:w-full sm:[&>li]:w-72", gridClass: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4", seeAllAfter: 3 };
const TILES = { itemClass: "[&>li]:w-28 sm:[&>li]:w-32", gridClass: "grid-cols-3 sm:grid-cols-5 lg:grid-cols-8", seeAllAfter: 7 };

/** A collection's own page: its cover as a banner, one button to play on, and every item. */
function CollectionView({ title, description, cover, picture, tone, entries, onOpen, onBack }: { title: string; description: string; cover: TraceItem | null; picture: string | null; tone: string; entries: Entry[]; onOpen(e: Entry): void; onBack(): void }) {
  const { t } = useT();
  const p = collectionProgress(entries);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 pb-10">
      <div className="flex">
        <UIButton variant="ghost" size="sm" icon={<ArrowLeft />} onClick={onBack}>
          {t("trace.cover.back")}
        </UIButton>
      </div>
      <section className="grid overflow-hidden rounded-3xl border-2 border-line bg-surface sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <CoverArt item={cover} picture={picture} others={entries.map((e) => e.item).filter((i) => i.id !== cover?.id)} tone={tone} className="aspect-[16/9] sm:aspect-auto sm:min-h-56" />
        <div className="flex flex-col gap-3 p-4 sm:p-6">
          <h1 className="text-2xl font-extrabold leading-tight text-ink sm:text-3xl">{title}</h1>
          {description && <p className="text-sm text-body sm:text-base">{description}</p>}
          <UIProgressBar value={p.done} max={entries.length} label={title} caption={t("trace.shelfProgress", { done: p.done, total: entries.length })} />
          {p.next && (
            <div className="mt-auto">
              <UIButton size="lg" icon={p.all ? <RotateCcw /> : <Play />} onClick={() => onOpen(p.next)} className="w-full sm:w-auto">
                {p.all ? t("trace.cover.again") : p.started ? t("trace.action.continue") : t("trace.flow.start")}
              </UIButton>
            </div>
          )}
        </div>
      </section>
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
        {entries.map((e) => (
          <Tile key={e.item.id} entry={e} onOpen={() => onOpen(e)} />
        ))}
      </ul>
    </div>
  );
}

/** Each coloured picture's painting by this child, by item id, for its tile. */
const PaintingsContext = createContext<Map<string, string>>(new Map());

/** My pictures: square paintings, a little larger than item tiles. */
const PICTURES = { itemClass: "[&>li]:w-36 sm:[&>li]:w-40", gridClass: "grid-cols-2 sm:grid-cols-4 lg:grid-cols-6", seeAllAfter: 6 };

function Tile({ entry, draft = false, onOpen }: { entry: Entry; draft?: boolean; onOpen(): void }) {
  const { t } = useT();
  const painting = useContext(PaintingsContext).get(entry.item.id);
  const { item } = entry;
  const p = TraceProgress.get(item.id);
  const plan = entry.plan ?? defaultPlan(item);
  const at = Math.max(0, plan.steps.findIndex((s) => s.id === p.step));
  const writing = modeOf(item.kind) === "writing";
  const due = isRecheckDue(p);
  const done = isFinished(item, p);
  const toColor = needsColoring(item, p);
  const stepsDone = done ? plan.steps.length : at;
  // Letters read best as the letter itself; drawings as their own strokes.
  const showText = writing && item.title.length <= 4;
  const coloring = activityOf(item) === "color";
  const label = coloring || toColor ? (done ? t("paint.status.colored") : t("paint.status.toColor")) : due ? t("trace.status.checkUp") : done ? t(writing ? "trace.status.canWrite" : "trace.status.canDraw") : p.status === "needsPractice" ? t("trace.status.needsPractice") : t(`trace.step.${p.step}`);
  return (
    <li>
      <button
        onClick={onOpen}
        aria-label={`${item.title} · ${label}`}
        className={`group relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-2xl p-2 text-center ring-1 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:translate-y-0 ${
          done ? "bg-emerald-50 ring-emerald-200 dark:bg-emerald-950/30 dark:ring-emerald-900" : "bg-surface ring-line hover:ring-indigo-300"
        }`}
      >
        {/* Status in the corner: done, check-up, or needs practice */}
        {(done || due || p.status === "needsPractice") && (
          <span
            className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-white ${due ? "bg-indigo-600" : done ? "bg-emerald-500" : "bg-rose-500"}`}
            aria-hidden="true"
          >
            {due ? <AlarmClock className="h-3.5 w-3.5" /> : done ? <Check className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
          </span>
        )}
        {draft && <span className="absolute left-1.5 top-1.5 rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200">{t("trace.draft")}</span>}
        <span className="flex flex-1 items-center justify-center text-ink">
          {painting ? (
            <img src={painting} alt="" className="h-20 w-20 rounded-xl bg-white object-contain sm:h-24 sm:w-24" />
          ) : showText ? (
            <span className="text-4xl font-bold leading-none sm:text-5xl" lang={item.script === "khmer" ? "km" : undefined}>
              {item.carrier ? `${item.carrier.text}${item.title}` : item.title}
            </span>
          ) : (
            <span className="text-indigo-700 dark:text-indigo-300">
              <ItemThumb item={item} className="h-14 w-14 sm:h-16 sm:w-16" />
            </span>
          )}
        </span>
        {coloring ? (
          // A colouring picture: its crayons, in step order.
          <span className="flex w-full justify-center gap-1 px-1 pb-0.5" aria-hidden="true">
            {(item.paint?.steps ?? []).slice(0, 8).map((s) => (
              <span key={s.id} className="h-2 w-2 rounded-full ring-1 ring-black/10" style={{ background: crayonHex(s.color) }} />
            ))}
          </span>
        ) : (
          <span className="flex w-full gap-0.5 px-1 pb-0.5" aria-hidden="true">
            {plan.steps.map((s, i) => (
              <span key={s.id} className={`h-1 flex-1 rounded-full ${i < stepsDone ? "bg-emerald-500" : i === at ? "bg-indigo-500" : "bg-line"}`} />
            ))}
          </span>
        )}
      </button>
    </li>
  );
}
