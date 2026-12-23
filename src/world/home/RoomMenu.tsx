import { ArrowRight, LayoutGrid, Moon, Move, Shirt, ShoppingBag, Sparkles, Timer, ToyBrick, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { formatNumber, useT } from "../../lib/i18n";
import { GlassMenu, type GlassMenuItem, type GlassMenuSection, type GlassTint } from "../../skills/kit/world3d/ui/GlassMenu";
import { useWorldPlanSummary } from "../panels/PlanPanel";
import { PieceThumb } from "./PieceThumb";
import type { SpotId } from "./spots";

/**
 * The room's things to do, named by what the child does there (not by the
 * furniture: "Mirror" hides that it is where you change your character).
 * The play mat and the shelf are left out on purpose: a tap on them in the
 * room opens them.
 */
const TO_DO: readonly { spot: SpotId; icon: typeof Shirt; tint: GlassTint }[] = [
  { spot: "wardrobe", icon: Shirt, tint: "violet" },
  { spot: "characters", icon: UserRound, tint: "sky" },
  { spot: "focus", icon: Timer, tint: "violet" },
  { spot: "bed", icon: Moon, tint: "sky" },
  { spot: "box", icon: ToyBrick, tint: "pink" },
];

/** The picture beside the title of a message pop-up: the same one as its tile in the menu. */
const WITH_BADGE: readonly string[] = ["focus", "bed", "box"];
export function roomBadge(id: string): { icon: ReactNode; tint: GlassTint } | undefined {
  if (id === "shelf") return { icon: <Sparkles className="size-6" />, tint: "pink" };
  const item = WITH_BADGE.includes(id) ? TO_DO.find((x) => x.spot === id) : undefined;
  return item && { icon: <item.icon className="size-6" />, tint: item.tint };
}

/** Places outside the room shown before the "+n" chip. */
const PLACES_SHOWN = 2;

/**
 * Koda's room menu: Today's plan first, then the room's things to do as
 * picture tiles, My things (what waits in the toy box), Move things and Shop,
 * and More (the app's other places). Owner-only furniture previews last.
 * Built from the kit's GlassMenu: the page brings only data and words.
 */
export function RoomMenu({ withPlan, shopOn, stored, places, previewSets, onPick }: {
  /** The page can start plan steps. */
  withPlan: boolean;
  shopOn: boolean;
  /** Pieces waiting in the toy box. */
  stored: readonly string[];
  places?: readonly { id: string; label: string }[];
  /** Owner-only: furniture sets to look at. */
  previewSets?: readonly { id: string; label: string }[];
  onPick(id: string): void;
}) {
  const { t, language } = useT();
  const plan = useWorldPlanSummary();
  const num = (n: number) => formatNumber(n, language);
  const planItem: GlassMenuItem<string> = {
    id: "plan",
    label: t("world.home.plan"),
    icon: <ArrowRight className="size-6" aria-hidden />,
    ...(plan && {
      sub: plan.done >= plan.total ? t("world.home.planAllDone") : t("world.home.planSummary", { done: num(plan.done), total: num(plan.total), minutes: num(plan.minutesLeft) }),
      progress: plan.done / plan.total,
    }),
  };
  const sections: GlassMenuSection<string>[] = [
    ...(withPlan ? [{ look: "lead", items: [planItem] } satisfies GlassMenuSection<string>] : []),
    {
      title: t("world.home.inRoom"),
      look: "tiles",
      items: TO_DO.map(({ spot, icon: Icon, tint }) => ({ id: spot, label: t(`world.home.do.${spot}`), icon: <Icon className="size-6" aria-hidden />, tint })),
    },
    {
      look: "row",
      items: [{
        id: "things",
        label: t("world.home.things.title"),
        sub: stored.length ? t("world.home.things.waiting", { n: num(stored.length) }) : t("world.home.things.none"),
        dot: stored.length > 0,
        peek: stored.length ? (
          <span aria-hidden className="flex shrink-0">
            {stored.slice(0, 3).map((id, i) => (
              <span key={id} className={`grid size-10 place-items-center rounded-xl bg-white/80 ring-2 ring-white ${i ? "-ml-3" : ""}`}><PieceThumb id={id} size={34} /></span>
            ))}
          </span>
        ) : undefined,
        icon: <ToyBrick className="size-6" aria-hidden />,
        tint: "pink",
      }],
    },
    {
      look: "buttons",
      items: [
        { id: "arrange", label: t("world.home.arrange.menu"), sub: t("world.home.arrange.sub"), icon: <Move className="size-5" aria-hidden /> },
        ...(shopOn ? [{ id: "shop", label: t("world.home.shop.menu"), sub: t("world.home.shop.sub"), icon: <ShoppingBag className="size-5" aria-hidden /> }] : []),
      ],
    },
    ...(places?.length ? [{ title: t("world.home.goTo"), look: "chips", show: PLACES_SHOWN, items: places.map((p) => ({ id: `place:${p.id}`, label: p.label })) } satisfies GlassMenuSection<string>] : []),
    ...(previewSets?.length ? [{ title: t("world.home.sets.title"), look: "chips", items: previewSets } satisfies GlassMenuSection<string>] : []),
  ];
  return (
    <GlassMenu<string>
      label={t("world.home.menu")}
      icon={<LayoutGrid className="size-6" aria-hidden />}
      sections={sections}
      onPick={onPick}
      closeLabel={t("common.close")}
      moreLabel={(n) => t("world.home.moreShow", { n: num(n) })}
      shortcut="m"
    />
  );
}
