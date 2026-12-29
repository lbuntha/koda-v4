import React, { useState } from "react";
import type { OnlinePresenceView } from "../../lib/presence/useOnlinePresence";
import { withGrade } from "../../lib/grades";
import { useT } from "../../lib/i18n";
import { arrivedFriendCode, forgetArrivedFriendCode } from "../../lib/friendLink";
import { LeaderboardAPI, type Buddy } from "../../lib/leaderboardApi";
import { usePermissions, useSession } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import { useFamilyLearners } from "../../lib/useFamilyLearners";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { playSound } from "../../utils/audio";
import { getCourseLessons } from "../../curriculum";
import { useAudienceViewer } from "../../skills/viewer";
import { UIButton, UIFlashMessage, UISpinner } from "../ui";
import { ChildPageTitle } from "../learn/ChildLearning";
import { StudyFeedCard, feedPicture } from "../learn/StudyFeedCard";
import { AddFriend } from "./AddFriend";
import { AnswerFriendLink } from "./AnswerFriendLink";
import { FriendDetails, type FriendAction } from "./FriendDetails";
import { FriendRequest, FriendsList } from "./FriendsList";
import { FriendsCanSee } from "./FriendsCanSee";
import { LearnerChips } from "./LearnerChips";
import { OnlineFriends } from "./OnlineFriends";
import { FriendsDoor } from "./parts";
import { useFriends } from "./useFriends";

export interface FriendsPageProps {
  online?: OnlinePresenceView;
  /** The child whose friend request was tapped in a notification. */
  forLearner?: string | null;
  /** Open Play together, with a friend already chosen when their face was tapped. */
  onPlayTogether(friend?: string): void;
  onStartLesson(levelNumber: number): void;
  onOpenSkill(skillId: string): void;
  onOpenBook(bookId: string): void;
  /** The weekly board has its own page; Friends links to it rather than repeating it. */
  onOpenLeaderboard(): void;
}

/** Friends shows no lesson states, so the catalog needs none. */
const NO_LEVELS: Record<number, number> = {};

type View =
  | { kind: "home" }
  | { kind: "add" }
  | { kind: "see"; from: "home" | "add" }
  | { kind: "friend"; friend: Buddy }
  | { kind: "answer"; code: string };

const startView = (): View => {
  const code = arrivedFriendCode();
  return code ? { kind: "answer", code } : { kind: "home" };
};

/**
 * Friends — learning with other people, in one place.
 *
 * A child sees who their friends are and plays with them. A parent also adds
 * friends by link, answers requests and chooses what friends can see: nobody
 * becomes a friend until both families have agreed.
 */
