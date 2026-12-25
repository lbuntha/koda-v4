import { Music2, VolumeX } from "lucide-react";
import { useT } from "../../../../lib/i18n";
import { useMusic } from "../../../../lib/music";

/** One tap turns learning music on or off. Not there in a place with no songs. */
export function MusicButton() {
  const { t } = useT();
  const music = useMusic();
  if (!music.has) return null;
  const Icon = music.on ? Music2 : VolumeX;
  return (
    <button type="button" aria-label={t("music.title")} title={t("music.title")} aria-pressed={music.on} onClick={music.toggle}
      className="koda-glass koda-press grid size-11 place-items-center rounded-full text-violet-800">
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
