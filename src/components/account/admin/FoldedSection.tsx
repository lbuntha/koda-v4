import React, { useEffect, useRef } from "react";

import { UIDisclosure } from "../../ui";

export function SectionHeading({ title, note }: { title: string; note?: string }) {
  return (
    <span className="block">
      <span className="block text-sm font-bold text-ink">{title}</span>
      {note && <span className="block text-xs text-muted">{note}</span>}
    </span>
  );
}

/**
 * A bigger editor, folded until it is wanted; its data loads on the first
 * opening. `opened` opens it for the reader, when a search or an old door led here.
 */
export function FoldedSection({ title, note, opened = false, children }: {
  title: string;
  note?: string;
  opened?: boolean;
  children: React.ReactNode;
}) {
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { if (opened) top.current?.scrollIntoView?.({ block: "start" }); }, [opened]);
  return (
    <div ref={top} className="scroll-mt-20">
      <UIDisclosure key={String(opened)} lazy defaultOpen={opened} heading={<SectionHeading title={title} note={note} />}>
        <div className="p-3 pt-0">{children}</div>
      </UIDisclosure>
    </div>
  );
}