export const FriendsPage: React.FC<FriendsPageProps> = ({ onPlayTogether, onOpenLeaderboard, onStartLesson, onOpenSkill, onOpenBook, online, forLearner }) => {
  const { t } = useT();
  const session = useSession();
  const { can } = usePermissions();
  const own = session?.learnerId ?? null;
  // The server's own rule: the adults of a family, or a student who manages themselves.
  const manages = can("buddy:manage") && ["owner", "parent", "student"].includes(session?.role ?? "");
  const family = useFamilyLearners(forLearner);
  const { learner, learnerId } = family;
  const friends = useFriends(learnerId);
  const [view, setView] = useState<View>(startView);
  const [friendName, setFriendName] = useState("");
  const home = () => setView({ kind: "home" });

  const viewer = useAudienceViewer();
  const byRef = new Map(getCourseLessons(viewer).map((lesson) => [`${lesson.skillId}/${lesson.id}`, lesson]));
  const { skills } = useSkillCatalog(NO_LEVELS);
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));

  const openAdd = async () => {
    // The name on the link is read fresh: it may just have been changed.
    if (await friends.act(async () => setFriendName((await LeaderboardAPI.privacy(learnerId)).friendName))) setView({ kind: "add" });
  };
  const act = (friend: Buddy) => async (action: FriendAction) => {
    const change = action === "block" ? LeaderboardAPI.blockBuddy : LeaderboardAPI.removeBuddy;
    if (await friends.act(() => change(learnerId, friend.relationshipId))) home();
  };
  const answered = (forChild?: string) => {
    forgetArrivedFriendCode();
    if (forChild) family.choose(forChild);
    void friends.load();
    home();
  };

  if (manages && learner) {
    if (view.kind === "answer") return <AnswerFriendLink code={view.code} learners={family.learners} learnerId={learnerId} onDone={answered} />;
    if (view.kind === "add") {
      return (
        <AddFriend
          learnerId={learnerId}
          friendName={friendName}
          onChangeName={() => setView({ kind: "see", from: "add" })}
          onCode={(code) => setView({ kind: "answer", code })}
          onBack={home}
        />
      );
    }
    if (view.kind === "see") return <FriendsCanSee learner={learner} onBack={() => (view.from === "add" ? void openAdd() : home())} />;
    if (view.kind === "friend") return <FriendDetails friend={view.friend} onPlay={own ? () => onPlayTogether(view.friend.relationshipId) : undefined} onAct={(action) => void act(view.friend)(action)} onBack={home} />;
  }

  const { lists } = friends;
  const error = family.error ?? friends.error;

  return (
    <div className={`w-full animate-fadeIn pb-6 ${themeSystem.spacing.section}`}>
      <header>
        <ChildPageTitle inBar>{t("friends.title")}</ChildPageTitle>
        <p className="mt-1 text-sm text-muted sm:text-base">{t("friends.note")}</p>
      </header>

      {!manages && view.kind === "answer" && (
        <UIFlashMessage type="info" message={t("friends.answer.forParent")} onClose={() => answered()} />
      )}
      {error && (
        <div className="space-y-2">
          <UIFlashMessage type="error" message={error} />
          <UIButton variant="secondary" onClick={() => void (family.error ? family.reload() : friends.load())}>{t("friends.tryAgain")}</UIButton>
        </div>
      )}

      {!own && !family.loading && !family.error && !learner && <UIFlashMessage type="info" message={t("friends.addChildFirst")} />}
      {!own && <LearnerChips learners={family.learners} learnerId={learnerId} label={t("friends.chooseChild")} onChoose={family.choose} />}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-4">
          {manages && lists?.asking.map((friend) => (
            <FriendRequest
              key={friend.relationshipId}
              friend={friend}
              busy={friends.busy}
              onYes={() => {
                playSound("success");
                void friends.act(() => LeaderboardAPI.approveBuddy(learnerId, friend.relationshipId));
              }}
              onNotNow={() => void friends.act(() => LeaderboardAPI.removeBuddy(learnerId, friend.relationshipId))}
            />
          ))}

          {learnerId && lists ? (
            <FriendsList
              title={own ? t("friends.mine") : t("friends.friendsOf", { name: learner?.displayName ?? "" })}
              lists={lists}
              onPlay={(friend) => onPlayTogether(friend.relationshipId)}
              manage={manages ? {
                onAdd: () => void openAdd(),
                onOpen: (friend) => setView({ kind: "friend", friend }),
                onUnblock: (friend) => void friends.act(() => LeaderboardAPI.unblockBuddy(learnerId, friend.relationshipId)),
              } : undefined}
            />
          ) : !error && (family.loading || learnerId) && (
            <div className={themeSystem.card("default", "flex justify-center p-8")}><UISpinner size="md" label={t("friends.loading")} /></div>
          )}

          {online?.enabled && own && (
            <section aria-label={t("friends.onlineFriends.title")} className={themeSystem.card("default", "space-y-3 p-4")}>
              <h2 className="text-lg font-semibold text-ink">{t("friends.onlineFriends.title")}</h2>
              <OnlineFriends view={online} />
            </section>
          )}
        </div>

        <div className="space-y-4">
          <FriendsDoor art="menu-friends" title={t("friends.playTogether")} note={t("friends.playTogetherNote")} onOpen={() => onPlayTogether()} />
          <FriendsDoor art="kit-trophy" title={t("friends.leaderboard")} note={t("friends.leaderboardNote")} onOpen={onOpenLeaderboard} />
          {manages && learner && (
            <FriendsDoor art="kit-shield" title={t("friends.see.title")} note={t("friends.see.doorNote")} onOpen={() => setView({ kind: "see", from: "home" })} />
          )}
        </div>
      </div>

      {own && (
        <StudyFeedCard
          learnerId={own}
          picture={feedPicture(skillById)}
          skillName={(skillId) => {
            const skill = skillById.get(skillId);
            return skill ? withGrade(t, skill.name, skill.grade) : null;
          }}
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
    </div>
  );
};
