import { useRef, useState } from "react";
import { ImageUp } from "lucide-react";

import { UISpinner } from "../../components/ui";
import { useT } from "../../lib/i18n";
import type { TraceItem } from "../geometry/types";
import { addOwnPage } from "./photoPages";

/** "My own colouring page" on the Trace page: pick a picture of one, and it opens to paint. */
export function OwnPageMaker({ onMade }: { onMade(item: TraceItem): void }) {
  const { t } = useT();
  const file = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "reading" | "failed">("idle");

  const read = async (picked: File) => {
    setState("reading");
    try {
      const item = await addOwnPage(picked, t("paint.own.title"), t("paint.own.instruction"));
      setState("idle");
      onMade(item);
    } catch {
      setState("failed");
    }
  };

  return (
    <>
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (picked) void read(picked);
        }}
      />
      <button
        type="button"
        disabled={state === "reading"}
        onClick={() => file.current?.click()}
        className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-indigo-50 to-pink-50 p-4 text-left ring-1 ring-indigo-200 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:from-indigo-950/40 dark:to-pink-950/30 dark:ring-indigo-900"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm dark:bg-indigo-950 dark:text-indigo-300">
          {state === "reading" ? <UISpinner /> : <ImageUp className="h-6 w-6" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold text-ink">{t("paint.own.cta")}</span>
          <span role={state === "failed" ? "alert" : undefined} className={`text-sm ${state === "failed" ? "text-rose-700 dark:text-rose-300" : "text-muted"}`}>
            {t(state === "failed" ? "paint.own.failed" : state === "reading" ? "paint.own.reading" : "paint.own.note")}
          </span>
        </span>
      </button>
    </>
  );
}
