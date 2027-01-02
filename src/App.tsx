import { worldStepTarget } from "./world/stepTarget";
import { GAMES } from "./lib/gradeCourse";
import type { PlanStep } from "./lib/todayPlan";
import type { ReadingPlace } from "./lib/libraryDesign";
import type { StoreDepartment } from "./lib/storeDesign";
import type { PresencePlace } from "./lib/presence/types";
import { useHouseOn } from "./world/house/houseSwitch";
import { useOnlinePresence } from "./lib/presence/useOnlinePresence";
import { lessonStarsByRef, visualTwin } from "./curriculum/visualTwin";
import { nextCourseLesson } from "./curriculum/ladder";
import { courseTitle } from "./lib/courseTitle";
import { saveLearningGrade, useLearningGrade } from "./lib/learningGrade";
import { useState, useEffect, useRef, useSyncExternalStore, useTransition } from "react";
import { LearningJournal, type JournalTarget } from "./components/journal/LearningJournal";
import { Megaphone } from "lucide-react";

import { UserProgress } from "./types";
import { Home } from "./components/Home";
import { KodaFab } from "./components/KodaFab";
import { UpgradePrompt } from "./components/UpgradePrompt";
import { NotificationSetupPrompt } from "./components/account/NotificationSetupPrompt";
import { requireFeature } from "./lib/featureGate";
import { PREMIUM_FEATURE, isPremiumLesson, premiumLocked } from "./lib/premiumLessons";
import { authorizeLesson } from "./lib/lessonAccess";
import {
  currentLearnerId,
  loadCompletedLevels,
  loadProgress,
  saveCompletedLevels,
  saveProgress,
  subscribeLearnerRecord,
} from "./lib/learnerProgress";
import { ActivityDone, periodKey, recordPractice, useStreak } from "./lib/streak";
import { earnStreakPrize } from "./lib/coinEarner";
import { ShopAPI, installFreezeBank, installStarter, useDressAccess } from "./lib/shop";
import { nextOpeningHour, screenTimePolicy, studyGateNow, useSessionClock, useStudyGate } from "./lib/sessionTime";
import { publishLearnerFigures } from "./lib/profileStats";
import { Billing } from "./lib/billing";
import { ApiError, accessToken, request } from "./lib/sync";
import { bestStars } from "./lib/sync/kinds";
import { refreshDeploymentRules } from "./lib/deploymentRules";
import { LearnPage } from "./components/LearnPage";
import { LearnHub, LibraryPage, SkillCatalogPage, TracePage, useLearnCategory, usePreloadWhenIdle } from "./components/learn/LearnHub";
import { AppNav } from "./components/AppNav";
import { SidebarNav } from "./components/SidebarNav";
import { MainLayout } from "./components/layout/MainLayout";
import { UIModal } from "./components/ui";
import { RewardMoments } from "./components/rewards/RewardMoments";
import { PictureRefundNotice } from "./components/shop/PictureRefundNotice";
import { SkillHost } from "./skills/host/SkillHost";
import {
  getCourseLessons,
  learningGradeForAge,
  wholeCourse,
  getLessonByLevel,
  getSkillLessons,
  isPracticeLesson,
  lessonsInGrade,
  suggestedLearningGrade,
  type LearningGrade,
  nextSkillLesson,
  pathPosition,
  practiceInvitation,
  resumeLesson,
  skillLessonNumber,
  type ResolvedLesson,
} from "./curriculum";
import { SKILLS } from "./skills/registry";
import { currentLanguage, translate } from "./lib/i18n";
import { useAudienceViewer } from "./skills/viewer";
import { WelcomeScreen } from "./components/landing/WelcomeScreen";

keepArrivedFriendCode();

/** Set once a device has signed in, so a returning family skips the landing page. */
const SIGNED_IN_BEFORE = "koda.signedInBefore";
const isBillingLink = () => /^\/billing\/?$/.test(window.location.pathname);

/** The child an address names, when it opens that tab. */
const landedLearner = (tab: "children" | "friends"): string | null => {
  const landing = landingFromAddress();
  return landing?.tab === tab ? landing.learnerId ?? null : null;
};

/** Where a signed-out visitor starts: the landing page, unless they have been here before or came by a join link. */
const firstEntry = (): "landing" | "signIn" => {
  if (isBillingLink() || landingFromAddress() || arrivedFriendCode()) return "signIn";
  try {
    if (new URLSearchParams(window.location.search).has("join")) return "signIn";
    if (localStorage.getItem(SIGNED_IN_BEFORE)) return "signIn";
  } catch {
    /* Storage blocked: show the landing page. */
  }
  return "landing";
};
import { ResetPasswordScreen, resetTokenFromUrl } from "./components/account/ResetPasswordScreen";
import { VerifyEmailScreen, verificationTokenFromUrl } from "./components/account/VerifyEmailScreen";
import { clearRoomFromUrl, roomCodeFromUrl } from "./rebus/group/roomLink";
import { pickOf } from "./components/learn/LearnTiles";
import { clearRaceFromUrl, raceCodeFromUrl } from "./group/race/raceLink";
import { RacePage } from "./group/race/RacePage";
import { childMayPlayWithOthers, myAgePlay, rebusTogether, skillCanRace } from "./group/raceable";
import { AskedToPlay } from "./group/play/AskedToPlay";
import { REBUS } from "./group/play/GameGrid";
import type { Game } from "./group/play/playApi";
import type { Seat, SkillRoomView } from "./group/types";
import { PlayTogetherPage } from "./group/PlayTogetherPage";
import { ChildSettingsAPI } from "./lib/childSettings";
import { loadRaceSeat, saveRaceSeat } from "./group/race/raceSeat";
import type { RaceRoomProps } from "./group/race/RaceRoom";
import { LearnersPage, type ChildTask } from "./components/account/LearnersPage";
import { DevicesPage } from "./components/account/DevicesPage";
import { ProfilePage } from "./components/account/ProfilePage";
import { WhoIsLearning } from "./components/profiles/WhoIsLearning";
import { StillLearning } from "./components/profiles/StillLearning";
import { ADULT_IDLE_MS, CHILD_IDLE_MS, ProfileGate, takeProfileTask, useFamilyFaces, useProfileGate, useProfiles, useStoppedLearning } from "./lib/profiles";
import { NotificationSettingsPage } from "./components/account/NotificationSettingsPage";
import { Personas } from "./lib/personas";
import { SettingsPage } from "./components/SettingsPage";
import { FamilyBillingPage } from "./components/account/FamilyBillingPage";
import type { TabId } from "./components/navTabs";
import { onStudioLink } from "./lib/studioLink";
import { exitWorldFullscreen } from "./world/worldFullscreen";
import type { CityPlaceId } from "./world/city/places";
import { onOpenKodaHome } from "./world/home/openKodaHome";
import { OutdoorsProvider } from "./world/town/Outdoors";
import { chooseHomeView, useHomeView } from "./world/homeView";
import { WorldStatus, useWorldPanels, useWorldPlaces } from "./world/WorldStatus";
import type { SpotId } from "./world/home/spots";
import {
  SessionAPI,
  installLearningSink,
  refreshMenu,
  refreshPermissions,
  refreshSystem,
  usePermissions,
  useSession,
  useSystem,
} from "./lib/sync";
import { refreshNotificationToken } from "./lib/push";
import { arrivedFriendCode, keepArrivedFriendCode } from "./lib/friendLink";
import { clearLandingAddress, landingFromAddress, onNotificationClick } from "./lib/push/landing";
import { DayDoneScreen } from "./components/DayDoneScreen";
import { TimeLowAlert } from "./components/TimeLowAlert";
import { ParentSetup, setupSeenKey } from "./components/onboarding/ParentSetup";
import { AboutYou, shouldAskAboutYou } from "./components/onboarding/AboutYou";
import { LessonRoomReward } from "./components/learn/LessonRoomReward";
import { RoundNextSlot, RoundRewardSlot } from "./skills/kit/chrome/RoundCompleteModal";
import { PlayNext } from "./components/learn/PlayNext";
import { FirstMeeting } from "./components/onboarding/FirstMeeting";
import { useFirstMeeting } from "./lib/companionProfile";
import { KodaAsleepScreen } from "./components/KodaAsleepScreen";
import { LearningMusic, sceneOf } from "./lib/music";
import { PreferencesAPI } from "./lib/preferences";
import { themeSystem } from "./lib/themeSystem";
import { listSvgAssets } from "./lib/svgAssetsApi";
import { refreshSkillRegistry, useSkillRegistryVersion } from "./lib/skillRegistryApi";
import { refreshMaintenanceVersions } from "./lib/maintenanceReset";
import { legalKindOf } from "./components/legal/legalText";

import {
  AdminPage,
  DataCleanupPage,
  Deferred,
  GuestRoomScreen,
  KodaPage,
  LegalPage,
  LeaderboardPage,
  ShopPage,
  KodaHome,
  KodaCityPage,
  ReadingRoomPage,
  ShopRoomPage,
  ShopStudioPage,
  FriendsPage,
  LibraryStudio,
  MenuPage,
  NotificationsPage,
  RebusPage,
  RebusStudio,
  PuzzleStudio,
  WordGuessPage,
  RolesPage,
  SkillManagerPage,
  SubjectsPage,
  CityEventsPage,
  CityStudioPage,
  MusicStudioPage,
  SvgAssetsPage,
  TraceStudio,
  VoiceStudioPage,
  TranslationsPage,
  UsersPage,
} from "./lazyPages";

/** A tab to go back to, and for the City the door to come out of. */
type WorldReturn = { tab: TabId; place?: CityPlaceId; step?: PlanStep };

