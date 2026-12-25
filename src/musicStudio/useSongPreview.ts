import { useCallback, useEffect, useRef, useState } from "react";
import { MusicStudioAPI, type Song } from "./musicStudioApi";

/** Listen to one song at a time in the Studio. Stops on leaving the page. */
export function useSongPreview(onFail: () => void) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const wanted = useRef<string | null>(null);
  const fail = useRef(onFail);
  fail.current = onFail;

  const stop = useCallback(() => {
    wanted.current = null;
    audio.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    setPlaying(null);
  }, []);
  useEffect(() => stop, [stop]);

  const toggle = useCallback(async (song: Song) => {
    const same = wanted.current === song.id;
    stop();
    if (same) return;
    wanted.current = song.id;
    setPlaying(song.id);
    const player = (audio.current ??= new Audio());
    player.onended = stop;
    try {
      const blob = await MusicStudioAPI.file(song.file);
      if (wanted.current !== song.id) return;
      url.current = URL.createObjectURL(blob);
      player.src = url.current;
      await player.play();
    } catch {
      if (wanted.current !== song.id) return;
      stop();
      fail.current();
    }
  }, [stop]);

  return { playing, toggle, stop };
}
