import React from "react";

import { useT } from "../lib/i18n";
import { playSound } from "../utils/audio";
import { themeSystem } from "../lib/themeSystem";
import { KodaBuddy } from "./KodaBuddy";
import { MyKodaFace } from "./MyKodaFace";

function BannerKoda({ onPress, label }: { onPress(): void; label: string }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      title={label}
      className="pointer-events-auto block size-full cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
    >
      <MyKodaFace size={112} className="size-full" />
    </button>
  );
}

/** The banner and floating buddy both open the play mat in Koda's room. */
export const KodaFab: React.FC<{
  onOpen(): void;
  childLayout?: boolean;
  inHomeBanner?: boolean;
  plainView?: boolean;
}> = ({ onOpen, childLayout, inHomeBanner, plainView }) => {
  const { t } = useT();
  const label = t("world.home.spot.play");
  const anchor = childLayout ? "child-koda-anchor" : themeSystem.appShell.aboveTabBar;

  const onPress = () => {
    playSound("pop");
    onOpen();
  };

  if (inHomeBanner) return <BannerKoda onPress={onPress} label={label} />;

  return (
    <KodaBuddy
      /*
       * The key is retired whenever the anchor moves, which is why this is at
       * `.v3` for a control that has only ever sat in two corners. What is
       * remembered is an *offset from the anchor*, so an offset saved against
       * one corner is a different place against another — restoring it would
       * fling Koda a screen-width away and leave the clamp to flatten it
       * against an edge. Dropping the old offsets is the honest reading.
       */
      label={label}
      storageKey="koda.fab.place.v3"
      plainView={plainView}
      onPress={onPress}
      className={[
        // Above the page, below every modal — a dialog must never have to argue
        // with a button for the top of the screen.
        //
        // Bottom-right, at every width — one class, not three rules, so the
        // phone, the tablet and the laptop cannot drift apart. `KodaBuddy`
        // mirrors on whichever side of the middle it sits, so from this corner
        // it turns to look back across the page.
        "fixed right-4 sm:right-6 z-40",
        // Where it starts, not where it stays. Sits above the tab bar rather
        // than on it, and clears the iOS home indicator with it. One token, so
        // moving the dock moves this too.
        anchor,
      ].join(" ")}
    />
  );
};
