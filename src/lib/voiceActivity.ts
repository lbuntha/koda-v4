/**
 * "Is anybody speaking right now?" — one answer for the whole app, so a
 * background sound (Reading Room, later City music) can get quiet under a
 * voice. Each thing that speaks registers a probe; asking them beats counting
 * starts and stops, where one missed "stop" would leave the sound quiet for good.
 */
type Probe = () => boolean;

const probes = new Set<Probe>();

export function registerVoiceProbe(probe: Probe): () => void {
  probes.add(probe);
  return () => void probes.delete(probe);
}

export function voiceSpeaking(): boolean {
  for (const probe of probes) if (probe()) return true;
  /* The device's own voice, whoever asked for it. */
  return typeof window !== "undefined" && window.speechSynthesis?.speaking === true;
}
