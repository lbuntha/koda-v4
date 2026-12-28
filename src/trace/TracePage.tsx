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

import { NextCard } from "../components/learn/DiscoveryParts";
import { slantedSet } from "./writing/slant";
import { writingSets } from "./writing/sets";
import { RoundTool } from "./ui/DrawParts";
import { ArtShelf, ArtWorkshop } from "./art/ArtWorkshop";
import { artBand, type Activity } from "./art/projects";
import { isGuided, paintId, readyToPaint, shippedItems, wordIn } from "./art/pictures";
import { fitsAge, type AgeRange } from "../lib/ages";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AlarmClock, ArrowLeft, Check, Images, Lock, RotateCcw } from "lucide-react";
import { UIButton, UICarousel, UIProgressBar, UITabs } from "../components/ui";
import { useSession } from "../lib/sync";
import { useT } from "../lib/i18n";
import { useTraceShelf } from "./data/shelf";
import type { TraceItem } from "./geometry/types";
import { activityOf, hasArt, letterOf, modeOf } from "./geometry/types";
import { ColorPlayer } from "./paint/ColorPlayer";
import { crayonHex } from "./paint/palette";
import { PaintingTile, PaintingViewer, usePaintings } from "./paint/MyPictures";
import { PhotoPages, isPhotoPage } from "./paint/photoPages";
import type { StepPlan } from "./progress/ladder";
import { defaultPlan, isRecheckDue } from "./progress/ladder";
import { isDone, isFinished, needsColoring, uniqueById } from "./home";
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

