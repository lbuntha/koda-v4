import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Lock, Pencil, Plus } from "lucide-react";

import { availableLanguages, useT } from "../../lib/i18n";
import { PreferencesAPI } from "../../lib/preferences";
import { ApiError, SessionAPI } from "../../lib/sync";
import {
  ProfileGate, checkFamilyPin, openProfile, refreshFamilyFaces, useFamilyPinSet, useProfiles,
  type Profile, type ProfileTask,
} from "../../lib/profiles";
import { playSound } from "../../utils/audio";
import { PinEntry } from "../account/PinPrompt";
import { KodaWordmark } from "../ui/KodaWordmark";
import { ProfileFace, profileColour } from "./ProfileFace";

/** How long "Hi, Thana!" stays before the app opens. */
const HELLO_MS = 650;
const PILL = "min-h-12 cursor-pointer rounded-full px-6 text-base font-bold transition active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-violet-600 dark:focus-visible:outline-white";

const SOLID = "bg-violet-700 text-white dark:bg-white dark:text-[#17112e]";

/** "Who's learning today?": tap your face and you are in. Only a grown-up's face asks for the family PIN. */
export function WhoIsLearning() {
  const { t, language } = useT();
  const profiles = useProfiles();
  const leftBy = useSyncExternalStore(ProfileGate.subscribe, ProfileGate.leftBy);
  const [managing, setManaging] = useState(false);
  /** What waits for the PIN: a face to open, or "Manage profiles". */
  const [asking, setAsking] = useState<Profile | "manage" | null>(null);
  const [hello, setHello] = useState<Profile | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** Typed for "Manage profiles", and still needed when that opens the grown-up's account. */
  const pin = useRef<string | undefined>(undefined);
  const busy = useRef(false);

  useEffect(() => void refreshFamilyFaces(), []);

  const now = SessionAPI.current();
  const locked = useFamilyPinSet();
  const adult = profiles.find((p) => p.kind === "adult" && p.deviceId === now?.deviceId) ?? profiles.find((p) => p.kind === "adult");
  const nameOf = (p: Profile) => p.name || t(p.kind === "adult" ? "profiles.parents" : "account.role.child");
  const colourOf = (p: Profile) => profileColour(profiles.findIndex((x) => x.key === p.key));
  const other = availableLanguages().find((l) => l.code !== language);

  /** Shows "Hi" while the profile opens. A wrong PIN is thrown back to the PIN page; anything else is said here. */
  const enter = async (p: Profile, typed?: string, task?: ProfileTask) => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    try {
      if (p.kind === "child") {
        setHello(p);
        await new Promise((done) => setTimeout(done, HELLO_MS));
      }
      await openProfile(p, typed, task);
      setAsking(null);
      setHello(p);
    } catch (error) {
      setHello(null);
      const e = error as ApiError;
      if (e.code === "pin_required") setAsking(p);
      else if (typed) throw error;
      else setProblem(e.isOffline ? t("profiles.offline") : e.message);
    } finally {
      busy.current = false;
    }
  };

  const manage = async (typed?: string) => {
    try {
      await checkFamilyPin(typed);
      pin.current = typed;
      setAsking(null);
      setManaging(true);
    } catch (error) {
      if ((error as ApiError).code === "pin_required") setAsking("manage");
      else throw error;
    }
  };
  const asGrownUp = (task: ProfileTask) => adult && void enter(adult, pin.current, task).catch((e: ApiError) => setProblem(e.message));

  if (hello) {
    return (
      <Screen colour={colourOf(hello)}>
        <div role="status" className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center motion-safe:animate-[koda-hello_.35s_ease-out]">
          <ProfileFace profile={hello} colour="#ffffff38" className="w-[min(230px,44vw,40dvh)]" />
          <p className="text-4xl font-extrabold text-[#17112e] sm:text-6xl">{t("profiles.hi", { name: nameOf(hello) })}</p>
        </div>
      </Screen>
    );
  }

  if (asking) {
    const forAdult = asking === "manage" ? adult : asking;
    return (
      <Screen>
        <div className="flex flex-1 flex-col items-center justify-center p-5 text-center">
          {forAdult && <ProfileFace profile={forAdult} colour={colourOf(forAdult)} className="w-20 short:hidden" />}
          <h1 className="mt-4 text-3xl font-extrabold text-ink">{t("pin.askGrownUp")}</h1>
          <p className="mt-1 mb-5 text-base text-body">
            {asking === "manage" ? t("profiles.pinManage") : t("profiles.pinOpen", { name: nameOf(asking) })}
          </p>
          <PinEntry onSubmit={(typed) => (asking === "manage" ? manage(typed) : enter(asking, typed))} />
          <button type="button" className={`${PILL} text-body`} onClick={() => setAsking(null)}>
            {t("profiles.back")}
          </button>
          <Forgot />
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <header className="flex items-center justify-between px-5 pt-5 sm:px-10">
        <KodaWordmark />
        {other && (
          <button
            type="button"
            lang={other.code}
            className={`${PILL} min-h-11 bg-violet-600/10 px-4 text-ink dark:bg-white/10`}
            onClick={() => {
              playSound("pop");
              PreferencesAPI.update({ language: other.code });
            }}
          >
            {other.name}
          </button>
        )}
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-[clamp(22px,6dvh,52px)] px-5 pb-8 pt-4">
        <div className="text-center">
          <h1 className="text-[clamp(1.75rem,4.6vw,3.25rem)] font-extrabold leading-tight tracking-tight text-ink">
            {t(managing ? "profiles.whose" : "profiles.title")}
          </h1>
          {(problem || leftBy) && (
            <p role="status" className={`mt-2 text-base font-semibold ${problem ? "text-rose-700 dark:text-rose-300" : "text-body"}`}>
              {problem ?? t("profiles.left", { name: leftBy! })}
            </p>
          )}
        </div>
        <ul className={`flex flex-wrap justify-center gap-6 sm:gap-8 ${managing || profiles.length > 4 ? "max-w-sm sm:max-w-6xl" : "max-w-xs sm:max-w-6xl portrait:md:max-w-xl"}`}>
          {profiles.map((p) => (
            <li key={p.key} className={tileWidth(managing || profiles.length > 4)}>
              <button
                type="button"
                className="group block w-full cursor-pointer text-center outline-none"
                aria-label={managing ? t("profiles.edit", { name: nameOf(p) }) : nameOf(p)}
                onClick={() => {
                  playSound("pop");
                  if (managing) asGrownUp(p.kind === "child" ? { kind: "child", learnerId: p.learnerId! } : { kind: "me" });
                  else void enter(p);
                }}
              >
                <ProfileFace
                  profile={p}
                  colour={colourOf(p)}
                  className="transition duration-200 ease-out group-hover:scale-105 group-hover:ring-[5px] group-hover:ring-violet-600 group-focus-visible:scale-105 group-focus-visible:ring-[5px] group-focus-visible:ring-violet-600 dark:group-hover:ring-white dark:group-focus-visible:ring-white group-active:scale-95"
                >
                  {managing ? <Mark><Pencil className="size-5" aria-hidden /></Mark>
                    : p.kind === "adult" && locked && <Mark><Lock className="size-5" aria-hidden /></Mark>}
                </ProfileFace>
                <span className="mt-3.5 block truncate text-lg font-bold text-body group-hover:text-ink group-focus-visible:text-ink sm:text-2xl">{nameOf(p)}</span>
              </button>
            </li>
          ))}
          {managing && (
            <li className={tileWidth(true)}>
              <button type="button" className="group block w-full cursor-pointer text-center outline-none" onClick={() => asGrownUp({ kind: "add" })}>
                <span className="grid aspect-square place-items-center rounded-[22%] bg-white/50 text-ink ring-3 ring-inset ring-violet-600/25 transition group-hover:bg-white group-focus-visible:ring-violet-600 dark:bg-white/5 dark:ring-white/25 dark:group-hover:bg-white/15 dark:group-focus-visible:ring-white">
                  <Plus className="size-1/3" aria-hidden />
                </span>
                <span className="mt-3.5 block text-lg font-bold text-body sm:text-2xl">{t("profiles.add")}</span>
              </button>
            </li>
          )}
        </ul>
        {adult?.manages && (
          <button
            type="button"
            className={`${PILL} ${managing ? SOLID : "text-ink ring-2 ring-inset ring-ink/30 hover:bg-white dark:hover:bg-white/15"}`}
            onClick={() => {
              playSound("pop");
              if (managing) setManaging(false);
              else void manage().catch((e: ApiError) => setProblem(e.message));
            }}
          >
            {t(managing ? "profiles.done" : "profiles.manage")}
          </button>
        )}
      </main>
    </Screen>
  );
}

