import { useMemo, useState } from "react";
import { withGrade } from "../lib/grades";
import { useT } from "../lib/i18n";
import { closeItems, closedKeys, fitsAge, showing, useWhatsNew, type NewItem } from "../lib/whatsNew";
import type { SkillCatalogEntry } from "../lib/skillCatalog";
import { Picture } from "../library/Picture";
import { UIArtIcon, UISkillThumbnail } from "./ui";

const DAY = 24 * 60 * 60 * 1000;

/** The kinds of news a page has somewhere to open. */
export interface NewsOpeners {
  onOpenSkill(id: string): void;
  onOpenBook?(id: string): void;
  onOpenRebus?(): void;
}

export interface NewsFor extends NewsOpeners {
  /** Whose "closed" list this is: the learner, or the signed-in adult. */
  who: string | null;
  age: number;
  /** Admins see everything, whatever the age. */
  allAges?: boolean;
  /** Skills this viewer can open, by id; a skill not here is left out. */
  skills: ReadonlyMap<string, SkillCatalogEntry>;
}

/**
 * What was just published that this learner can open, with its words and how to
 * open it. One source for the card on Home and Koda's news in the 3D places.
 */
export function useNews({ who, age, allAges = false, skills, onOpenSkill, onOpenBook, onOpenRebus }: NewsFor) {
  const { t } = useT();
  const items = useWhatsNew(Boolean(who));
  const [closedAt, setClosedAt] = useState(0);
  const books = Boolean(onOpenBook);
  const rebus = Boolean(onOpenRebus);

  const fresh = useMemo(() => {
    if (!who) return [];
    return showing(items, closedKeys(who)).filter((item) => {
      if (item.kind === "skill") {
        const skill = skills.get(item.id);
        // A course made for one grade is news to children of that age only.
        return Boolean(skill) && (allAges || skill!.grade === undefined || fitsAge(item, age));
      }
      if (item.kind === "book") return books && (allAges || fitsAge(item, age));
      return rebus;
    });
    // `closedAt` re-reads the closed list after the close button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, who, age, allAges, skills, books, rebus, closedAt]);

  const skillName = (item: NewItem): string => {
    const skill = skills.get(item.id);
    return skill ? withGrade(t, skill.name, skill.grade) : item.title;
  };

  return {
    fresh,
    name: (item: NewItem): string =>
      item.kind === "rebus"
        ? t("whatsNew.rebus", { count: item.count ?? 0 })
        : item.kind === "skill"
          ? skillName(item)
          : item.title,
    when: (item: NewItem): string => {
      const days = Math.floor((Date.now() - item.publishedAt) / DAY);
      return days <= 0 ? t("whatsNew.today") : days === 1 ? t("whatsNew.yesterday") : t("whatsNew.daysAgo", { count: days });
    },
    /** One line under the name: the skill's own tagline, else what kind of thing it is. */
    about: (item: NewItem): string =>
      (item.kind === "skill" && skills.get(item.id)?.tagline) || t(`whatsNew.about.${item.kind}`),
    open: (item: NewItem): void => {
      if (item.kind === "skill") onOpenSkill(item.id);
      else if (item.kind === "book") onOpenBook?.(item.id);
      else onOpenRebus?.();
    },
    /** Hide everything new so far, for this learner. */
    close: (): void => {
      if (!who) return;
      closeItems(who, fresh, items);
      setClosedAt(Date.now());
    },
  };
}

/** A cover for anything new, filling its frame: the skill's poster, the book's cover, Rebus Rush's own art. */
export function NewsCover({ item, skill }: { item: NewItem; skill?: SkillCatalogEntry }) {
  if (skill) return <UISkillThumbnail thumbnail={skill.thumbnail} fallbackIconName={skill.iconName} category={skill.category} size="lg" fill cover />;
  if (item.kind === "book" && item.picture) return <Picture key={item.picture} name={item.picture} whole />;
  return <UIArtIcon id={item.kind === "rebus" ? "discovery-rebus-rush" : "discovery-reading"} className="h-20 w-28" />;
}
