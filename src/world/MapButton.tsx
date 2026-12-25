import { Map as MapIcon } from "lucide-react";
import { useT } from "../lib/i18n";
import { GlassTopButton } from "../skills/kit/world3d/ui/GlassTopButton";

/** Opens the picture map ("Go outside"), the same button in the house and in its bedroom. */
export function MapButton({ onClick }: { onClick(): void }) {
  const { t } = useT();
  return <GlassTopButton icon={<MapIcon aria-hidden className="text-violet-700" />} aria-label={t("world.home.outside")} text={t("world.home.outside")} onClick={onClick} />;
}