export function TracePage({ canCreate = false, onGoHome, onDeepChange, onPlayingChange, embedded = false, openCollectionId, onOpened }: Props) {
  const { t, language } = useT();
  useEffect(() => { void loadSkillVoice(COMMON_VOICE, language); }, [language]);
  const [open, setOpen] = useState<Entry | null>(null);
  const learnerKey = useSession()?.learnerId ?? "me";
  /** The collection whose cover was tapped: its page, until the child goes back. */
  const [shelfId, setShelfId] = useState<string | null>(null);
  /** The style the open set is shown in: upright, or leaning. */
  const [style, setStyle] = useState<Style>("upright");
  const [allSets, setAllSets] = useState(false);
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

  const band = artBand(todayContext.age);
  // The sets that come with Koda, then the published ones. This child's age comes first, then the language they read; a guided picture is named in the child's language.
  const collections = [...writingSets(band, language), ...shelf.collections.flatMap((c) => (shelf.bundles[c.id] ? [shelf.bundles[c.id]] : []))]
    .sort((a, b) => Number(fitsAge(b.ages, todayContext.age)) - Number(fitsAge(a.ages, todayContext.age)) || Number(b.language === language) - Number(a.language === language))
    .map((c) => (c.items.some((e) => e.item.guided) ? { ...c, items: c.items.map((e) => (e.item.guided ? { ...e, item: { ...e.item, title: wordIn(e.item.guided.title, language) } } : e)) } : c));

  /* The leaning letters, each opened by writing it upright first (an author sees them all). Kept beside
     the sets, not among them: they are a second way to write a set, never a set to choose. */
  const learned = (e: { item: TraceItem }) => canCreate || isDone(TraceProgress.get(e.item.id));
  const withStyles = collections.flatMap((c) => {
    const s = slantedSet(c);
    return s ? [c, s] : [c];
  });
  const isOpen = (id: string, i: number, set: { items: { item: TraceItem }[] }) => {
    const upright = collections.find((c) => slantedSet(c)?.id === id);
    return !upright || learned(upright.items[i]) || isDone(TraceProgress.get(set.items[i].item.id));
  };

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
    const place = placeOf(open, withStyles, setOpen, isOpen);
    const home = withStyles.find((c) => c.id === open.source?.collectionId);
    const ages = home?.ages;
    const siblings = home?.items.map((e) => e.item);
    // Drawn already, colour step still to do: open straight on colouring. Decided once, as it opens —
    // earning "can draw" inside the player hands over to colouring there, with its own card.
    if (colorOnOpen)
      return <ColorPlayer ageBand={band} key={`${open.item.id}#color`} item={open.item} afterTrace source={open.source} place={place} ages={ages} onExit={() => setOpen(null)} onGoHome={onGoHome} />;
    if (activityOf(open.item) === "color")
      return <ColorPlayer ageBand={band} key={open.item.id} item={open.item} source={open.source} place={place} ages={ages} onExit={() => setOpen(null)} onGoHome={onGoHome} />;
    return <TracePlayer ageBand={band} key={open.item.id} item={open.item} plan={open.plan} source={open.source} siblings={siblings} place={place} ages={ages} onExit={() => setOpen(null)} onGoHome={onGoHome} />;
  }

  const entriesOf = (c: (typeof collections)[number]): Entry[] => c.items.map((e) => ({ ...e, source: { collectionId: c.id, rev: c.rev } }));
  const coverOf = (c: (typeof collections)[number]) => shelf.collections.find((x) => x.id === c.id)?.cover ?? c.items[0]?.item ?? null;
  /** A cover picture made in the Studio; the bundle's, since that is what the device keeps. */
  const pictureOf = (c: (typeof collections)[number]) => c.picture ?? null;

  const chosen = collections.find((c) => c.id === shelfId);
  if (chosen) {
    const slanted = slantedSet(chosen);
    const shown = slanted && style === "slant" ? slanted : chosen;
    return (
      <PaintingsContext.Provider value={paintingOf}>
      <CollectionView
        title={chosen.title}
        entries={entriesOf(shown)}
        style={slanted ? style : undefined}
        onStyle={setStyle}
        // A leaning letter not opened yet leads to the upright one that opens it.
        uprightFor={shown === slanted ? (i) => (isOpen(shown.id, i, shown) ? null : entriesOf(chosen)[i]) : undefined}
        onOpen={setOpen}
        onBack={() => {
          setShelfId(null);
          setStyle("upright");
        }}
      />
      </PaintingsContext.Provider>
    );
  }

  // Each item once: an item in two collections, or an author's draft of a
  // published item, would otherwise be listed twice.
  const published: Entry[] = uniqueById(withStyles.flatMap(entriesOf));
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
    .sort((a, b) => progressOf(b).updatedAt - progressOf(a).updatedAt);
  // One thing to press: a check-up that is due, what was left half done, or the next item of Today's Write pick — the same one Home offers.
  const todayPick = writePickFrom(collections, todayContext, "trace") ?? writePickFrom(collections, todayContext, "color");
  const pickId = todayPick?.collection.id;
  const today = collections.find((c) => c.id === pickId) ?? collections[0];
  const next = due[0] ?? going[0] ?? (today && collectionProgress(entriesOf(today)).next);
  const nextSet = withStyles.find((c) => c.id === next?.source?.collectionId);
  // The sets for this child's age; the others, and every finished one, wait behind "More to write".
  const own = collections.filter((c) => fitsAge(c.ages, todayContext.age) && !collectionProgress(entriesOf(c)).all);
  const first = (own.length ? own : collections).slice(0, 6);
  const sets = allSets ? [...first, ...collections.filter((c) => !first.includes(c))] : first;

  return (
    <PaintingsContext.Provider value={paintingOf}>
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 pb-10">
      {/* On a phone the app bar names the page, so the big card leads. */}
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

      {next && (
        <NextCard
          picture={
            <span className="absolute inset-0 grid place-items-center text-white">
              <Glyph item={next.item} className="size-16 text-6xl sm:size-20 sm:text-7xl" />
            </span>
          }
          title={nextSet?.title ?? next.item.title}
          label={due[0] ? t("trace.home.due") : t(going[0] ? "learnHub.keepGoing" : "learnHub.startHere")}
          onOpen={() => setOpen(next)}
        />
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-bold leading-tight text-ink">{t("trace.home.write")}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {sets.map((c) => (
            <li key={c.id}>
              <SetTile title={c.title} cover={coverOf(c)} picture={pictureOf(c)} tone={toneOf(c.id)} entries={entriesOf(c)} onOpen={() => setShelfId(c.id)} />
            </li>
          ))}
        </ul>
        {!allSets && collections.length > first.length && (
          <div className="flex justify-center">
            <UIButton variant="ghost" size="sm" onClick={() => setAllSets(true)}>{t("trace.home.moreSets")}</UIButton>
          </div>
        )}
      </section>

      <ArtShelf items={shippedItems} age={todayContext.age} first={todayContext.interests?.includes("animals") ? "art-fish" : undefined} onOpen={(play) => setArt({ play })} onPhoto={setPhotoItem} />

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
 * Where an open item sits, and what to offer when it is finished: the next open
 * item of its collection, or — after the last — the first not-yet-done item of
 * the next collection. After a leaning letter that is the upright set again,
 * which opens the next one. Drafts and test items have no place.
 */
