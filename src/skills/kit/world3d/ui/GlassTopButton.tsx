import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className"> & {
  "aria-label": string;
  icon: ReactNode;
  /** Words beside the picture; a phone shows only the picture. */
  text?: string;
  /** Keep the words on a phone too. */
  always?: boolean;
  /** Something new waits behind it: a small rose dot. */
  dot?: boolean;
};

/** Every button along the top of a 3D place: one height, a full circle when it is only a picture. */
export function GlassTopButton({ icon, text, always = false, dot = false, ...rest }: Props) {
  const shape = !text ? "w-10" : always ? "gap-1.5 px-3" : "w-10 sm:w-auto sm:gap-1.5 sm:px-3";
  return (
    <button type="button" {...rest}
      className={`koda-glass koda-press pointer-events-auto relative inline-flex h-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-violet-600 disabled:opacity-50 [&>svg]:size-5 ${shape}`}>
      {icon}
      {text && <span className={always ? "max-w-32 truncate" : "hidden sm:inline"}>{text}</span>}
      {dot && <span aria-hidden className="absolute right-2 top-2 size-2 rounded-full bg-rose-500 ring-2 ring-white" />}
    </button>
  );
}
