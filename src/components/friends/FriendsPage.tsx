import React from "react";
import type { OnlinePresenceView } from "../../lib/presence/useOnlinePresence";
import { OnlineFriends } from "./OnlineFriends";
import { ChevronRight } from "lucide-react";
import { useT } from "../../lib/i18n";
import { useSession } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { getCourseLessons } from "../../curriculum";
import { useAudienceViewer } from "../../skills/viewer";
import { UIArtIcon } from "../ui";
import { ChildPageTitle } from "../learn/ChildLearning";
import { StudyFeedCard, feedPicture } from "../learn/StudyFeedCard";
import { useSkillCatalog } from "../../lib/useSkillCatalog";

export interface FriendsPageProps {
  lifetimeXp: number;
  online?: OnlinePresenceView;
  /** Open group play: make a room or join one with a code. */
  onPlayTogether(): void;
  onStartLesson(levelNumber: number): void;
  onOpenSkill(skillId: string): void;
  onOpenBook(bookId: string): void;
  /** The weekly board has its own page now; Friends links to it rather than repeating it. */
  onOpenLeaderboard(): void;
}

/**
 * Friends — learning with other people, in one place: a room to play in now,
 * this week's board, and what children the same age are learning.
 *
 * Nothing here is new social reach. The board and the feed follow the
 * parent's sharing choice exactly as they did on their old pages.
 */
/** Friends shows no lesson states, so the catalog needs none. */
const NO_LEVELS: Record<number, number> = {};

export const FriendsPage: React.FC<FriendsPageProps> = ({ onPlayTogether, onOpenLeaderboard, onStartLesson, onOpenSkill, onOpenBook, online }) => {
  const { t } = useT();
  const session = useSession();
  const viewer = useAudienceViewer();
  const learnerId = session?.learnerId ?? null;
  const byRef = new Map(getCourseLessons(viewer).map((lesson) => [`${lesson.skillId}/${lesson.id}`, lesson]));
  const { skills } = useSkillCatalog(NO_LEVELS);
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));

  return (
    <div className={`w-full animate-fadeIn pb-6 ${themeSystem.spacing.section}`}>
      <header>
        <ChildPageTitle inBar>{t("friends.title")}</ChildPageTitle>
        <p className="mt-1 text-sm text-muted sm:text-base">{t("friends.note")}</p>
      </header>

      {online?.enabled && learnerId && (
        <section aria-label={t("friends.onlineFriends.title")} className={themeSystem.card("default", "space-y-3 p-4")}>
          <h2 className="text-lg font-semibold text-ink">{t("friends.onlineFriends.title")}</h2>
          <OnlineFriends view={online} />
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          playSound("pop");
          onPlayTogether();
        }}
        className={`${themeSystem.card("default", "p-4")} flex w-full items-center gap-4 text-left transition hover:-translate-y-0.5 hover:border-violet-300 motion-reduce:transition-none`}
      >
        <UIArtIcon id="menu-friends" className="size-14" />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold text-ink">{t("friends.playTogether")}</span>
          <span className="block text-sm text-muted">{t("friends.playTogetherNote")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
      </button>

      {learnerId && (
        <StudyFeedCard
          learnerId={learnerId}
          picture={feedPicture(skillById)}
          skillName={(skillId) => skillById.get(skillId)?.name ?? null}
          lessonTitle={(skillId, lessonId) => byRef.get(`${skillId}/${lessonId}`)?.title ?? null}
          onTry={(item) => {
            playSound("pop");
            if (item.kind === "book") onOpenBook(item.lessonId);
            else {
              const lesson = byRef.get(`${item.skillId}/${item.lessonId}`);
              if (lesson) onStartLesson(lesson.levelNumber);
              else onOpenSkill(item.skillId);
            }
          }}
        />
      )}

      {/* The board itself lives on Leaderboard (a tab on tablet and computer); here, one door to it. */}
      <button
        type="button"
        onClick={() => {
          playSound("pop");
          onOpenLeaderboard();
        }}
        className={`${themeSystem.card("default", "p-4")} flex w-full items-center gap-4 text-left transition hover:-translate-y-0.5 hover:border-violet-300 motion-reduce:transition-none`}
      >
        <UIArtIcon id="kit-trophy" className="size-14" />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold text-ink">{t("friends.leaderboard")}</span>
          <span className="block text-sm text-muted">{t("friends.leaderboardNote")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
      </button>
    </div>
  );
};
