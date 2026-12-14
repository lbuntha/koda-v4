import { useCallback, useEffect, useRef, useState } from "react";
import { DoorOpen, LayoutGrid, X } from "lucide-react";
import { ArrangeBar } from "../../skills/kit/world3d/ui/ArrangeBar";
import { moveTo, placesFor, putAway, slotOf, type Layout } from "../../skills/kit/world3d/house/furniture";
import { HOME_PIECE_BY_ID, HOME_SLOT_BY_ID } from "./homeFurniture";
import { loadHomeLayout, saveHomeLayout, storedPieces } from "./homeLayout";
import { ChoiceBubble } from "../../skills/kit/world3d/ui/ChoiceBubble";
import { GlassMenu } from "../../skills/kit/world3d/ui/GlassMenu";
import { GlassBubble } from "../../skills/kit/world3d/ui/GlassBubble";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { placeChoices } from "../city/placeChoices";
import { PlanPanel } from "./panels/PlanPanel";
import { ZoomButtons } from "../../skills/kit/world3d/ui/GlassMenu";
import { BedPanel } from "./panels/BedPanel";
import type { PlanStep } from "../../lib/todayPlan";
import type { CityPlaceId } from "../city/places";
import { useT } from "../../lib/i18n";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { useOutfit } from "../useOutfit";
import { World3D } from "../../skills/kit/world3d/World3D";
import { KodaFullBody } from "../../components/KodaFullBody";
import { UIButton } from "../../components/ui";
import { WorldScreen } from "../WorldScreen";
import { buildHomeRoom, type HomeHandle } from "./homeRoom";
import { HOME_SPOTS, spotById, type SpotId } from "./spots";
import { WardrobePanel } from "./panels/WardrobePanel";
import { CharactersPanel } from "./panels/CharactersPanel";
import { ShelfPanel } from "./panels/ShelfPanel";
import { PlayPanel } from "./panels/PlayPanel";
import { FocusPanel } from "./panels/FocusPanel";

/**
 * Koda's Home: the room is the menu. Tap a piece of furniture (or its button
 * under the room) and Koda walks there while its panel opens. Works the same
 * with no WebGL: the buttons and panels are the whole home.
 */
/** What Koda may suggest after standing quietly: a corner of the room, Today's plan, or going out. */
type Idea = Exclude<SpotId, "bed"> | "plan" | "outside";
/** A suggestion left alone goes away after this long. */
const IDEA_SECONDS = 9;

