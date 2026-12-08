import { achievementBadges } from "../assets/achievementBadges";
import { getSvgAsset } from "../assets/svg/registry";
import type { SvgAssetId } from "../assets/svg/ids";
import { preprocessSvgMarkup } from "../utils/svg";
import type { SvgAssetRecord } from "./svgAssetsApi";

export function achievementBadgeImage(id: string, shared?: Pick<SvgAssetRecord, "markup" | "badgeImage">): string | undefined {
  if (shared?.badgeImage) return shared.badgeImage;
  const bundledSvg = getSvgAsset(id as SvgAssetId);
  if (shared?.markup && shared.markup !== bundledSvg && preprocessSvgMarkup(shared.markup) !== bundledSvg) return undefined;
  return achievementBadges.get(id)?.src;
}
