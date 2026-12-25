import { useMemo } from "react";
import { useT } from "../../lib/i18n";
import { playSound } from "../../utils/audio";
import type { Greeting } from "./friendActors";

/** What Koda and a friend say when they meet, in the child's language, with a soft pop. */
export function useGreeting(): Greeting {
  const { t } = useT();
  return useMemo(() => ({
    one: (name) => t("world.hello.one", { name }),
    all: t("world.hello.all"),
    back: t("world.hello.back"),
    onMeet: () => playSound("pop"),
  }), [t]);
}