/** Four faces stand big; more than four stand smaller, so they all fit without scrolling. */
const tileWidth = (many: boolean) =>
  many ? "w-24 sm:w-32 lg:w-40 short:w-24" : "w-[8.5rem] md:w-44 lg:w-52 portrait:md:w-56 short:w-28";

const Mark = ({ children }: { children: ReactNode }) => (
  <span className="absolute -bottom-1.5 -right-1.5 grid size-10 place-items-center rounded-full bg-white text-[#17112e] ring-[5px] ring-[#ebe6fb] dark:ring-[#17112e]">{children}</span>
);

/** Lavender by day, deep violet by night; a profile's own colour while it opens. */
const Screen = ({ colour, children }: { colour?: string; children: ReactNode }) => (
  <div className="flex min-h-dvh w-full select-none flex-col bg-[#ebe6fb] [--koda-line:#b3a5dc] dark:bg-[#17112e] dark:[--koda-line:#564a80]" style={colour ? { background: colour } : undefined}>{children}</div>
);

/** A forgotten PIN: signing in again is the proof, and Settings then takes a new PIN. */
function Forgot() {
  const { t } = useT();
  const [sure, setSure] = useState(false);
  if (!sure) {
    return (
      <button type="button" className="min-h-11 cursor-pointer px-4 text-sm font-semibold text-body underline underline-offset-4" onClick={() => setSure(true)}>
        {t("profiles.forgot")}
      </button>
    );
  }
  return (
    <div className="max-w-xs space-y-3">
      <p className="text-sm text-body">{t("profiles.forgotHow")}</p>
      <button type="button" className={`${PILL} ${SOLID}`} onClick={() => void SessionAPI.signOut()}>
        {t("profiles.signIn")}
      </button>
    </div>
  );
}