export function KodaHomePage({ learner, onBack, onShop, onOutside, onPlanStep, onOpenPlan, startSpot, fromOutside = false }: {
  learner: string;
  onBack(): void;
  onShop(): void;
  /** Out of the front door to Koda Town. */
  /** Out of the front door into Koda City, heading for the place the child chose (none = just walk around). */
  onOutside?(to?: CityPlaceId): void;
  /** Start a step of Today's plan (shown in the room's menu when given). */
  onPlanStep?(step: PlanStep): void;
  /** Open Home's Today's plan (before Home has made today's plan). */
  onOpenPlan?(): void;
  startSpot?: SpotId;
  /** Back from Koda Town: Koda comes in through the front door. */
  fromOutside?: boolean;
}) {
  const { t } = useT();
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  /** The open panel: a spot in the room, or Today's plan. */
  const [open, setOpen] = useState<SpotId | "plan" | null>(startSpot ?? null);
  /** The open panel, kept a moment while it animates away. */
  const shown = usePresence(open);
  const room = useRef<HomeHandle | null>(null);
  const where = useRef<SpotId>(startSpot ?? "play");

  /* Moving the furniture: the room as this child has it, and the piece chosen to move. */
  const [layout, setLayoutState] = useState<Layout>(() => loadHomeLayout(learner));
  const layoutNow = useRef(layout);
  layoutNow.current = layout;
  const [arranging, setArranging] = useState(false);
  const arrangeShown = usePresence(arranging);
  const [chosen, setChosen] = useState<string | null>(null);
  const places = chosen ? placesFor(layout, chosen, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID) : [];
  const choose = (id: string | null) => {
    setChosen(id);
    const where = id ? placesFor(layoutNow.current, id, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID) : [];
    room.current?.markPlaces(where, id && slotOf(layoutNow.current, id) ? id : null);
  };
  const applyLayout = (next: Layout) => {
    setLayoutState(next);
    layoutNow.current = next;
    saveHomeLayout(learner, next);
    setChosen(null);
    void room.current?.setLayout(next, { animate: true });
  };
  const startArranging = () => {
    setIdea(null);
    setOpen(null);
    setChosen(null);
    setArranging(true);
    room.current?.arrange(true);
    room.current?.look(null);
  };
  const stopArranging = () => {
    setArranging(false);
    setChosen(null);
    room.current?.arrange(false);
  };

  /** Koda's suggestion after standing quietly a while ("Shall we read?"). */
  const [idea, setIdea] = useState<Idea | null>(null);
  const ideaShown = usePresence(idea);

  const go = useCallback((id: SpotId | "plan") => {
    setIdea(null);
    setOpen(id);
    /* Today's plan: Koda sits down at the desk, where the studying happens. */
    const spot: SpotId = id === "plan" ? "focus" : id;
    where.current = spot;
    room.current?.look(spot);
    if (id === "plan") room.current?.study(true);
    else void room.current?.walkTo(spot);
  }, []);
  /* Closing Today's plan: Koda gets up from the desk. */
  const wasPlan = useRef(false);
  useEffect(() => {
    if (wasPlan.current && open !== "plan" && open !== "focus") room.current?.study(false);
    wasPlan.current = open === "plan";
  }, [open]);

  const leaving = useRef(false);
  /** The screen's fade out, then go on: set by WorldScreen. */
  const fade = useRef<(then: () => void) => void>((then) => then());
  /* The door first asks where to go; then Koda walks out. */
  const [choosing, setChoosing] = useState(false);
  const whereTo = usePresence(choosing);
  const goOutside = useCallback(async (to?: CityPlaceId) => {
    if (!onOutside || leaving.current) return;
    leaving.current = true;
    setChoosing(false);
    setOpen(null);
    if (room.current) await room.current.goOutside();
    fade.current(() => onOutside(to));
  }, [onOutside]);
  const askWhere = useCallback(() => {
    if (!onOutside || leaving.current) return;
    setIdea(null);
    setOpen(null);
    setChoosing(true);
    void room.current?.wonder();
  }, [onOutside]);

  /*
   * Koda has stood quietly a while: suggest something to do (never the same
   * twice running, never over an open panel). Left alone, it goes away again.
   */
  const lastIdea = useRef<Idea | null>(null);
  const quiet = useRef(() => {});
  quiet.current = () => {
    if (open || choosing || idea || arranging || leaving.current) return;
    const all: Idea[] = [...(onPlanStep ? (["plan"] as const) : []), "focus", "play", "wardrobe", "characters", "shelf", ...(onOutside ? (["outside"] as const) : [])];
    const pool = all.filter((i) => i !== lastIdea.current);
    const next = pool[Math.floor(Math.random() * pool.length)];
    lastIdea.current = next;
    setIdea(next);
  };
  useEffect(() => {
    if (!idea) return;
    const away = setTimeout(() => setIdea(null), IDEA_SECONDS * 1000);
    return () => clearTimeout(away);
  }, [idea]);
  const takeIdea = (id: Idea) => {
    setIdea(null);
    if (id === "outside") askWhere();
    else go(id);
  };

  /* The whole room comes back into view when a panel closes. */
  useEffect(() => {
    if (!open) room.current?.look(null);
  }, [open]);

  const panel = (id: SpotId | "plan") => {
    switch (id) {
      case "plan":
        return onPlanStep ? <PlanPanel onStep={onPlanStep} onOpenHome={() => onOpenPlan?.()} /> : null;
      case "wardrobe":
        return <WardrobePanel learner={learner} onShop={onShop} />;
      case "characters":
        return <CharactersPanel />;
      case "shelf":
        return <ShelfPanel learner={learner} />;
      case "play":
        return <PlayPanel onPose={(p) => room.current?.pose(p)} onMove={(m) => room.current?.move(m)} />;
      case "focus":
        return <FocusPanel learner={learner} onStudy={(on) => room.current?.study(on)} />;
      case "bed":
        return <BedPanel onSleep={(on) => room.current?.sleep(on)} />;
    }
  };

  const still = <div className="grid h-full place-items-center"><div className="h-full max-h-80 w-40"><KodaFullBody avatar={avatar} outfit={outfit} /></div></div>;

  return (
    <WorldScreen
      title={t("world.home.title")}
      hideTitle
      backLabel={t("world.home.back")}
      onBack={() => (arranging ? stopArranging() : open ? setOpen(null) : onBack())}
      tint="#f5f3ff"
      testId="koda-home"
      action={onOutside && (
        <UIButton variant="secondary" size="sm" className="koda-glass rounded-full" icon={<DoorOpen aria-hidden />} aria-label={t("world.home.outside")} onClick={askWhere}>
          <span className="hidden sm:inline">{t("world.home.outside")}</span>
        </UIButton>
      )}
    >
      {(leave) => {
        fade.current = leave;
        return (
          <>
            <div className="relative min-h-0 flex-1">
              <World3D
                build={buildHomeRoom}
                label={t("world.home.title")}
                outfit={outfit}
                fallback={still}
                onReady={(handle) => {
                  const first = room.current === null;
                  room.current = handle;
                  handle.onQuiet = () => quiet.current();
                  void handle.setLayout(layoutNow.current);
                  handle.arrange(arranging);
                  if (first && fromOutside && !open) void handle.comeIn();
                  else handle.standAt(where.current);
                  if (open) handle.look(open === "plan" ? "focus" : open);
                }}
                onPick={(id) => {
                  if (arranging) {
                    /* Arranging: a piece to move, then a glowing place for it. */
                    let slot = id.startsWith("slot:") ? id.slice("slot:".length) : null;
                    if (id.startsWith("piece:")) {
                      const piece = id.slice("piece:".length);
                      /* A piece standing in a glowing place: swap with it, rather than choose it. */
                      const there = slotOf(layoutNow.current, piece);
                      if (!chosen || chosen === piece || !there || !places.includes(there)) return choose(chosen === piece ? null : piece);
                      slot = there;
                    }
                    if (slot && chosen) {
                      const out = moveTo(layoutNow.current, chosen, slot, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID);
                      if (out) applyLayout(out.layout);
                      return;
                    }
                    return choose(null);
                  }
                  if (id === "door") return askWhere();
                  /* Koda is off to where the child tapped: whatever was open closes. */
                  if (id === "ground") {
                    setIdea(null);
                    return setOpen(null);
                  }
                  const spot = HOME_SPOTS.find((s) => `spot:${s.id}` === id);
                  if (spot) go(spot.id);
                }}
              />
              {!choosing && !open && !arranging && (
                <ZoomButtons onZoom={(f) => room.current?.zoom(f)} inLabel={t("world.city.zoomIn")} outLabel={t("world.city.zoomOut")} />
              )}
              {!choosing && !open && !arranging && (
                <GlassMenu label={t("world.home.menu")} icon={<LayoutGrid className="size-6" aria-hidden />} items={[
                  ...(onPlanStep ? [{ id: "plan" as const, label: t("world.home.plan") }] : []),
                  ...HOME_SPOTS.map((spot) => ({ id: spot.id, label: t(spot.label) })),
                  { id: "arrange" as const, label: t("world.home.arrange.menu") },
                ]} onPick={(id) => (id === "arrange" ? startArranging() : go(id))} />
              )}
            </div>


            {arrangeShown.mounted && (
              <ArrangeBar leaving={arrangeShown.leaving}
                hint={t(!chosen ? "world.home.arrange.pickPiece" : places.length ? "world.home.arrange.pickPlace" : "world.home.arrange.noPlace")}
                stored={storedPieces(layout).map((id) => ({ id, label: t(HOME_PIECE_BY_ID.get(id)?.label ?? id) }))}
                storedLabel={t("world.home.arrange.stored")}
                chosen={chosen}
                onChoose={(id) => choose(chosen === id ? null : id)}
                putAwayLabel={t("world.home.arrange.putAway")}
                onPutAway={chosen && putAway(layout, chosen, HOME_PIECE_BY_ID) ? () => applyLayout(putAway(layoutNow.current, chosen, HOME_PIECE_BY_ID)!) : undefined}
                doneLabel={t("world.home.arrange.done")}
                onDone={stopArranging} />
            )}

            {ideaShown.mounted && !open && !choosing && !arranging && (
              <GlassBubble leaving={ideaShown.leaving} title={t(`world.home.idea.${ideaShown.mounted}`)} actions={[
                { label: t("world.home.idea.yes"), primary: true, onClick: () => takeIdea(ideaShown.mounted!) },
                { label: t("world.home.idea.notNow"), onClick: () => {
                  setIdea(null);
                  room.current?.pose("listening");
                } },
              ]} />
            )}

            {whereTo.mounted && (
              <ChoiceBubble leaving={whereTo.leaving} title={t("world.city.whereTo")} closeLabel={t("world.city.notNow")} choices={placeChoices(t, "home")} onPick={(id) => void goOutside(id)} onClose={() => setChoosing(false)}
                footer={<button type="button" onClick={() => void goOutside()} className="koda-glass-chip mt-1.5 min-h-11 w-full rounded-2xl text-sm font-bold text-violet-900 active:bg-white/80">{t("world.city.justWalk")}</button>} />
            )}

            {shown.mounted && (
              /* A glass pop-up over the room (never a full-width sheet): Koda and the room stay in view round it. */
              <section aria-hidden={shown.leaving || undefined} aria-labelledby="koda-home-panel" className={`${shown.leaving ? "koda-pop-out" : "koda-thought"} koda-glass absolute inset-x-3 z-10 mx-auto max-h-[58%] max-w-md overflow-y-auto rounded-[1.75rem] p-3.5 md:max-w-lg`}
                style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
                <div className="mb-2.5 flex items-center justify-between gap-2 pl-1">
                  <h2 id="koda-home-panel" className="text-base font-black text-ink">{shown.mounted === "plan" ? t("world.home.plan") : t(spotById(shown.mounted).title)}</h2>
                  <button type="button" aria-label={t("world.home.close")} onClick={() => setOpen(null)} className="grid size-9 place-items-center rounded-full text-slate-700 hover:bg-white/60">
                    <X className="size-5" aria-hidden />
                  </button>
                </div>
                {panel(shown.mounted)}
              </section>
            )}
          </>
        );
      }}
    </WorldScreen>
  );
}

