import { useEffect, useMemo, useRef, useState } from "react";
import { NewsCover, useNews, type NewsOpeners } from "../../components/useNews";
import { UIArtIcon } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { useStudyGate } from "../../lib/sessionTime";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { itemKey, tellItems, toldItems, type NewItem, type Told } from "../../lib/whatsNew";
import { GlassBubble } from "../../skills/kit/world3d/ui/GlassBubble";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { glassTile } from "../../skills/kit/world3d/ui/glass";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { useWayWords } from "../way/useWayWords";

/** Koda tells the news a moment after the child arrives, before any other idea. */
export const NEWS_AFTER_MS = 1200;
/** Left alone, the news folds into the New button. */
export const NEWS_STAYS_MS = 15_000;
/** After the news Koda stays quiet a while: one thing at a time. */
export const NEWS_REST_MS = 60_000;

const NO_LEVELS: Record<number, number> = {};

/**
 * Koda's news in a 3D place (the room, the house, the City): a new skill, book
 * or puzzles pops up once, with its picture and one big button. Not opened, it
 * waits behind a small New button in the status row, so nothing is missed.
 *
 * The page says when nothing else is open (`quiet`), draws `view` and `chip`,
 * and keeps its own ideas back while `active` (or `holding()`, which also
 * leaves a rest after the news).
 */
export function useWorldNews({ learner, completedLevels = NO_LEVELS, openers, quiet, bottom }: {
  learner: string;
  completedLevels?: Record<number, number>;
  /** Without it the page has nowhere to open news, and shows none. */
  openers?: NewsOpeners;
  quiet: boolean;
  /** Where the bubble ends, over Koda's head (see GlassBubble). */
  bottom?: string;
}) {
  const { t } = useT();
  const { skills, viewer } = useSkillCatalog(completedLevels);
  const byId = useMemo(() => new Map(skills.map((skill) => [skill.id, skill])), [skills]);
  const { closed } = useStudyGate();
  const { fresh, name, open } = useNews({
    who: openers && learner ? learner : null, age: viewer.age, allAges: viewer.showAllSkills, skills: byId,
    onOpenSkill: (id) => openers?.onOpenSkill(id), onOpenBook: openers?.onOpenBook, onOpenRebus: openers?.onOpenRebus,
  });
  const { say } = useWayWords();
  const [told, setTold] = useState<Told>(() => toldItems(learner));
  useEffect(() => setTold(toldItems(learner)), [learner]);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArrived(true), NEWS_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const [listing, setListing] = useState(false);
  useEffect(() => { if (!quiet) setListing(false); }, [quiet]);

  /* Time is up: nothing new can be opened, so Koda keeps it for tomorrow. */
  const waiting = closed ? [] : fresh.filter((item) => told[itemKey(item)] !== "opened");
  const untold = waiting.filter((item) => !told[itemKey(item)]);
  const lead = arrived && quiet && !listing ? untold[0] ?? null : null;
  const bubble = usePresence(lead);
  const list = usePresence(listing && quiet && waiting.length > 0);

  const restUntil = useRef(0);
  const active = untold.length > 0 || listing;
  const tell = () => {
    restUntil.current = Date.now() + NEWS_REST_MS;
    setTold(tellItems(learner, untold, "told", fresh));
  };
  const start = (item: NewItem) => {
    tellItems(learner, untold, "told", fresh);
    setTold(tellItems(learner, [item], "opened", fresh));
    setListing(false);
    open(item);
  };

  const leadKey = lead && itemKey(lead);
  useEffect(() => {
    if (!lead) return;
    say(t(`whatsNew.koda.${lead.kind}`));
    const timer = setTimeout(tell, NEWS_STAYS_MS);
    return () => clearTimeout(timer);
    // Once for each piece of news.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadKey]);

  const cover = (item: NewItem) => <NewsCover item={item} skill={item.kind === "skill" ? byId.get(item.id) : undefined} />;
  const shown = bubble.mounted;

  return {
    /** Koda has news to tell, or is showing the list: no other idea now. */
    active,
    holding: () => active || Date.now() < restUntil.current,
    /** The bubble is up: the status row makes room. */
    telling: Boolean(shown),
    listing,
    chip: waiting.length > 0 && untold.length === 0 ? (
      <GlassButton data-testid="world-news" icon={<UIArtIcon id="kit-sparkle" className="size-5" />} onClick={() => setListing(!listing)} aria-expanded={listing}>
        {t("whatsNew.koda.chip", { count: waiting.length })}
      </GlassButton>
    ) : null,
    view: <>
      {shown && (
        <GlassBubble leaving={bubble.leaving} bottom={bottom} top="calc(4rem + env(safe-area-inset-top))" title={t(`whatsNew.koda.${shown.kind}`)}
          close={{ label: t("world.home.idea.notNow"), onClick: tell }}
          actions={[
            { label: t(`whatsNew.action.${shown.kind}`), primary: true, big: true, onClick: () => start(shown) },
            ...(waiting.length > 1 ? [{ label: t("whatsNew.koda.seeAll", { count: waiting.length }), onClick: () => { tell(); setListing(true); } }] : []),
          ]}>
          <button type="button" onClick={() => start(shown)} aria-label={t(`whatsNew.open.${shown.kind}`, { name: name(shown) })}
            className="koda-press mt-2 block w-full overflow-hidden rounded-2xl bg-white/70 ring-1 ring-white/80">
            <span aria-hidden className="grid h-24 place-items-center overflow-hidden [@media(max-height:480px)]:h-16">{cover(shown)}</span>
            <span className="block truncate px-3 py-1.5 text-base font-black text-ink">{name(shown)}</span>
          </button>
        </GlassBubble>
      )}
      {list.mounted && (
        <GlassPanel leaving={list.leaving} title={t("whatsNew.title")} closeLabel={t("common.close")} onClose={() => setListing(false)}>
          <ul className="grid grid-cols-2 gap-2.5">
            {waiting.map((item) => (
              <li key={itemKey(item)}>
                <button type="button" onClick={() => start(item)} aria-label={t(`whatsNew.open.${item.kind}`, { name: name(item) })}
                  className={`${glassTile()} block w-full overflow-hidden p-1.5 text-left`}>
                  <span aria-hidden className="grid h-24 place-items-center overflow-hidden rounded-2xl bg-white/70">{cover(item)}</span>
                  <span className="block truncate px-1.5 pt-1.5 text-sm font-black text-ink">{name(item)}</span>
                  <span className="block truncate px-1.5 pb-0.5 text-xs font-semibold text-slate-700">{t(`whatsNew.kind.${item.kind}`)}</span>
                </button>
              </li>
            ))}
          </ul>
        </GlassPanel>
      )}
    </>,
  };
}