function placeOf(open: Entry, collections: Bundle[], go: (e: Entry) => void, isOpen: (id: string, i: number, set: Bundle) => boolean) {
  const at = collections.findIndex((c) => c.id === open.source?.collectionId);
  if (at < 0) return undefined;
  const c = collections[at];
  const i = c.items.findIndex((e) => e.item.id === open.item.id);
  if (i < 0) return undefined;
  const entry = (b: Bundle, e: Omit<Entry, "source">): Entry => ({ ...e, source: { collectionId: b.id, rev: b.rev } });
  const k = c.items.findIndex((_, x) => x > i && isOpen(c.id, x, c));
  if (k >= 0) return { n: i + 1, total: c.items.length, next: { n: k + 1, newCollection: false, open: () => go(entry(c, c.items[k])) } };
  for (const b of [...(open.item.slant ? [collections[at - 1]] : []), ...collections.slice(at + 1)]) {
    const j = b.items.findIndex((e, x) => !isFinished(e.item, TraceProgress.get(e.item.id)) && isOpen(b.id, x, b));
    if (j >= 0) return { n: i + 1, total: c.items.length, next: { n: j + 1, newCollection: !open.item.slant || i + 1 === c.items.length, open: () => go(entry(b, b.items[j])) } };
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

type Style = "upright" | "slant";
const STYLES: Style[] = ["upright", "slant"];

/** A printed letter leaned as its strokes are. */
const leaning = (item: TraceItem) => (item.slant ? { transform: `skewX(${-Math.atan(item.slant)}rad)` } : undefined);

/** A short letter reads best as itself; anything else as its own strokes. */
function Glyph({ item, className }: { item: TraceItem; className: string }) {
  if (modeOf(item.kind) === "writing" && letterOf(item).length <= 4)
    return (
      <span className={`flex items-center justify-center font-bold leading-none ${className}`} style={leaning(item)} lang={item.script === "khmer" ? "km" : undefined}>
        {item.carrier ? `${item.carrier.text}${item.title}` : letterOf(item)}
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

/** One set of things to write: its picture, its name, and a bar once it is begun. */
function SetTile({ title, cover, picture, tone, entries, onOpen }: { title: string; cover: TraceItem | null; picture: string | null; tone: string; entries: Entry[]; onOpen(): void }) {
  const { t } = useT();
  const p = collectionProgress(entries);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${title} · ${p.all ? t("trace.cover.allDone") : t("trace.shelfProgress", { done: p.done, total: entries.length })}`}
      className="group flex h-full w-full flex-col gap-2 rounded-3xl bg-surface p-2 pb-3 text-left shadow-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 motion-reduce:transition-none"
    >
      <span className="relative block w-full overflow-hidden rounded-2xl">
        <CoverArt item={cover} picture={picture} others={entries.map((e) => e.item).filter((i) => i.id !== cover?.id)} tone={tone} className="aspect-video w-full" />
        {p.all && (
          <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
            <Check className="size-4" />
          </span>
        )}
      </span>
      <span className="line-clamp-2 px-1 pb-1 text-base font-bold leading-snug text-ink sm:text-lg">{title}</span>
      {p.done > 0 && (
        <span className="mt-auto px-1">
          <UIProgressBar value={p.done} max={entries.length} size="sm" />
        </span>
      )}
    </button>
  );
}

const TILES = { itemClass: "[&>li]:w-28 sm:[&>li]:w-32", gridClass: "grid-cols-3 sm:grid-cols-5 lg:grid-cols-8", seeAllAfter: 7 };

/** A collection's own page: how far the child is, the next item to press, and every item. */
function CollectionView({ title, entries, style, onStyle, uprightFor, onOpen, onBack }: { title: string; entries: Entry[]; /** Set when the letters come in two styles. */ style?: Style; onStyle(s: Style): void; /** The upright letter that opens the i-th one, while it is closed. */ uprightFor?(i: number): Entry | null; onOpen(e: Entry): void; onBack(): void }) {
  const { t } = useT();
  const p = collectionProgress(entries);
  const nextAt = entries.indexOf(p.next);
  const next = p.next && (uprightFor?.(nextAt) ?? p.next);
  return (
    <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-5 pb-10">
      <header className="flex items-center gap-3">
        <RoundTool label={t("trace.cover.back")} onClick={onBack}>
          <ArrowLeft />
        </RoundTool>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h1 className="truncate text-xl font-bold leading-relaxed text-ink sm:text-2xl">{title}</h1>
          <UIProgressBar value={p.done} max={entries.length} size="sm" label={title} />
        </div>
        <span className="shrink-0 font-bold tabular-nums text-body">{p.done}/{entries.length}</span>
      </header>
      {style && <UITabs items={STYLES.map((id) => ({ id, label: t(`trace.style.${id}`) }))} value={style} onChange={onStyle} label={t("trace.style.label")} />}
      {next && (
        <NextCard
          picture={
            <span className="absolute inset-0 grid place-items-center text-white">
              <Glyph item={next.item} className="size-16 text-6xl sm:size-20 sm:text-7xl" />
            </span>
          }
          title={next.item.title}
          label={t(next !== p.next ? "trace.style.locked" : p.all ? "trace.cover.again" : p.started ? "learnHub.keepGoing" : "learnHub.startHere")}
          onOpen={() => onOpen(next)}
        />
      )}
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
        {entries.map((e, i) => {
          const upright = uprightFor?.(i);
          return <Tile key={e.item.id} entry={e} locked={Boolean(upright)} onOpen={() => onOpen(upright ?? e)} />;
        })}
      </ul>
    </div>
  );
}

/** Each coloured picture's painting by this child, by item id, for its tile. */
const PaintingsContext = createContext<Map<string, string>>(new Map());

/** My pictures: square paintings, a little larger than item tiles. */
const PICTURES = { itemClass: "[&>li]:w-36 sm:[&>li]:w-40", gridClass: "grid-cols-2 sm:grid-cols-4 lg:grid-cols-6", seeAllAfter: 6 };

function Tile({ entry, draft = false, locked = false, onOpen }: { entry: Entry; draft?: boolean; locked?: boolean; onOpen(): void }) {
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
  const showText = writing && letterOf(item).length <= 4;
  const coloring = activityOf(item) === "color";
  const label = locked ? t("trace.style.locked") : coloring || toColor ? (done ? t("paint.status.colored") : t("paint.status.toColor")) : due ? t("trace.status.checkUp") : done ? t(writing ? "trace.status.canWrite" : "trace.status.canDraw") : p.status === "needsPractice" ? t("trace.status.needsPractice") : t(`trace.step.${p.step}`);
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
        {locked && <Lock className="absolute right-2 top-2 size-4 text-muted" aria-hidden="true" />}
        {draft && <span className="absolute left-1.5 top-1.5 rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200">{t("trace.draft")}</span>}
        <span className={`flex flex-1 items-center justify-center text-ink ${locked ? "opacity-35" : ""}`}>
          {painting ? (
            <img src={painting} alt="" className="h-20 w-20 rounded-xl bg-white object-contain sm:h-24 sm:w-24" />
          ) : showText ? (
            <span className="text-4xl font-bold leading-none sm:text-5xl" style={leaning(item)} lang={item.script === "khmer" ? "km" : undefined}>
              {item.carrier ? `${item.carrier.text}${item.title}` : letterOf(item)}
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
              <span key={s.id} className={`h-1 flex-1 rounded-full ${i < stepsDone ? "bg-emerald-500" : i === at && p.step !== "watch" ? "bg-indigo-500" : "bg-line"}`} />
            ))}
          </span>
        )}
      </button>
    </li>
  );
}
