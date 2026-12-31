import { GuidedView as KitView, useGuided as useKitGuided, type GuidedOptions, type GuidedViewProps, type RoundQuestion } from "../../kit/early";
import { aloud } from "../internal/aloud";
import { tx } from "../internal/i18n";

const spoken = (text: string) => aloud(text);

/** The kit's guided round, in Grade 1 Math's words. */
export const useGuided = <Q extends RoundQuestion, W>(options: Omit<GuidedOptions<Q, W>, "words" | "aloud">) =>
  useKitGuided<Q, W>({ ...options, aloud: spoken, words: { watch: tx("watch"), yourTurn: tx("yourTurn") } });

export function GuidedView<Q extends RoundQuestion, W>(props: Omit<GuidedViewProps<Q, W>, "title" | "helpLabel">) {
  return <KitView {...props} title="Math Builders" helpLabel={tx("help")} />;
}
