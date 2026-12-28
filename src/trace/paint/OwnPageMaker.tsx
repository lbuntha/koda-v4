import { useRef, useState } from "react";
import { ImageUp } from "lucide-react";

import { UISpinner } from "../../components/ui";
import { useT } from "../../lib/i18n";
import type { TraceItem } from "../geometry/types";
import { addOwnPage } from "./photoPages";

/** "My own colouring page" on the Trace page: pick a picture of one, and it opens to paint. */
export function OwnPageMaker({ onMade, className }: { onMade(item: TraceItem): void; className?: string }) {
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
        className={className}
      >
        {state === "reading" ? <UISpinner /> : <ImageUp className="my-2 size-9 text-violet-600" />}
        <span role={state === "failed" ? "alert" : undefined} className={state === "failed" ? "text-xs text-rose-700 dark:text-rose-300" : undefined}>
          {t(state === "failed" ? "paint.own.failed" : state === "reading" ? "paint.own.reading" : "trace.home.myPhoto")}
        </span>
      </button>
    </>
  );
}
