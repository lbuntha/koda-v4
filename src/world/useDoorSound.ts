import { useCallback, useEffect } from "react";
import { citySoundNow } from "../lib/citySounds";
import { objectSounds } from "../skills/kit/world3d/sound/objectSounds";

const HERE = { x: 0, z: 0 };

/**
 * Doors in the child's own house and room sound like the City's: the same
 * recordings, the same choices in Settings, silent when the sound switch is off.
 * Hand what it returns to a place's `onDoor`.
 */
export function useDoorSound(learner: string): (open: boolean) => void {
  useEffect(() => {
    objectSounds.choose((id) => citySoundNow(learner, id));
    /* Browsers allow sound only after a tap. */
    const wake = () => objectSounds.unlock();
    window.addEventListener("pointerup", wake, true);
    window.addEventListener("keydown", wake, true);
    return () => {
      window.removeEventListener("pointerup", wake, true);
      window.removeEventListener("keydown", wake, true);
    };
  }, [learner]);
  return useCallback((open) => {
    /* At home every door is close by. */
    objectSounds.update(HERE);
    objectSounds.play(open ? "door" : "doorClose", HERE);
  }, []);
}
