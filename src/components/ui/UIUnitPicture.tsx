import React, { Suspense, lazy } from "react";
import type { SvgAssetId } from "../../assets/svg";
import { UNIT_PICTURES } from "../../curriculum/unitPictures";
import { UIArtIcon } from "./UIArtIcon";

/* On its own: the list of 3D pictures is long, and only a skill's page needs it here. */
const Picture = lazy(() => import("../../skills/kit/early/Picture").then((m) => ({ default: m.Picture })));

const ART_ID = /^[a-z0-9]+(-[a-z0-9]+)+$/;
/** Shared signs that say nothing about a unit. */
const PLAIN = /^kit-/;

export interface UIUnitPictureProps {
  unitId: string;
  /** Art ids to fall back to, best first: the unit's own, then its lessons'. */
  icons?: readonly (string | undefined)[];
  className?: string;
}

/** What a unit is about, at a glance. Decoration: the unit's name is always beside it. */
export const UIUnitPicture: React.FC<UIUnitPictureProps> = ({ unitId, icons = [], className = "size-14" }) => {
  const name = UNIT_PICTURES[unitId];
  const art = icons.filter((icon): icon is string => Boolean(icon && ART_ID.test(icon)));
  return (
    <span aria-hidden="true" className={`relative grid shrink-0 place-items-center ${className}`}>
      {name
        ? <Suspense fallback={null}><Picture name={name} className="absolute inset-0 size-full object-contain" /></Suspense>
        : <UIArtIcon id={(art.find((icon) => !PLAIN.test(icon)) ?? art[0] ?? "kit-target") as SvgAssetId} className="size-4/5" />}
    </span>
  );
};