export default function App() {
  // Publication is server-owned. Subscribing here makes every learner-facing
  // visibility resolver repaint when the online registry replaces its cache.
  useSkillRegistryVersion();
  const [libraryReaderOpen, setLibraryReaderOpen] = useState(false);
  const [libraryBookOpen, setLibraryBookOpen] = useState(false);
  /* Learn holds Lessons, Books and Write & Draw; which one is showing. */
  const [learnCategory, setLearnCategory] = useLearnCategory();
  const [traceDeep, setTraceDeep] = useState(false);
  /** Rebus Rush is open on the Think shelf, and whether a round is being played in it. */
  const [rebusOpen, setRebusOpen] = useState(false);
  /* Word Guess sits on the same Think shelf as Rebus and opens the same way. */
  const [wordGuessOpen, setWordGuessOpen] = useState(false);
  /** A learner's subject tile in Learn: that subject's skills. Null is the tiles themselves. */
  const [learnSubject, setSubject] = useState<string | null>(null);
  /** One category of that subject; it stays while its lessons are played. */
  const [learnCourseUnit, setLearnCourseUnit] = useState<string | null>(null);
  const setLearnSubject = (next: string | null) => {
    setSubject(next);
    setLearnCourseUnit(null);
  };
  const [selectedLearnSkillId, setSelectedLearnSkillId] = useState<string | null>(null);
  const [gradeView, setGradeView] = useState<{ learnerId: string; grade: LearningGrade | null }>();
  /** Play together, as a place in Discovery. A game this tab was in (a refresh) ends back there too. */
  const [playTogether, setPlayTogether] = useState(() => loadRaceSeat() !== null);
  /** What Play together was opened with: a friend's face, or a skill's own page. */
  const [playStart, setPlayStart] = useState<{ friend?: string; skill?: string }>({});
  /** Rebus opened from Play together, straight at a room or one-phone turns; leaving it returns there. */
  const [rebusStart, setRebusStart] = useState<"group-host" | "turns" | null>(null);
  const [rebusDeep, setRebusDeep] = useState(false);
  // An invitation link to a Rebus Rush room: a guest sees the join screen before sign-in, a signed-in player is taken to it.
  const [roomCode, setRoomCode] = useState<string | null>(roomCodeFromUrl);
  /*
   * Playing a lesson together: a seat already taken (`resume`), or a door to
   * type a code at (`code` when a link brought one). Null is not racing.
   */
  const [race, setRace] = useState<{ code?: string; resume?: boolean } | null>(() => {
    const code = raceCodeFromUrl();
    // A seat this tab already holds: a refresh mid-race goes straight back to it.
    return code ? { code } : loadRaceSeat() ? { resume: true } : null;
  });
  const [guestSignIn, setGuestSignIn] = useState(false);
  /** A Trace item is open (writing or colouring): like a book, it takes the phone's whole screen. */
  const [tracePlaying, setTracePlaying] = useState(false);
  /* A book or collection to open once Learn shows it — a Today pick on Home. */
  const [learnTarget, setLearnTarget] = useState<{ bookId?: string; collectionId?: string } | null>(null);
  const [switchingCategory, startCategorySwitch] = useTransition();
  const session = useSession();
  /* Discovery is its own file: fetched while Home is on screen, so its first tap does not wait. */
  usePreloadWhenIdle(...(session ? (["lessons"] as const) : []));
  /* Koda's room as a child's Home: Admin switch, a phone that draws 3D, and not plain view on this device. */
  const homeView = useHomeView(session?.learnerId, session?.role === "child" || session?.role === "student");
  const worldPlaces = useWorldPlaces();
  const worldPanels = useWorldPanels((tab) => setActiveTab(tab));
  const gradeViewerId = session?.learnerId ?? session?.userId ?? "";
  const preferredGrade = useLearningGrade(session?.learnerId);
  const suggestedGrade = suggestedLearningGrade(session?.learnerBirthYear);
  const browseGrade = gradeView?.learnerId === gradeViewerId ? gradeView.grade : preferredGrade ?? suggestedGrade;
  useEffect(() => {
    if (!session) return;
    try {
      localStorage.setItem(SIGNED_IN_BEFORE, "1");
    } catch {
      /* Storage blocked: the landing page shows again next time, which is harmless. */
    }
  }, [session]);
  const { can, known: permissionsKnown } = usePermissions();
  const canManageMenu = Boolean(session && can("menu:manage"));
  const canManageRoles = Boolean(session && can("role:manage"));
  const canManageChildren = Boolean(session && can("learner:create"));
  const canManageBilling = Boolean(session?.familyId && can("family:update"));
  /*
   * Parent setup — the guided "add your child" flow.
   *
   * Opens by itself once for a parent whose family has no children yet (a new
   * sign-up), and from every "Add a child" button after that. A parent is an
   * adult in a family who can create learners; staff belong to no family and
   * a learner is never one.
   */
  const [setupOpen, setSetupOpen] = useState(false);
  const isFamilyParent = Boolean(session && session.familyId && !session.learnerId && canManageChildren);
  const setupUserId = session?.userId ?? null;
  useEffect(() => {
    if (!isFamilyParent || !setupUserId || !permissionsKnown) return;
    try {
      if (localStorage.getItem(setupSeenKey(setupUserId))) return;
    } catch {
      /* no storage: ask the server, as a first visit would */
    }
    let live = true;
    void (async () => {
      try {
        const result = await request<{ learners: unknown[] }>("/learners", { token: await accessToken() });
        if (live && result.learners.length === 0) setSetupOpen(true);
      } catch {
        /* offline: the Home card offers "Add a child" instead */
      }
    })();
    return () => {
      live = false;
    };
  }, [isFamilyParent, setupUserId, permissionsKnown]);

  /* Asked once after sign-up: birth year (someone learning on their own) and country. Before anything else. */
  const [ageOpen, setAgeOpen] = useState(false);
  const askAge = shouldAskAboutYou(session);
  useEffect(() => {
    if (askAge) setAgeOpen(true);
  }, [askAge]);

  const firstMeeting = useFirstMeeting(
    session?.role === "child" || session?.role === "student" ? session.learnerId : undefined,
  );
  // Two content rights. `content:write` makes your own books, quizzes, Trace and
  // art; `content:all` changes what every family gets — skills and
  // subjects — and is the Koda owner's.
  const canRunContent = Boolean(session && can("content:all"));
  const canManageSkills = canRunContent;
  // The app's wording: the owner and Admins.
  const canWord = Boolean(session && can("wording:write"));
  // The shared art library is the deployment's, not a family's — see
  // `content:write` in the policy table. Hiding the nav entry is not enough on
  // its own: the tab id survives a sign-out, so the page itself is gated too.
  const canEditArt = Boolean(session && can("content:write"));
  // Trace Studio is its own grant: a Koda admin gives it to chosen adults (never a child).
  const canTrace = Boolean(session && can("trace:create"));
  // The deployment's own pages — Ask Koda and Admin. One right, because both
  // decide what every family on this Koda gets rather than what one family sets.
  const canOperate = Boolean(session && can("system:write"));
  // Data cleanup deletes accounts as well as content, so it needs both rights.
  const canClean = canOperate && can("user:manage");

  // A stored session is a claim, not proof — check it with the server on boot.
  // Offline it stands; rejected, it is cleared and the gate comes back.
  useEffect(() => {
    void SessionAPI.verify();
  }, []);

  // Everything the learning log records is also queued for upload. Starting it
  // here rather than at module load keeps it out of the way of tests.
  useEffect(() => installLearningSink(), []);

  /*
   * Keep the notification token current, for accounts that have one.
   *
   * FCM rotates a registration token on its own schedule, and a browser that
   * registered once and never again goes quiet after a rotation: no error, no
   * bounce, just a parent who stops hearing from Koda. This asks for the token
   * on each launch and only writes when it has actually changed, so the usual
   * case costs nothing. It never prompts — permission is asked for in Settings,
   * from a tap, and nowhere else.
   */
  useEffect(() => {
    if (!session) return;
    void refreshNotificationToken();
  }, [session]);

  // What this account may do decides what the sidebar draws, and it depends on
  // the account — so it is fetched when one appears, not once at boot when
  // there may not be one yet.
  useEffect(() => {
    if (!session) return;
    // Server reset generations make an admin erase reach every offline-first
    // device. Reload after applying one so React state also starts from zero.
    void refreshMaintenanceVersions()
      .then((changed) => {
        if (changed) window.location.reload();
      })
      .catch(() => undefined);
    void refreshPermissions();
    // The sidebar comes from the menu collection; the bundled JSON is what it
    // draws until this returns, and whenever there is no network at all.
    void refreshMenu();
    // And what the deployment allows at all — the ceiling over every family
    // toggle. Cached, so this only corrects a stale copy.
    void refreshSystem();
    // Skill code is bundled for offline play; Mongo owns whether each bundled
    // skill is released. Failure leaves the last complete cache in force.
    void refreshSkillRegistry().catch(() => undefined);
    // Mongo is authoritative for the shared art library. The IndexedDB cache
    // and bundled snapshot keep rendering available before this returns.
    void listSvgAssets().catch(() => undefined);
    // The published Rebus Rush puzzles, kept on the device so the game plays offline. Its own small chunk.
    void import("./rebus/bankStore").then((m) => m.refreshBank()).catch(() => undefined);
    // The next 30 days of Word Guess, kept on the device so the daily word plays offline.
    void import("./puzzles/store").then((m) => m.refreshDaily()).catch(() => undefined);
    // What this family's plan covers. Read here, beside the switchboard, so a
    // screen never has to fetch it before it can decide what to draw.
    void Billing.refresh();
    // Who Koda can be. Beside the plan for the same reason: a screen naming the
    // child's teacher should never have to fetch before it can draw.
    void Personas.refresh();
    // The star rule, the streak rule and the coins: one operator's answer for
    // every family, pulled beside the switchboard that works the same way.
    void refreshDeploymentRules();
  }, [
    session?.role,
    session?.familyId,
    session?.platformRole,
    session?.permissions?.join("|"),
  ]);

  const [activeTab, setActiveTab] = useState<TabId>(() => isBillingLink() ? "family-billing" : landingFromAddress()?.tab ?? (arrivedFriendCode() ? "friends" : "home"));
  useEffect(() => {
    if (activeTab !== "game") setGradeView(undefined);
  }, [activeTab]);
  // "Open in Voice Studio" on a text, "Open Translations" on a skill.
  useEffect(() => onStudioLink(setActiveTab), []);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  /** Where Settings should scroll to when it opens — set by the notification setup sheet. */
  const [settingsFocus, setSettingsFocus] = useState<"notifications" | null>(null);
  useEffect(() => {
    if (activeTab !== "settings") setSettingsFocus(null);
  }, [activeTab]);

  /*
   * Which child's record is open, if any.
   *
   * Held here rather than inside the Children page because the Profile page
   * opens it too — a child's card there goes straight to that child's record
   * rather than dropping the reader on a list to find them again.
   */
  const [childReport, setChildReport] = useState<string | null>(() => landedLearner("children"));
  /** Whose friends to open, for a tapped friend request. */
  const [friendsOf, setFriendsOf] = useState<string | null>(() => landedLearner("friends"));
  // Kept while signed out, so signing in still opens the report the link was about.
  useEffect(() => { if (session) clearLandingAddress(); }, [session]);
  /** What a parent tapped on a child's Home card, for the Children page to open. */
  const [childTask, setChildTask] = useState<ChildTask | null>(null);
  const openChildTask = (kind: ChildTask["kind"]) => (learnerId: string) => {
    setActiveTab("children");
    setChildTask({ kind, learnerId });
  };
  /** A notice asked for one part of the Shop (a buddy's share opens Sharing); a new object each tap. */
  /** Where Koda's Home opens (a paw button can ask for the play mat); a new object on each tap. */
  const [homeStart, setHomeStart] = useState<{ spot?: SpotId; fromOutside?: boolean; goal?: string } | null>(null);
  /** The building Koda last came out of in Koda City. */
  const [cityFrom, setCityFrom] = useState<CityPlaceId | undefined>(undefined);
  /** Where the child chose to go when leaving home (Koda walks there first). */
  const [cityTo, setCityTo] = useState<CityPlaceId | undefined>(undefined);
  /** Where the Reading Room was entered from, to come out there again; and whether a book or a rest is on. */
  const [readingFrom, setReadingFrom] = useState<TabId>("home");
  const [readingBusy, setReadingBusy] = useState(false);
  const enterReadingRoom = (from: TabId) => {
    setReadingFrom(from);
    setActiveTab("reading-room");
  };
  const leaveReadingRoom = () => {
    if (readingFrom === "koda-city") {
      setCityFrom("library");
      setCityTo(undefined);
    } else setHomeStart(null);
    setActiveTab(readingFrom);
  };
  /** Where the 3D mall was entered from, and whether the Shop page was opened from inside it. */
  const [mallFrom, setMallFrom] = useState<TabId>("home");
  const [shopFromMall, setShopFromMall] = useState(false);
  const dressAccess = useDressAccess(session?.learnerId ?? "");
  /** The shop's door. The mall sells what Koda wears, so with Dress up switched off it is the Shop page. */
  const enterShop = (from: TabId) => {
    if (!dressAccess || !ShopAPI.current().enabled) return setActiveTab("shop");
    setMallFrom(from);
    setActiveTab("shop-room");
  };
  const leaveMall = (to: TabId = mallFrom) => {
    if (to === "koda-city") {
      setCityFrom("shop");
      setCityTo(undefined);
    } else if (to === "koda-home") setHomeStart(null);
    setActiveTab(to);
  };
  useEffect(() => {
    if (activeTab !== "shop" && activeTab !== "shop-room") setShopFromMall(false);
  }, [activeTab]);
  /** Where a plan step from the room or the City came from (see startWorldStep). */
  const [worldReturn, setWorldReturn] = useState<WorldReturn | null>(null);
  /** SC3-03: the plan step a City lesson came from, shown at its door on the way back. */
  const [cityBack, setCityBack] = useState<{ place: CityPlaceId; step: PlanStep } | null>(null);
  const backToWorld = () => {
    if (!worldReturn) return;
    setWorldReturn(null);
    if (worldReturn.place) {
      setCityFrom(worldReturn.place);
      setCityTo(undefined);
      setCityBack(worldReturn.step ? { place: worldReturn.place, step: worldReturn.step } : null);
    }
    setActiveTab(worldReturn.tab);
  };
  // Leaving Learn any other way (the menu, Home) forgets it.
  const tabBefore = useRef(activeTab);
  useEffect(() => {
    if (tabBefore.current === "game" && activeTab !== "game") setWorldReturn(null);
    tabBefore.current = activeTab;
  }, [activeTab]);
  /* Koda World's full screen ends when the child leaves Koda World (Market, a lesson, Home). */
  useEffect(() => {
    if (activeTab !== "koda-home" && activeTab !== "koda-city" && activeTab !== "reading-room" && activeTab !== "shop-room") exitWorldFullscreen();
  }, [activeTab]);
  useEffect(
    () =>
      onOpenKodaHome((spot) => {
        setHomeStart({ spot });
        setActiveTab("koda-home");
      }),
    [],
  );
  useEffect(() => {
    // Leaving the Children page closes the record behind you: coming back to a
    // tab you left should show the page, not the last thing you drilled into.
    if (activeTab !== "children") setChildReport(null);
  }, [activeTab]);

  /*
   * A tapped notification, landing somewhere.
   *
   * The service worker has always posted the path; nothing listened, so every
   * tap focused Koda and left the reader where they were — a summary about Mia
   * that could not open Mia. `landingFor` translates the path into a tab
   * because Koda's screens are state rather than URLs (see the module).
   *
   * The capability guard below runs straight after and bounces anything this
   * account may not open, so a path can name a screen without being trusted to
   * grant one.
   */
  useEffect(
    () =>
      onNotificationClick(({ tab, learnerId }) => {
        setActiveTab(tab);
        // Set after the tab, because leaving the Children page clears it.
        if (learnerId) (tab === "friends" ? setFriendsOf : setChildReport)(learnerId);
      }),
    [],
  );

  // Active-tab state survives sign-out. Re-check the capability on every
  // account change so a parent cannot inherit an operator's open Menu page.
  useEffect(() => {
    // Not before the permission table has loaded: until then `can()` says no to
    // everything, and a click on Art or Book Studio in the first second after
    // load bounced straight back to Home. The pages themselves stay unrendered
    // until their capability is confirmed, so waiting exposes nothing.
    if (!permissionsKnown) return;
    if (activeTab === "menu" && !canManageMenu) setActiveTab("home");
    if (activeTab === "roles" && !canManageRoles) setActiveTab("home");
    if (activeTab === "children" && !canManageChildren) setActiveTab("home");
    if (activeTab === "family-billing" && session && !canManageBilling) setActiveTab("home");
    if (activeTab === "assets" && !canEditArt) setActiveTab("home");
    if (activeTab === "library-studio" && !canEditArt) setActiveTab("home");
    if (activeTab === "rebus-studio" && !canEditArt) setActiveTab("home");
    if (activeTab === "puzzle-studio" && !canEditArt) setActiveTab("home");
    if (activeTab === "translations" && !canWord) setActiveTab("home");
    if (activeTab === "subjects" && !canRunContent) setActiveTab("home");
    if (activeTab === "trace-studio" && !canTrace) setActiveTab("home");
    if (activeTab === "voice-studio" && !canEditArt) setActiveTab("home");
    if (activeTab === "skills" && !canManageSkills) setActiveTab("home");
    if (activeTab === "koda" && !canOperate) setActiveTab("home");
    if (activeTab === "shop-studio" && !canOperate) setActiveTab("home");
    if (activeTab === "city-events" && !canOperate) setActiveTab("home");
    if (activeTab === "city-studio" && !canEditArt) setActiveTab("home");
    if (activeTab === "music-studio" && !canEditArt) setActiveTab("home");
    if (activeTab === "cleanup" && !canClean) setActiveTab("home");
  }, [
    permissionsKnown,
    activeTab,
    canEditArt,
    canManageChildren,
    canManageBilling,
    canManageMenu,
    canManageRoles,
    canManageSkills,
    canOperate,
    canClean,
    session,
  ]);
  /**
   * Sound and voice come from the family's preferences, not from state here.
   *
   * Both used to live in this component — voice purely in memory, so a reload
   * forgot it — which meant neither could follow a family to a second device.
   * Subscribing instead means a change made on a parent's laptop repaints these
   * switches when it lands.
   */
  useSyncExternalStore(PreferencesAPI.subscribe, PreferencesAPI.version, PreferencesAPI.version);
  const { soundEnabled, voiceEnabled } = PreferencesAPI.current();
  const { notice: systemNotice, allows: systemAllows } = useSystem();
  const [activeLevelNumber, setActiveLevelNumber] = useState<number>(1);
  const lessonStartInFlight = useRef(false);
  const [lessonAccessError, setLessonAccessError] = useState<string | null>(null);
  /**
   * Whether the Learn tab is playing a round or offering the picker.
   *
   * The tab used to mount the activity directly, which only worked while one
   * skill existed: it opened whatever lesson `activeLevelNumber` pointed at and
   * gave a learner no way to reach a second skill.
   */
  const [inRound, setInRound] = useState<boolean>(false);
  // Read once, from the address bar, before anything else has an opinion.
  const [resetToken, setResetToken] = useState<string | null>(resetTokenFromUrl);
  const [verificationToken, setVerificationToken] = useState<string | null>(verificationTokenFromUrl);

  // Whole-app timing is opt-in. Account access stays available to switch profiles.
  const { cap: sessionCap, capReason, dayDone: capSpent, hours: studyHours, outsideHours } = useStudyGate();
  const rules = ChildSettingsAPI.current();
  const opensAt = outsideHours ? nextOpeningHour(rules) : 0;
  const appLimit = Boolean(session?.learnerId && rules.countAppTime);
  const accountTab = activeTab === "profile" || activeTab === "settings";
  const inCity = Boolean(session?.learnerId && activeTab === "koda-city");
  const inReadingRoom = Boolean(session?.learnerId && activeTab === "reading-room");
  const inMall = Boolean(session?.learnerId && activeTab === "shop-room");
  const studying = inRound || race !== null || (activeTab === "game" && (
    (learnCategory === "lessons" && (wordGuessOpen || (rebusOpen && rebusDeep))) ||
    (learnCategory === "books" && libraryBookOpen) ||
    (learnCategory === "trace" && traceDeep)
  ));
  const { closed: appClosed, counting } = screenTimePolicy({
    wholeApp: appLimit, city: inCity || inReadingRoom || inMall, limitReached: capSpent || outsideHours,
    accountOpen: accountTab, profileOpen: profileSheetOpen, studying,
    finishing: inReadingRoom && readingBusy,
  });
  /* "Who's learning today?" is up: nobody is using the app, so no time counts. */
  const choosing = useProfileGate();
  useSessionClock(counting && !choosing);
  useFamilyFaces(session);
  const sharedDevice = useProfiles().length > 1;
  const stopped = useStoppedLearning(
    // Not for staff: a long think in a Studio must not close unsaved work.
    Boolean(session?.familyId) && !choosing && sharedDevice,
    session?.learnerId ? CHILD_IDLE_MS : ADULT_IDLE_MS,
    () => ProfileGate.show(session?.learnerName ?? null),
  );
  /* "Manage profiles" asked for one page of the parent's app; open it now they are in. */
  const insideAs = session && !choosing ? session.deviceId : null;
  useEffect(() => {
    if (!insideAs) return;
    const task = takeProfileTask();
    if (task?.kind === "child") {
      setActiveTab("children");
      setChildTask({ kind: "settings", learnerId: task.learnerId });
    } else if (task?.kind === "add") setSetupOpen(true);
    else if (task) setActiveTab("profile");
  }, [insideAs]);

  const learner = session?.learnerId;
  const thinking = learnCategory === "lessons";
  const musicScene = sceneOf({
    tab: activeTab, closed: !learner || appClosed, room: homeView.room, inRound,
    game: thinking && (race !== null || wordGuessOpen || (rebusOpen && rebusDeep)),
    book: learnCategory === "books" && libraryBookOpen,
    drawing: learnCategory === "trace" && traceDeep,
  });
  const publicCity = inCity && !appClosed && !profileSheetOpen;
  const publicLibrary = inReadingRoom && !appClosed && !profileSheetOpen;
  /** A buddy whose house the child is visiting. */
  const [visiting, setVisiting] = useState<{ id: string; name: string } | null>(null);
  /** In their own house (Koda's Home with the house on), where a buddy may come and knock. Not while they are out visiting. */
  const houseOn = useHouseOn();
  /* My house and Koda City are one 3D world, kept while the child is in either (a friend's house is somewhere else). */
  const oneWorld = Boolean(learner) && houseOn && !visiting && !appClosed && (activeTab === "koda-home" || activeTab === "koda-city" || (activeTab === "home" && homeView.room));
  useEffect(() => { if (oneWorld) KodaCityPage.preload(); }, [oneWorld]);
  const atHouse = Boolean(learner) && houseOn && !visiting && !appClosed && !profileSheetOpen && (activeTab === "koda-home" || (activeTab === "home" && homeView.room));
  /** Where this child sits in the 3D library, so a buddy can come and sit beside them. */
  const [librarySpot, setLibrarySpot] = useState<ReadingPlace | null>(null);
  /** The 3D Shop, and the stand they are at there: the same for a buddy who is shopping too. */
  const publicMall = inMall && !appClosed && !profileSheetOpen;
  const [mallSpot, setMallSpot] = useState<StoreDepartment | null>(null);
  const online = useOnlinePresence(learner, session?.deviceId, publicCity, publicLibrary || publicMall || atHouse);
  const publishPresence = online.publish;
  const [publicVisit, setPublicVisit] = useState<{ learner: string; place: PresencePlace }>();
  const [shopPublic, setShopPublic] = useState(true);
  /* Gone somewhere else: the visit is over, and Home is their own house again. */
  useEffect(() => { if (activeTab !== "koda-home") setVisiting(null); }, [activeTab]);
  const visitFriend = (friend: { id: string; name: string }) => {
    setHomeStart(null);
    setVisiting(friend);
    setActiveTab("koda-home");
  };
  const schoolLobby = activeTab === "game" && learnCategory === "lessons"
    && !selectedLearnSkillId && !learnSubject && !playTogether && !rebusOpen && !studying;
  const learnLobby = activeTab === "game" && !studying && !selectedLearnSkillId && !rebusOpen;
  const publicScreens: Partial<Record<CityPlaceId, boolean>> = {
    school: schoolLobby,
    shop: (activeTab === "shop" && shopPublic) || inMall,
    library: (learnLobby && learnCategory === "books" && !libraryReaderOpen) || (inReadingRoom && !readingBusy),
    art: learnLobby && learnCategory === "trace" && !traceDeep,
    science: learnLobby && learnCategory === "lessons" && learnSubject === "science",
    funpark: learnLobby && learnCategory === "lessons" && playTogether,
    community: activeTab === "friends",
  };
  const publicVisitScreen = publicVisit && publicScreens[publicVisit.place];
  const publicPlace = learner && publicVisit?.learner === learner && publicVisitScreen
    && !appClosed && !profileSheetOpen ? publicVisit.place : undefined;
  useEffect(() => {
    if (publicCity) publishPresence({ state: "idle" });
    else if (publicLibrary) publishPresence({ state: "entered", place: "library", ...(librarySpot ? { spot: librarySpot } : {}) });
    else if (publicMall) publishPresence({ state: "entered", place: "shop", ...(mallSpot ? { spot: mallSpot } : {}) });
    else if (atHouse) publishPresence({ state: "entered", place: "home" });
    else if (publicPlace) publishPresence({ state: "entered", place: publicPlace });
    else publishPresence({ state: "online" });
  }, [learner, publicCity, publicLibrary, librarySpot, publicMall, mallSpot, atHouse, publicPlace, publishPresence]);

  useEffect(() => {
    if (publicVisit && !publicPlace) setPublicVisit(undefined);
  }, [publicVisit, publicPlace]);
  // Someone signed in who opens an invitation link goes straight to the join screen for that room.
  useEffect(() => {
    if (!session || !roomCode) return;
    setActiveTab("game");
    setLearnCategory("lessons");
    setRebusOpen(true);
  }, [session, roomCode, setLearnCategory]);
  // The same for a lesson race's link, or a race this tab was already in.
  const raceArrival = race?.code ?? (race?.resume ? "resume" : undefined);
  useEffect(() => {
    if (!session || !raceArrival) return;
    setActiveTab("game");
    setLearnCategory("lessons");
  }, [session, raceArrival, setLearnCategory]);

  /*
   * A race begun before the minutes ran out is finished, as a lesson round is:
   * leaving friends mid-race would spoil it for them too. Noted when the race
   * opens, so the limit still stops a new one.
   */
  const raceOpenedInTime = useRef<boolean>(false);
  const raceKey = race ? `${race.code ?? ""}|${race.resume ? 1 : 0}` : null;
  useEffect(() => {
    raceOpenedInTime.current = raceKey !== null && !studyGateNow().closed;
  }, [raceKey]);
  const dayDone = capSpent && !(race !== null && raceOpenedInTime.current && !outsideHours);
  /*
   * Whether Read and Write close too. They used to stay open after the cap, and
   * that is where the time went. A book or a picture already open is finished
   * first, as a lesson round is: the screen changes when the child steps out.
   */
  const learnClosed =
    (outsideHours || dayDone) &&
    !(learnCategory === "books" && libraryReaderOpen) &&
    !(learnCategory === "trace" && tracePlaying);

  /**
   * Open a lesson, unless today's time is gone or Koda is shut for the night.
   *
   * The one door into a round, so both of a grown-up's limits are checked once
   * here rather than at each button that starts one. Checked on the way *in* and
   * never mid-round: a child two questions from finishing should finish, which
   * means a capped day can overrun by one round's length and so can a bedtime.
   * That is the humane reading and it is deliberate.
   */
  const startLesson = async (levelNumber: number) => {
    if (lessonStartInFlight.current) return;
    const requestingLearner = currentLearnerId();
    setLessonAccessError(null);
    /*
     * A lesson the plan does not cover is explained rather than opened.
     *
     * Here, with the study cap, because this is the one door — a padlock drawn
     * on the learning path is a hint, and a hint is all it can be while every
     * other way in (Home's band, a resume card, a deep link) exists. Asked
     * before the cap, and before the tab changes, so a child who cannot open it
     * is not first dropped onto an empty game screen.
     */
    const lesson = getLessonByLevel(levelNumber, viewer);

    /* A cached paid entitlement makes the path responsive and keeps it useful
     * offline, but an online start is authorized again by the API. The server
     * resolves the lesson tier itself and checks the effective subscription,
     * including cancellation and expiry; the browser's label grants nothing. */
    if (lesson) {
      lessonStartInFlight.current = true;
      try {
        await authorizeLesson(lesson.skillId, lesson.id);
      } catch (error) {
        if (error instanceof ApiError && error.status === 402) {
          await Billing.refresh();
          requireFeature(PREMIUM_FEATURE, () => {});
          return;
        }
        if (error instanceof ApiError && error.isOffline && premiumLocked(lesson)) {
          /* Offline cannot re-check an expired grant. Free accounts still get
           * the useful plan explanation; a cached paid grant is the explicit
           * offline licence and continues below. */
          requireFeature(PREMIUM_FEATURE, () => {});
          return;
        }
        const mayUseOffline =
          error instanceof ApiError &&
          error.isOffline &&
          (!isPremiumLesson(lesson) || Billing.has(PREMIUM_FEATURE));
        if (!mayUseOffline) {
          setLessonAccessError(
            error instanceof Error ? error.message : "Could not verify access to this lesson.",
          );
          return;
        }
      } finally {
        lessonStartInFlight.current = false;
      }
    }

    // A profile can change while the access check is in flight.
    if (requestingLearner !== currentLearnerId()) return;
    setActiveTab("game");
    setLearnCategory("lessons");
    // Read now rather than from the render that drew the button: `outsideHours`
    // turns over on the wall clock, so a child who has been sitting on the picker
    // since 19:59 is holding a render that said "open".
    if (studyGateNow().closed) {
      setInRound(false);
      return;
    }
    setActiveLevelNumber(levelNumber);
    setInRound(true);
  };
  const [selectedLearnSkillGrade, setSelectedLearnSkillGrade] = useState<LearningGrade | null>(null);
  /* Opening one skill, book or the picture puzzles, from Home, Friends or Koda's news in the 3D places. */
  const openSkill = (skillId: string) => {
    setRebusOpen(false);
    setWordGuessOpen(false);
    setSelectedLearnSkillGrade(null);
    setSelectedLearnSkillId(skillId);
    setInRound(false);
    setLearnCategory("lessons");
    setActiveTab("game");
  };
  const openBook = (bookId: string) => {
    setInRound(false);
    setLearnCategory("books");
    setLearnTarget({ bookId });
    setActiveTab("game");
  };
  const openRebus = () => {
    setInRound(false);
    setLearnCategory("lessons");
    setRebusOpen(true);
    setActiveTab("game");
  };
  const newsOpeners = { onOpenSkill: openSkill, onOpenBook: openBook, onOpenRebus: openRebus };
  const viewer = useAudienceViewer();
  const lessonTitle = (ref: string) => wholeCourse().find(l => `${l.skillId}/${l.id}` === ref)?.title;
  const [completedGameLevels, setCompletedGameLevels] =
    useState<Record<number, number>>(loadCompletedLevels);

  const [userProgress, setUserProgress] = useState<UserProgress>(loadProgress);
  // The record says what the run reached; this says what it reads as today, so
  // a round opened the morning after a missed day does not show a live streak.
  const streak = useStreak(userProgress);
  // Kept on this device, so a round played yesterday is still there today.
  useEffect(() => {
    saveProgress(userProgress);
  }, [userProgress]);

  useEffect(() => {
    saveCompletedLevels(completedGameLevels);
  }, [completedGameLevels]);

  /* A finished book, trace, drawing or Rebus round counts towards the streak
     and today's goal, once, the same as a finished lesson. */
  useEffect(() => ActivityDone.subscribe(() => setUserProgress((prev) => recordPractice(prev))), []);

  /*
   * Whose record is on screen follows who is signed in.
   *
   * The progress and levels held here are read once at mount, which was right
   * while a device had exactly one record. It has one per learner now, so a
   * child signing in after their sibling — or on a second device, where their
   * record arrives from sync a moment after the sign-in that asked for it —
   * has to be re-read rather than left with whatever was loaded first.
   */
  const signedInLearner = session?.learnerId ?? null;
  /*
   * Whose record `userProgress` holds. Set in the same update as the record, so
   * on the render where the session has already switched learner but the new
   * record has not been read yet, the two disagree — and nothing is published
   * under the new learner with the old one's stars. The server keeps the best
   * run it has ever been sent, so one such write would stay on that child's
   * profile for good.
   */
  const [progressOwner, setProgressOwner] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const adopt = () => {
      setUserProgress(loadProgress());
      setCompletedGameLevels(loadCompletedLevels());
      setProgressOwner(signedInLearner);
    };
    adopt();
    /* The same learner's record changing underneath: merged, not replaced. A
       pull can land between a round finishing and that result being written
       down, and replacing would drop the lesson just finished. Switching
       learner (above) still replaces, so one child never inherits another's. */
    return subscribeLearnerRecord(() => {
      setUserProgress(loadProgress());
      setCompletedGameLevels((held) => bestStars(held, loadCompletedLevels()) as Record<number, number>);
    });
  }, [signedInLearner]);

  /*
   * The learner's own profile reads a stored row, not this device's memory, so
   * every figure it prints has to be written there — otherwise a child with a
   * live streak and real stars on Home opens their profile to the seeded sample
   * and a label saying so.
   *
   * Only for a reading that is actually a learner's: an adult's row carries
   * children and permissions, and must not be overwritten with the progress of
   * whichever child last used the tablet.
   */
  /** A row on the child's Activities page, opened again: the book, the lesson, or Koda's own game it came from. */
  const openFromJournal = (target: JournalTarget) => {
    setInRound(false);
    setRebusOpen(false);
    setWordGuessOpen(false);
    setLearnSubject(null);
    if (target.kind === "book") {
      setLearnCategory("books");
      setLearnTarget({ bookId: target.bookId });
      setActiveTab("game");
      return;
    }
    const { skillId, lessonId } = target;
    setLearnCategory("lessons");
    if (skillId === "koda-word-guess") setWordGuessOpen(true);
    else if (skillId === "koda-rebus") setRebusOpen(true);
    else if (skillId === "koda-trace") setLearnCategory("trace");
    else {
      const lesson = getCourseLessons(viewer).find((l) => l.skillId === skillId && l.id === lessonId);
      if (lesson) {
        void startLesson(lesson.levelNumber);
        return;
      }
      // Not in this child's course (another grade, or a skill's own page): the skill's lessons.
      setSelectedLearnSkillGrade(null);
      setSelectedLearnSkillId(skillId);
    }
    setActiveTab("game");
  };

  const isLearnerReading = Boolean(
    session && (session.learnerId || session.role === "child" || session.role === "student"),
  );
  const starsEarned = Object.values(completedGameLevels).reduce((total, stars) => total + stars, 0);
  const lessonsMastered = Object.values(completedGameLevels).filter((stars) => stars > 0).length;
  const availableLessons = getCourseLessons(viewer);
  const lessonsAvailable = availableLessons.length;
  const cityLesson = online.enabled && (
    availableLessons.find((lesson) => SKILLS.find((skill) => skill.manifest.id === lesson.skillId)?.manifest.grade === (preferredGrade ?? learningGradeForAge(viewer.age))
      && !completedGameLevels[lesson.levelNumber] && !premiumLocked(lesson))
    ?? availableLessons.find((lesson) => !completedGameLevels[lesson.levelNumber] && !premiumLocked(lesson))
    ?? availableLessons.find((lesson) => !premiumLocked(lesson))
  );
  const progressIsTheirs = progressOwner === signedInLearner;
  // The child's streak freezes (bought in the shop) carry their flame over a missed day.
  useEffect(() => signedInLearner ? installStarter(signedInLearner) : undefined, [signedInLearner]);
  useEffect(() => (signedInLearner ? installFreezeBank(signedInLearner) : undefined), [signedInLearner]);
  // Coin prizes for a streak reaching 3, 7 or 30. Only for
  // the signed-in child's own record, the same guard as publishing figures.
  useEffect(() => {
    if (!isLearnerReading || !progressIsTheirs || !signedInLearner) return;
    earnStreakPrize(signedInLearner, streak.days, streak.countedToday, periodKey(new Date(), streak.config, streak.cadence));
  }, [isLearnerReading, progressIsTheirs, signedInLearner, streak.days, streak.countedToday, streak.config, streak.cadence]);
  useEffect(() => {
    if (!isLearnerReading || !progressIsTheirs) return;
    void publishLearnerFigures({
      // The streak as the rule reads it today, not the number the record
      // reached — a run that lapsed overnight must not be written back as live.
      dayStreak: streak.days,
      longestStreak: userProgress.longestStreak,
      starsEarned,
      lessonsMastered,
      lessonsAvailable,
      dailyGoal: userProgress.dailyGoal,
      dailySolved: streak.solvedToday,
    });
  }, [
    isLearnerReading,
    progressIsTheirs,
    streak.days,
    userProgress.longestStreak,
    streak.solvedToday,
    userProgress.dailyGoal,
    starsEarned,
    lessonsMastered,
    lessonsAvailable,
  ]);

  // The lesson at this position decides which skill runs. Hardcoding
  // "counting/quest" here worked while counting was the only skill and sent
  // every other skill's lessons into the counting game the moment a second one
  // registered — the course already knows the answer, so ask it.
  const activeLesson = getLessonByLevel(activeLevelNumber, viewer);
  /* The same lesson in 3D (Counting → Counting Adventure), when it is built and visible. */
  const activeTwin = activeLesson ? visualTwin(activeLesson, getCourseLessons(viewer)) : undefined;
  /*
   * Where the round sits, and what follows it — both read off the lesson's own
   * path rather than off the skill as a whole.
   *
   * The teaching and the practice halves are two different offers (see
   * `resumeLesson`), so a course of fifteen lessons with five practice rounds
   * is not "lesson 15 of 20": that number told a child who had just finished
   * everything that five lessons were still ahead of them, and then handed
   * them a screen with no next step. Fifteen of fifteen is the truth, and it
   * is the sentence that lets the end read as an ending.
   */
  const activePosition = activeLesson ? pathPosition(activeLesson, viewer) : undefined;
  const followingLesson = activeLesson ? nextSkillLesson(activeLesson, viewer) : undefined;
  /*
   * The last teaching lesson leads to practice — offered, never assumed.
   *
   * Only when the path has actually run out, and marked `practice` so the round
   * can say what it is: "Try a practice round", under a headline that says the
   * course is finished. Without this the final lesson's only exit was a button
   * back to a list the child had just completed, which is the "no end" they
   * reported.
   */
  /* The grade is finished, so the next grade's course is what comes next. Its practice stays on the path. */
  const nextCourse = activeLesson && !followingLesson
    ? nextCourseLesson(activeLesson.skillId, completedGameLevels, viewer, activeLesson.levelNumber)
    : undefined;
  const practiceOffer =
    activeLesson && !followingLesson && !nextCourse && !isPracticeLesson(activeLesson)
      ? practiceInvitation(activeLesson.skillId, completedGameLevels, viewer)
      : undefined;

  // A grown-up switching "Play with others" redraws the Play together row at once.
  useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  /** Whether a skill's lessons can be raced here; see `group/raceable.ts`. */
  const canRace = (skillId: string): boolean => skillCanRace(skillId, { signedIn: Boolean(session), allowed: systemAllows("group.skills") });
  /** Games with something for this child to play together. */
  const playableTogether = () => [
    ...SKILLS.map((skill) => skill.manifest.id).filter((id) => canRace(id) && getSkillLessons(id, viewer).length > 0),
    ...(rebusTogether() ? [REBUS] : []),
  ];
  /** This child's own next lesson of a skill, as a game to play together. The server makes it easier for a younger friend. */
  const gameOf = (skillId: string): Game | null => {
    const language = currentLanguage() === "km" ? "km" : "en";
    if (skillId === REBUS) return { skill: REBUS, lesson: "mixed", language };
    const lessons = getSkillLessons(skillId, viewer);
    const next = resumeLesson(lessonsInGrade(lessons, session?.learnerBirthYear == null ? null : viewer.age, preferredGrade), completedGameLevels, viewer) ?? lessons[0];
    return next ? { skill: skillId, lesson: next.id, language } : null;
  };
  /** Play together's own screen, clear of whatever else Discovery had open. */
  const openPlayTogether = (start: { friend?: string; skill?: string } = {}) => {
    setInRound(false);
    setLearnCategory("lessons");
    setSelectedLearnSkillId(null);
    setLearnSubject(null);
    setRebusOpen(false);
    setRebusStart(null);
    setWordGuessOpen(false);
    // A room screen left open is closed: not a half-typed code.
    if (!loadRaceSeat()) setRace(null);
    setPlayStart(start);
    setPlayTogether(true);
    setActiveTab("game");
  };
  /** A seat in a game, however it was got: to the game, and afterwards back to Play together. */
  const sitAtGame = (seat: Seat<SkillRoomView>) => {
    saveRaceSeat({ code: seat.room.code, token: seat.playerToken });
    openPlayTogether();
    setRace({ resume: true });
  };

  /** What the learning log files a round's events under, for any lesson in the course. */
  const lessonContextOf = (lesson: ResolvedLesson) => {
    if (!lesson.conceptKey) return undefined;
    const position = lesson.ref === activeLesson?.ref ? activePosition : pathPosition(lesson, viewer);
    return {
      skillId: lesson.skillId,
      lessonId: lesson.id,
      conceptKey: lesson.conceptKey,
      standards: lesson.standards,
      ageBand: lesson.ageBand,
      title: lesson.title,
      concept: lesson.concept,
      lessonNumber: position?.number ?? skillLessonNumber(lesson, viewer),
      totalLessons: position?.total,
      // Which kind of round this is, decided once by the course: the
      // chrome reads it to stop repeating the word, and every event
      // carries it so speed can be read off practice alone.
      practice: isPracticeLesson(lesson),
    };
  };
  /**
   * A plan step started in the room or the City closes back there (the room,
   * or the City at the door it was chosen at), not on Learn's list: the child
   * walked somewhere to study and should come out where they went in.
   */
  const startWorldStep = (step: PlanStep, back?: WorldReturn) => {
    const target = worldStepTarget(step, viewer);
    if (!target) return;
    setWorldReturn(back ?? null);
    setInRound(false);
    if (target.kind === "lesson") {
      void startLesson(target.levelNumber);
      return;
    }
    if (target.kind === "puzzle") {
      setLearnCategory("lessons");
      setRebusOpen(false);
      setPlayTogether(false);
      setWordGuessOpen(true);
    } else {
      setLearnCategory(target.kind);
      setLearnTarget(target.kind === "books" ? { bookId: target.bookId } : { collectionId: target.collectionId });
    }
    setActiveTab("game");
  };

  const hostSnapshot = {
    ...userProgress,
    streakDays: streak.days,
    streakCadence: streak.cadence,
    dailySolved: streak.solvedToday,
    lessonStars: lessonStarsByRef(completedGameLevels, getCourseLessons(viewer)),
  };
  const recordRound = (result: { levelNumber: number; stars: number }) => {
    setUserProgress((prev) => ({
      ...recordPractice(prev),
      problemsSolved: prev.problemsSolved + 1,
    }));
    setCompletedGameLevels((prev) => ({
      ...prev,
      // Best ever, not most recent: a level's stars are what the learner has
      // shown they can do, so replaying it and having an off day must never
      // take a star away. Counting already kept the maximum internally; the
      // app's copy — the one the Learn page reads — did not.
      [result.levelNumber]: Math.max(prev[result.levelNumber] ?? 0, result.stars),
    }));
  };

  const lessonHost = (
    <SkillHost
      key={activeLesson?.ref ?? activeLevelNumber}
      activityRef={activeLesson?.activity ?? "counting/quest"}
      params={{ level: activeLevelNumber, ...(activeLesson?.params ?? {}) }}
      level={activeLevelNumber}
      lesson={
        // Without this the learning log is a silent no-op — the SDK refuses to
        // record events it cannot attribute to a concept.
        activeLesson ? lessonContextOf(activeLesson) : undefined
      }
      snapshot={hostSnapshot}
      onExit={() => {
        setInRound(false);
        backToWorld();
      }}
      // Between questions, the round asks whether a limit closed play.
      timeUp={() => studyGateNow().closed}
      /* The other door off the round-complete screen. `onExit` goes back to
         the lesson list this round was opened from; a child who has finished
         for the day wants the dashboard, and before this the only way there
         was the sidebar behind a modal that covers it. */
      onGoHome={() => {
        setInRound(false);
        setActiveTab("home");
      }}
      nextLesson={
        followingLesson
          ? {
              levelNumber: followingLesson.levelNumber,
              lessonNumber: pathPosition(followingLesson, viewer).number,
            }
          : nextCourse
            ? {
                levelNumber: nextCourse.levelNumber,
                lessonNumber: pathPosition(nextCourse, viewer).number,
                label: translate("round.nextCourse", { course: courseTitle(translate, nextCourse.skillId) }),
              }
          : practiceOffer
            ? {
                levelNumber: practiceOffer.levelNumber,
                lessonNumber: pathPosition(practiceOffer, viewer).number,
                practice: true,
              }
            : undefined
      }
      pathComplete={!followingLesson}
      onStartLesson={(levelNumber) => void startLesson(levelNumber)}
      threeD={activeTwin ? { levelNumber: activeTwin.levelNumber } : undefined}
      onComplete={recordRound}
    />
  );

  /*
   * A lesson race's round: the same skill round as above, for the room's
   * lesson, with the room's seed and an observer. Rewards and the learning
   * record are the solo round's own — winning adds nothing.
   */
  const renderRaceRound: RaceRoomProps["renderRound"] = (room, round) => {
    const { skill: skillId, lesson: lessonId } = room.settings;
    // The joiner's own path first (their level numbers); any visible copy otherwise,
    // so a friend a year younger can still play the host's lesson.
    const lesson =
      getSkillLessons(skillId, viewer).find((l) => l.id === lessonId) ?? getSkillLessons(skillId).find((l) => l.id === lessonId);
    if (!lesson) return null;
    return (
      <SkillHost
        key={round.seed}
        activityRef={lesson.activity}
        params={{ level: lesson.levelNumber, ...(lesson.params ?? {}) }}
        level={lesson.levelNumber}
        lesson={lessonContextOf(lesson)}
        snapshot={hostSnapshot}
        race={{ seed: round.seed, observer: round.observer }}
        onExit={round.onClose}
        // A race is one round: no "next lesson" off its end card, only back to the race.
        nextLesson={undefined}
        pathComplete={false}
        onComplete={recordRound}
      />
    );
  };

  /**
   * Sign-in is required to reach the app.
   *
   * Worth knowing what this costs: the session lives in `localStorage`, so a
   * device that has signed in once still plays with no connection — but a
   * device that never has cannot get past this screen, which is the one place
   * Koda now needs a network. Removing the gate is deleting these four lines.
   */
  /*
   * A reset link stands in front of the gate, not behind it.
   *
   * Somebody arriving on one cannot sign in — that is the whole reason they are
   * here — so showing them the sign-in screen would be a closed door with the
   * key taped to the other side. Read once at mount: the token is on the URL,
   * and the screen clears it as soon as it has been spent.
   */
  /* The Privacy Policy and Terms: public pages, signed in or not, because
     Google's sign-in screen links to them and a parent reads them before
     making an account. Read from the path on every render; there is no router. */
  const legalKind = legalKindOf(window.location.pathname);
  if (legalKind) {
    return (
      <Deferred label="Koda">
        <LegalPage kind={legalKind} />
      </Deferred>
    );
  }

  if (verificationToken) {
    return (
      <VerifyEmailScreen
        token={verificationToken}
        onDone={() => setVerificationToken(null)}
      />
    );
  }

  if (resetToken) {
    return <ResetPasswordScreen token={resetToken} onDone={() => setResetToken(null)} />;
  }

  // A friend with an invitation link and no account joins as a guest, in front of the sign-in gate.
  if (!session && roomCode && !guestSignIn) {
    return (
      <Deferred label="Loading Rebus Rush">
        <GuestRoomScreen code={roomCode} onSignIn={() => setGuestSignIn(true)} />
      </Deferred>
    );
  }

  if (!session) return <WelcomeScreen initialEntry={firstEntry()} />;
  if (choosing) return <WhoIsLearning />;

  /*
   * A round takes the whole screen.
   *
   * The rail was left up mid-lesson so it stayed reachable — but what it shows a
   * five-year-old counting crowns is Users, Roles, Devices and the art library.
   * The round's own top bar already carries an exit, so nothing is lost by
   * standing the shell down, and what is gained is that the activity is the only
   * thing on screen.
  */
  const inLesson = activeTab === "game" && inRound;
  const inBooks = activeTab === "game" && !inRound && learnCategory === "books";
  const tracePlayingHere = activeTab === "game" && !inRound && learnCategory === "trace" && tracePlaying;
  // Every learner — a child on a family device or a student with their own sign-in.
  const childLayout = session.role === "child" || session.role === "student";
  const kodaOnHome = childLayout && activeTab === "home";
  const meetingOpen = firstMeeting && kodaOnHome && !appClosed && !ageOpen && !setupOpen &&
    !profileSheetOpen && !roomCode && !raceArrival && systemAllows("ui.kodaMascot");
  const showKoda = !appClosed && systemAllows("ui.kodaMascot") && !inLesson && race === null && !(activeTab === "game" && wordGuessOpen) && !tracePlayingHere
    && Boolean(session.learnerId);
  const kodaLauncher = showKoda ? (
    <KodaFab
      childLayout={childLayout}
      inHomeBanner={kodaOnHome}
      plainView={!homeView.room}
      onOpen={() => {
        // No panel opens by itself: the first thing to press there is Today's plan, not a dance.
        setHomeStart(null);
        setActiveTab("koda-home");
      }}
    />
  ) : null;

  return (
    <>
    <LearningMusic learner={learner ?? null} scene={musicScene} />
    <MainLayout
      className={childLayout ? "child-shell" : undefined}
      // Only a running round wants the full width; the picker is a normal page.
      contained={!inLesson}
      hideMobileChrome={inBooks && libraryReaderOpen}
      hideMobileTabBar={(inBooks && libraryBookOpen && !learnClosed) || (tracePlayingHere && !learnClosed) || (activeTab === "game" && !inRound && learnCategory === "lessons" && ((rebusOpen && rebusDeep) || wordGuessOpen || race !== null) && !outsideHours && !dayDone)}
      /* Two shells, each hiding itself at the width that is not its own — the
         rail from `rail:` up, the toolbar and tab bar below it. A round stands
         both of them down: what a rail shows a five-year-old counting crowns is
         Users, Roles, Devices and the art library, and the round's own top bar
         already carries the way out. */
      sidebar={
        inLesson ? null : (
          <SidebarNav
            childLayout={childLayout}
            activeTab={activeTab}
            onSelectTab={(tab) => setActiveTab(tab)}
            autoCollapse={activeTab === "home" && homeView.room}
          />
        )
      }
      nav={
        inLesson ? null : (
          <AppNav
            childLayout={childLayout}
            activeTab={activeTab}
            onSelectTab={(tab) => setActiveTab(tab)}
            userProgress={userProgress}
            onOpenProfile={() => setProfileSheetOpen(true)}
          />
        )
      }
    >
      <>
        {/* The operator's message to everybody, when there is one. Above the
            tabs on purpose: it is the one thing that is not about the page. */}
        {systemNotice && (
          <div className="mb-4">
            <p className={themeSystem.flash("warning")}>
              <Megaphone className="w-4 h-4 inline mr-1.5" />
              {systemNotice}
            </p>
          </div>
        )}

        {lessonAccessError && (
          <div className="mb-4">
            <p className={themeSystem.flash("error")}>{lessonAccessError}</p>
          </div>
        )}

        {appClosed && !accountTab && activeTab !== "game" ? (
          outsideHours && studyHours
            ? <KodaAsleepScreen opensAt={opensAt} />
            : sessionCap !== null && <DayDoneScreen cap={sessionCap} reason={capReason ?? "parent"} />
        ) : <>
        {/* TAB 1: THE ACTIVE LESSON'S SKILL — inside the shell, so the sidebar stays
            reachable mid-lesson. contained={false} lets it use the full width. */}
        {activeTab === "game" &&
          (inRound ? (
            <RoundRewardSlot.Provider value={session.learnerId && childLayout && systemAllows("ui.kodaMascot") ? (
              <LessonRoomReward learner={session.learnerId} onVisit={goal => {
                if (studyGateNow().closed || currentLearnerId() !== session.learnerId) return;
                setInRound(false);
                setHomeStart(goal ? { goal } : { spot: "play" });
                setActiveTab("koda-home");
              }} onHouse={() => {
                setInRound(false);
                setHomeStart(null);
                setActiveTab("koda-home");
              }} />
            ) : null}>
              <RoundNextSlot.Provider value={session.learnerId && childLayout && activeLesson ? {
                exitLabel: worldReturn ? translate("round.backToPlace", { place: translate(worldReturn.place ? "world.city.title" : "world.home.kodaRoom") }) : undefined,
                card: ({ onNext, fallback }) => (
                  <PlayNext
                    played={activeLesson}
                    next={followingLesson ?? nextCourse ?? practiceOffer}
                    note={followingLesson ? undefined : nextCourse ? translate("round.nextCourse", { course: courseTitle(translate, nextCourse.skillId) }) : practiceOffer ? translate("round.tryPractice") : undefined}
                    completedLevels={completedGameLevels}
                    viewer={viewer}
                    onNext={onNext}
                    /* Studying from the City or the room: the way back there is kept. */
                    onStep={(step) => startWorldStep(step, worldReturn ? { ...worldReturn, step } : undefined)}
                    fallback={fallback}
                  />
                ),
              } : null}>
                {lessonHost}
              </RoundNextSlot.Provider>
            </RoundRewardSlot.Provider>
          ) : (
            /* Learn: Think, Read and Write behind one switcher. The
               day's cap and study hours stand in for the lesson picker only —
               reading and tracing stay open, as they were as their own tabs. */
            <LearnHub
              childLayout={childLayout}
              value={learnCategory}
              onChange={(next) => startCategorySwitch(() => setLearnCategory(next))}
              pick={pickOf({ category: learnCategory, subject: learnSubject, game: playTogether ? "together" : wordGuessOpen ? "word" : rebusOpen ? "rebus" : null })}
              onPick={(next) => {
                setSelectedLearnSkillId(null);
                setRebusOpen(false);
                setRebusStart(null);
                setWordGuessOpen(false);
                setPlayStart({});
                setPlayTogether(next === "game:together");
                // A game is inside Games, so leaving one comes back there.
                setLearnSubject(next.startsWith("subject:") ? next.slice("subject:".length) : next.startsWith("game:") ? GAMES : null);
                if (next === "game:word") setWordGuessOpen(true);
                if (next === "game:rebus") setRebusOpen(true);
                const category = next === "books" || next === "trace" ? next : "lessons";
                if (category !== learnCategory) startCategorySwitch(() => setLearnCategory(category));
              }}
              pending={switchingCategory}
              immersed={
                learnCategory === "lessons"
                  ? race !== null && !outsideHours && !dayDone
                    ? true
                    : (rebusOpen || wordGuessOpen || playTogether) && !outsideHours && !dayDone
                    ? /* Like Math: Discovery's title and chips stay over a place's first screen,
                         and step aside only inside a round or a letter. Word Guess opens on its word: it is all round. */
                      rebusOpen ? rebusDeep : wordGuessOpen
                    : Boolean(selectedLearnSkillId) && !outsideHours && !dayDone
                  : learnCategory === "books"
                    ? libraryBookOpen && !learnClosed
                    : traceDeep && !learnClosed
              }
            >
              {learnClosed && outsideHours && studyHours !== null ? (
                /* Both reasons can be true at nine at night, and this one goes first
                   because it names a time: "Koda wakes up at 7 AM" is something a
                   five-year-old can act on, where "that's it for today" leaves them
                   to work out when today ends. The cap will have reset by then
                   anyway, so nothing is hidden by saying this instead. */
                <KodaAsleepScreen opensAt={opensAt} onGoHome={() => setActiveTab("home")} />
              ) : learnClosed && dayDone && sessionCap !== null ? (
                /* Stands in for the picker, the shelf and the trace page rather
                   than sitting beside them: a door a child can still tap is a door
                   they will keep tapping. */
                <DayDoneScreen cap={sessionCap} reason={capReason ?? "parent"} onOpenPlans={canManageBilling ? () => setActiveTab("family-billing") : undefined} onGoHome={() => setActiveTab("home")} />
              ) : learnCategory === "books" ? (
                <LibraryPage
                  embedded
                  openBookId={learnTarget?.bookId}
                  onOpened={() => setLearnTarget(null)}
                  onReaderChange={setLibraryReaderOpen}
                  onBookChange={setLibraryBookOpen}
                />
              ) : learnCategory === "trace" ? (
                <TracePage
                  embedded
                  openCollectionId={learnTarget?.collectionId}
                  onOpened={() => setLearnTarget(null)}
                  canCreate={canTrace}
                  onDeepChange={setTraceDeep}
                  onPlayingChange={setTracePlaying}
                  onGoHome={() => setActiveTab("home")}
                />
              ) : outsideHours && studyHours !== null ? (
                <KodaAsleepScreen opensAt={opensAt} onGoHome={() => setActiveTab("home")} />
              ) : dayDone && sessionCap !== null ? (
                <DayDoneScreen cap={sessionCap} reason={capReason ?? "parent"} onOpenPlans={canManageBilling ? () => setActiveTab("family-billing") : undefined} onGoHome={() => setActiveTab("home")} />
              ) : race && session ? (
                <RacePage
                  userToken={session.accessToken}
                  key={race.code ?? "seat"}
                  initialCode={race.code ?? null}
                  renderRound={renderRaceRound}
                  games={playableTogether()}
                  gameOf={gameOf}
                  onExit={() => {
                    clearRaceFromUrl();
                    setRace(null);
                  }}
                  onRebusRoom={(code) => {
                    clearRaceFromUrl();
                    setRace(null);
                    setRoomCode(code);
                    setRebusOpen(true);
                  }}
                />
              ) : wordGuessOpen ? (
                <WordGuessPage
                  onExit={() => {
                    setWordGuessOpen(false);
                    backToWorld();
                  }}
                />
              ) : rebusOpen ? (
                <RebusPage
                  joinCode={roomCode}
                  start={rebusStart}
                  onJoinCodeUsed={() => {
                    clearRoomFromUrl();
                    setRoomCode(null);
                  }}
                  onDeepChange={setRebusDeep}
                  onLessonRoom={(code) => {
                    clearRoomFromUrl();
                    setRoomCode(null);
                    setRebusOpen(false);
                    setRace({ code });
                  }}
                  onExit={() => {
                    setRebusOpen(false);
                    setRebusStart(null);
                  }}
                  embedded
                />
              ) : playTogether ? (
                <PlayTogetherPage
                  online={Boolean(session) && childMayPlayWithOthers()}
                  learnerId={session.learnerId ?? null}
                  presence={online}
                  myAge={myAgePlay()}
                  rebus={systemAllows("rebus.enabled")}
                  skillIds={playableTogether()}
                  gameOf={gameOf}
                  startFriend={playStart.friend}
                  startSkill={playStart.skill}
                  onSeat={sitAtGame}
                  onCode={() => setRace({})}
                  onHostRebus={() => {
                    setRebusStart("group-host");
                    setRebusOpen(true);
                  }}
                  onOnePhone={() => {
                    setRebusStart("turns");
                    setRebusOpen(true);
                  }}
                />
              ) : selectedLearnSkillId ? (
                <LearnPage
                  key={selectedLearnSkillId}
                  skillId={selectedLearnSkillId}
                  initialGrade={selectedLearnSkillGrade}
                  preferredGrade={preferredGrade}
                  learnerAge={session.learnerBirthYear == null ? null : viewer.age}
                  completedLevels={completedGameLevels}
                  onBack={() => setSelectedLearnSkillId(null)}
                  onStartLesson={startLesson}
                  onPlayTogether={canRace(selectedLearnSkillId) ? () => openPlayTogether({ skill: selectedLearnSkillId }) : undefined}
                />
              ) : (
                <SkillCatalogPage
                  subject={learnSubject}
                  category={learnCourseUnit}
                  onCategory={setLearnCourseUnit}
                  onStartLesson={(levelNumber) => void startLesson(levelNumber)}
                  completedLevels={completedGameLevels}
                  grade={browseGrade}
                  suggestedGrade={suggestedGrade}
                  preferredGrade={preferredGrade}
                  onSaveGrade={session.learnerId ? (grade) => {
                    saveLearningGrade(session.learnerId!, grade);
                    setGradeView(undefined);
                  } : undefined}
                  onGradeChange={(grade) => setGradeView({ learnerId: gradeViewerId, grade })}
                  onSelectSkill={(skillId, grade) => {
                    setSelectedLearnSkillGrade(grade);
                    setSelectedLearnSkillId(skillId);
                  }}
                />
              )}
            </LearnHub>
          ))}

        {/* TAB 0: CREATIVE LEARNING PATHWAY HOME HUB */}
          {activeTab === "home" && !homeView.room && (
            <Home
              childLayout={childLayout}
              mascot={kodaOnHome ? kodaLauncher : null}
              onOpenCity={kodaOnHome && showKoda && homeView.webgl ? () => {
                setCityFrom("home");
                setCityTo(undefined);
                setActiveTab("koda-city");
              } : undefined}
              userProgress={userProgress}
              completedLevels={completedGameLevels}
              onStartLesson={startLesson}
              onOpenSkill={openSkill}
              onBrowseSkills={(grade) => {
                if (grade !== undefined) {
                  setLearnSubject(null);
                  setGradeView({ learnerId: gradeViewerId, grade });
                }
                setSelectedLearnSkillId(null);
                setInRound(false);
                setLearnCategory("lessons");
                setActiveTab("game");
              }}
              onOpenChild={(learnerId) => {
                // Tab first: leaving the Children page clears the open record.
                setActiveTab("children");
                setChildReport(learnerId);
              }}
              onAddChild={() => setSetupOpen(true)}
              onChildSettings={openChildTask("settings")}
              onChildDevice={openChildTask("device")}
              onOpenBook={openBook}
              onOpenCollection={(collectionId) => {
                setInRound(false);
                setLearnCategory("trace");
                setLearnTarget({ collectionId });
                setActiveTab("game");
              }}
              onOpenRebus={openRebus}
              onOpenWordGuess={() => {
                setInRound(false);
                setLearnCategory("lessons");
                setRebusOpen(false);
                setWordGuessOpen(true);
                setActiveTab("game");
              }}
              onOpenSubject={(subjectId) => {
                setInRound(false);
                setSelectedLearnSkillId(null);
                setRebusOpen(false);
                setWordGuessOpen(false);
                setLearnSubject(subjectId);
                setLearnCategory("lessons");
                setActiveTab("game");
              }}
            />
          )}

          {/* TAB: PLUGIN MANAGER — its own destination, not buried in Settings */}
          {activeTab === "skills" && canManageSkills && (
            <Deferred label="Loading Skill Manager">
              <SkillManagerPage />
            </Deferred>
          )}

          {/* TAB: SVG COLLECTION — what is in src/assets/svg, drawn */}
          {activeTab === "assets" && canEditArt && (
            <Deferred label="Loading art library">
              <SvgAssetsPage />
            </Deferred>
          )}

          {/* TAB: PROFILE — the same page for a child, a parent and staff; only
              the numbers under the banner change. */}
          {activeTab === "profile" && (
            <ProfilePage
              onNavigate={(tab, learnerId) => {
                if (tab === "game") setInRound(false);
                // A child's card carries their id, so the Children tab opens on
                // that child rather than on the list.
                setChildReport(learnerId ?? null);
                setActiveTab(tab);
              }}
            />
          )}

          {/* TAB: LIBRARY STUDIO — write, check and publish books (content:write) */}
          {activeTab === "library-studio" && canEditArt && (
            <Deferred label="Loading Book Studio">
              <LibraryStudio />
            </Deferred>
          )}

          {/* TAB: REBUS STUDIO — review, write and publish picture puzzles (content:write) */}
          {activeTab === "rebus-studio" && canEditArt && (
            <Deferred label="Loading Rebus Studio">
              <RebusStudio />
            </Deferred>
          )}

          {/* TAB: PUZZLE STUDIO — add, review and schedule the daily Word Guess words (content:write) */}
          {activeTab === "puzzle-studio" && canEditArt && (
            <Deferred label="Loading Puzzle Studio">
              <PuzzleStudio />
            </Deferred>
          )}

          {/* TAB: TRACE STUDIO — make trace items: strokes, steps, tests (content:write) */}
          {activeTab === "trace-studio" && canTrace && (
            <Deferred label="Loading Trace Studio">
              <TraceStudio />
            </Deferred>
          )}

          {activeTab === "leaderboard" && (
            <Deferred label="Loading leaderboard">
              <LeaderboardPage onOpenFriends={() => setActiveTab("friends")} />
            </Deferred>
          )}

          {activeTab === "activities" && session?.learnerId && (
            <Deferred label="Loading activities">
              <LearningJournal learnerId={session.learnerId} onOpen={openFromJournal} />
            </Deferred>
          )}

          {activeTab === "shop" && session?.learnerId && (
            <Deferred label="Loading the shop">
              <ShopPage onLearn={() => setActiveTab("home")} onBack={() => setActiveTab(shopFromMall ? "shop-room" : "home")} onWalkIn={dressAccess && !shopFromMall ? () => enterShop("home") : undefined} onPublicViewChange={setShopPublic} />
            </Deferred>
          )}

          <OutdoorsProvider on={oneWorld} learner={session?.learnerId ?? ""} from={activeTab === "koda-city" ? cityFrom : "home"}>
          {(activeTab === "koda-home" || (activeTab === "home" && homeView.room)) && session?.learnerId && (
            <Deferred world label="Loading Koda's room">
              <KodaHome
                key={`${session.learnerId}-${homeStart?.spot ?? ""}-${homeStart?.fromOutside ? "in" : ""}`}
                learner={session.learnerId}
                online={online.enabled ? online : undefined}
                visiting={visiting}
                onVisit={visitFriend}
                onVisitEnd={() => setVisiting(null)}
                lessonTitle={lessonTitle}
                pauseSuggestions={meetingOpen || ageOpen || setupOpen}
                completedLevels={completedGameLevels}
                startSpot={activeTab === "koda-home" ? homeStart?.spot : undefined}
                startGoal={activeTab === "koda-home" ? homeStart?.goal : undefined}
                fromOutside={homeStart?.fromOutside}
                /* As the child's Home there is nowhere to go back to: Plain view instead. */
                onBack={homeView.room ? undefined : () => setActiveTab("home")}
                onPlainView={homeView.room ? () => chooseHomeView(session.learnerId!, "plain") : undefined}
                /* As the child's Home the room is the whole screen: the app's bar comes inside it. */
                status={homeView.room ? (openPanel) => <WorldStatus onOpenPanel={openPanel} /> : undefined}
                panels={homeView.room ? worldPanels : undefined}
                appPlaces={homeView.room ? worldPlaces : undefined}
                onPlace={(id) => setActiveTab(id as TabId)}
                news={newsOpeners}
                onShop={() => enterShop(activeTab)}
                onPlanStep={(step) => startWorldStep(step, { tab: activeTab })}
                onRead={() => enterReadingRoom(activeTab)}
                onOpenPlan={() => (homeView.room ? chooseHomeView(session.learnerId!, "plain") : setActiveTab("home"))}
                onOutside={(to) => {
                  setHomeStart(null);
                  setCityFrom("home");
                  setCityTo(to);
                  setActiveTab("koda-city");
                }}
              />
            </Deferred>
          )}

          {activeTab === "koda-city" && session?.learnerId && (
            <Deferred world label="Loading Koda City">
              <KodaCityPage
                key={`${session.learnerId}-${cityFrom ?? ""}-${cityTo ?? ""}`}
                learner={session.learnerId}
                online={{ ...online, publish: online.publishCity }}
                onVisit={houseOn ? visitFriend : undefined}
                news={newsOpeners}
                onStudy={cityLesson ? () => void startLesson(cityLesson.levelNumber) : undefined}
                completedLevels={completedGameLevels}
                onPlanStep={(step, place) => startWorldStep(step, { tab: "koda-city", place, step })}
                back={cityBack ?? undefined}
                onBackSeen={() => setCityBack(null)}
                from={cityFrom}
                to={cityTo}
                onBack={() => setActiveTab("home")}
                onOpen={(opens, destination) => {
                  setInRound(false);
                  setCityTo(undefined);
                  if (learner) setPublicVisit({ learner, place: destination });
                  if (opens.kind === "home") {
                    setHomeStart({ fromOutside: true });
                    setActiveTab("koda-home");
                    return;
                  }
                  if (opens.kind === "shop") {
                    setShopPublic(true);
                    return enterShop("koda-city");
                  }
                  if (opens.kind === "books") return enterReadingRoom("koda-city");
                  if (opens.kind === "friends") return setActiveTab("friends");
                  if (opens.kind === "missions" || opens.kind === "soon") return setActiveTab("home");
                  /* Everything else opens in Learn, the same way Home's tiles do: skills stay as they are. */
                  setSelectedLearnSkillId(null);
                  setRebusOpen(false);
                  setWordGuessOpen(false);
                  setPlayTogether(opens.kind === "games");
                  setLearnSubject(opens.kind === "subject" ? opens.subject : null);
                  if (opens.kind === "skill") {
                    setSelectedLearnSkillGrade(null);
                    setSelectedLearnSkillId(opens.skill);
                  }
                  setLearnCategory(opens.kind === "trace" ? "trace" : "lessons");
                  setActiveTab("game");
                }}
              />
            </Deferred>
          )}
          </OutdoorsProvider>

          {inMall && session?.learnerId && (
            <Deferred world label="Loading the shop">
              <ShopRoomPage
                key={session.learnerId}
                learner={session.learnerId}
                onBack={() => leaveMall()}
                onRide={() => leaveMall("koda-city")}
                online={online}
                onSpot={setMallSpot}
                onLearn={() => setActiveTab("home")}
                onMore={() => {
                  setShopFromMall(true);
                  setActiveTab("shop");
                }}
              />
            </Deferred>
          )}

          {inReadingRoom && session?.learnerId && (
            <Deferred world label="Loading the Reading Room">
              <ReadingRoomPage
                key={session.learnerId}
                learner={session.learnerId}
                onBack={leaveReadingRoom}
                onAllBooks={() => {
                  setInRound(false);
                  setRebusOpen(false);
                  setLearnCategory("books");
                  setActiveTab("game");
                }}
                onBusyChange={setReadingBusy}
                online={online}
                onSpot={setLibrarySpot}
              />
            </Deferred>
          )}

          {/* TAB: SHOP STUDIO — the owner's coin shop: collections, items, pictures (system:write) */}
          {activeTab === "shop-studio" && canOperate && (
            <Deferred label="Loading Shop Studio">
              <ShopStudioPage />
            </Deferred>
          )}

          {/* TAB: CITY STUDIO — facts, questions and tasks per City place (SC12a, content:write) */}
          {activeTab === "city-studio" && canEditArt && (
            <Deferred label="Loading City Studio">
              <CityStudioPage />
            </Deferred>
          )}

          {/* TAB: MUSIC STUDIO — songs children hear while they learn (SC14, content:write) */}
          {activeTab === "music-studio" && canEditArt && (
            <Deferred label="Loading Music Studio">
              <MusicStudioPage />
            </Deferred>
          )}

          {/* TAB: EVENTS — Koda City holidays and events by country (SC10-05, system:write) */}
          {activeTab === "city-events" && canOperate && (
            <Deferred label="Loading Events">
              <CityEventsPage />
            </Deferred>
          )}

          {activeTab === "friends" && (
            <Deferred label="Loading friends">
              <FriendsPage
                // A fresh start for another person, and when setup has just added the first child.
                key={`${session.learnerId ?? "family"}:${setupOpen}`}
                online={online}
                forLearner={friendsOf}
                onOpenLeaderboard={() => setActiveTab("leaderboard")}
                onPlayTogether={(friend) => openPlayTogether({ friend })}
                onStartLesson={(levelNumber) => void startLesson(levelNumber)}
                onOpenSkill={openSkill}
                onOpenBook={openBook}
              />
            </Deferred>
          )}

          {activeTab === "users" && (
            <Deferred label="Loading users">
              <UsersPage />
            </Deferred>
          )}

          {activeTab === "roles" && canManageRoles && (
            <Deferred label="Loading roles">
              <RolesPage />
            </Deferred>
          )}

          {activeTab === "children" && (
            <LearnersPage
              reportFor={childReport}
              onOpenReport={setChildReport}
              onAddChild={() => setSetupOpen(true)}
              task={childTask}
              onTaskOpened={() => setChildTask(null)}
            />
          )}

          {activeTab === "devices" && <DevicesPage />}

          {activeTab === "notifications" && (
            <Deferred label="Loading Notifications">
              <NotificationsPage />
            </Deferred>
          )}
          {activeTab === "notification-settings" && <NotificationSettingsPage />}

          {activeTab === "menu" && canManageMenu && (
            <Deferred label="Loading menu">
              <MenuPage />
            </Deferred>
          )}

          {/* The assistant's own page. Same right as Admin, and gated here as
              well as in the menu: a tab id survives a sign-out. */}
          {activeTab === "koda" && canOperate && (
            <Deferred label="Loading Koda">
              <KodaPage />
            </Deferred>
          )}

          {activeTab === "cleanup" && canClean && (
            <Deferred label="Loading Data Cleanup">
              <DataCleanupPage />
            </Deferred>
          )}

          {/* Their own pages, not Settings cards: each is gated by its own
              right, and a card inside a page everyone can open cannot be. */}
          {/* Two doors, because they are two different jobs. Settings is the
              family's own; Admin is what one operator decides for everybody. */}
          {(activeTab === "admin" ||
            activeTab === "scoring" ||
            activeTab === "billing" ||
            activeTab === "keys" ||
            activeTab === "system") && (
            <Deferred label="Loading Admin">
              <AdminPage
                onOpenTab={setActiveTab}
                initialTab={activeTab}
              />
            </Deferred>
          )}
          {activeTab === "subjects" && canRunContent && <Deferred label="Loading Subjects"><SubjectsPage /></Deferred>}
          {activeTab === "voice-studio" && canEditArt && (
            <Deferred label="Loading Voice Studio">
              <VoiceStudioPage />
            </Deferred>
          )}
          {activeTab === "translations" && canWord && (
            <Deferred label="Loading Translations">
              <TranslationsPage />
            </Deferred>
          )}

          {activeTab === "family-billing" && canManageBilling && (
            <FamilyBillingPage key={session?.familyId} />
          )}

          {activeTab === "settings" && (
            <SettingsPage
              soundEnabled={soundEnabled}
              onToggleSound={() => PreferencesAPI.update({ soundEnabled: !soundEnabled })}
              voiceEnabled={voiceEnabled}
              onToggleVoice={() => PreferencesAPI.update({ voiceEnabled: !voiceEnabled })}
              /* On a phone this page is also the way to Profile and the
                 management pages — the tab bar carries four destinations, not
                 thirteen. Ignored from `rail:` up, where the sidebar has them
                 all and the section hides itself. */
              activeTab={activeTab}
              onSelectTab={(tab) => setActiveTab(tab)}
              onOpenProfile={() => setProfileSheetOpen(true)}
              focus={settingsFocus}
            />
          )}
        </>}
      </>

      <UIModal isOpen={profileSheetOpen} onClose={() => setProfileSheetOpen(false)} title={translate("nav.profile")} maxWidth="max-w-2xl">
        <ProfilePage
          onNavigate={(tab) => {
            setProfileSheetOpen(false);
            setActiveTab(tab);
          }}
        />
      </UIModal>

      {/* Learner Home places this launcher in the greeting banner. */}
      {!kodaOnHome && kodaLauncher}

      {/* Mounted once. Any `requireFeature` call anywhere in the app shows it. */}
      <UpgradePrompt onOpenPlan={canManageBilling ? () => setActiveTab("family-billing") : undefined} />

      {/* Asks an adult without notifications to set them up; Set up opens the switch. */}
      {setupOpen && !ageOpen && <ParentSetup onClose={() => setSetupOpen(false)} onOpenPlan={canManageBilling ? () => setActiveTab("family-billing") : undefined} />}

      {ageOpen && <AboutYou onClose={() => setAgeOpen(false)} />}

      {meetingOpen && session.learnerId && (
        <FirstMeeting
          key={session.learnerId}
          learner={session.learnerId}
          name={session.learnerName || (session.role === "student" ? session.displayName : undefined)}
          canStudy={!outsideHours && !capSpent}
          onStartLesson={(levelNumber) => void startLesson(levelNumber)}
        />
      )}

      <NotificationSetupPrompt
        suppressed={inLesson || setupOpen || ageOpen || meetingOpen}
        onSetUp={() => {
          setActiveTab("settings");
          setSettingsFocus("notifications");
        }}
      />

      {session.learnerId ? (
        <RewardMoments learnerId={session.learnerId} hold={inRound || readingBusy || appClosed || meetingOpen || ageOpen} />
      ) : canManageChildren ? (
        <RewardMoments parent hold={setupOpen || ageOpen} />
      ) : null}
      {/* A friend asks: anywhere in Koda, but never over a lesson, a book or a closed day. */}
      {session.learnerId && childMayPlayWithOthers() && (systemAllows("group.skills") || rebusTogether()) && (
        <AskedToPlay
          key={`asked:${session.learnerId}`}
          hold={studying || readingBusy || appClosed || capSpent || outsideHours || setupOpen || meetingOpen || ageOpen || profileSheetOpen}
          onSeat={sitAtGame}
        />
      )}
      {activeTab === "home" && !inRound && !setupOpen && !ageOpen && !meetingOpen && <PictureRefundNotice onOpenShop={() => setActiveTab("shop")} />}

    </MainLayout>
    {/* Time running low: once a day, at 80% of the minutes a grown-up set, a 4-second flash over any screen. */}
    <TimeLowAlert />
    {stopped.asking && (
      <StillLearning
        name={session.learnerName}
        onStay={stopped.stay}
        onLeave={(ranOut) => ProfileGate.show(ranOut ? session.learnerName ?? null : null)}
      />
    )}
    </>
  );
}
