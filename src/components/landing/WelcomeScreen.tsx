import { useEffect, useState } from "react";
import { SignInScreen } from "../account/SignInScreen";
import { CityStage } from "../onboarding/CityStage";
import { LandingPage } from "./LandingPage";

type Entry = "landing" | "signIn" | "signUp" | "childCode";

// Leave landscape phones on the form-only layout, even above the md breakpoint.
const CITY_MEDIA = "(min-width: 48rem) and (min-height: 32rem), (min-width: 48rem) and (pointer: fine)";

/** Keep one city mounted while the visitor opens the form or goes back. */
export function WelcomeScreen({ initialEntry }: { initialEntry: "landing" | "signIn" }) {
  const [entry, setEntry] = useState<Entry>(initialEntry);
  const landing = entry === "landing";
  const [media] = useState(() => window.matchMedia(CITY_MEDIA));
  const [wide, setWide] = useState(media.matches);
  useEffect(() => {
    const update = () => setWide(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [media]);

  return (
    <div className="relative flex min-h-dvh w-full bg-canvas">
      {(landing || wide) && (
        <div aria-hidden className={landing
          ? "absolute inset-x-0 top-0 h-dvh min-h-[540px] overflow-hidden short:min-h-[340px]"
          : "sticky top-0 hidden h-dvh w-1/2 shrink-0 overflow-hidden md:block"}>
          <CityStage live={wide} panel={landing} silent={!landing} />
        </div>
      )}
      {landing ? (
        <LandingPage
          onStart={() => setEntry("signUp")}
          onSignIn={() => setEntry("signIn")}
          onChildCode={() => setEntry("childCode")}
        />
      ) : (
        <SignInScreen
          key={entry}
          initialMode={entry === "signUp" ? "signUp" : "signIn"}
          initialMethod={entry === "childCode" ? "childCode" : "email"}
          onBack={() => setEntry("landing")}
        />
      )}
    </div>
  );
}
