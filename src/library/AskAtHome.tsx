import { ChevronDown } from "lucide-react";
import { UIArtIcon } from "../components/ui";
import { useT } from "../lib/i18n";
import { askAtHome } from "./homeQuestion";
import type { Passage } from "./data/passage";

const KHMER = "font-['Noto_Sans_Khmer','Khmer_OS','Khmer_MN',sans-serif]";

/** A question about the story for a grown-up to ask, in the book's own words, with the answer folded away. */
export function AskAtHome({ book, learnerName }: { book: Passage; learnerName?: string }) {
  const { t } = useT();
  const ask = askAtHome(book);
  if (!ask) return null;
  const script = book.language === "km" ? KHMER : "";
  return (
    <section data-testid="ask-at-home" className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
      <UIArtIcon id="menu-library" className="h-10 w-10 shrink-0" />
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-black text-ink">{learnerName ? t("library.askHome.titleFor", { name: learnerName }) : t("library.askHome.title")}</h2>
        <p className={`text-sm text-body ${script}`}>{book.title}</p>
        <p lang={book.language} className={`mt-2 break-words text-lg font-bold text-ink ${script}`}>{ask.question}</p>
        <details className="group mt-1">
          <summary className="flex min-h-12 w-fit cursor-pointer list-none items-center gap-1 text-sm font-bold text-emerald-800 dark:text-emerald-200">
            {t("library.askHome.answer")}<ChevronDown className="h-4 w-4 transition group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <p lang={book.language} className={`font-semibold text-ink ${script}`}>{ask.answer}</p>
        </details>
        <p className="mt-1 text-sm text-body">{t("library.askHome.also")}</p>
      </div>
    </section>
  );
}
