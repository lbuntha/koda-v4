import { useMemo } from "react";
import { BookStore, useShelf } from "../../library/bookStore";
import { readLang } from "../../library/lang";
import { NO_CATEGORY, standShelves, useLibraryDesign } from "../../lib/libraryDesign";
import type { Poster } from "../city/wallPosters";

/** A picture for each kind of book the library has, in the order and colours of its bookcases. */
export function useLibraryPosters(): Poster[] {
  const shelf = useShelf();
  const design = useLibraryDesign();
  /* Not the starter books that stand in while the real ones load. */
  const ready = BookStore.ready();
  return useMemo(() => {
    if (!ready) return [];
    const lang = readLang();
    const pictures = new Map<string, string>();
    for (const book of shelf) {
      const category = book.category ?? NO_CATEGORY;
      if (book.language === lang && !pictures.has(category)) pictures.set(category, book.picture);
    }
    return standShelves(design, pictures.keys()).flatMap(({ category, colour }) => (category ? [{ name: category, colour, picture: pictures.get(category)! }] : []));
  }, [shelf, design, ready]);
}
