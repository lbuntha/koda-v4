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

/** Some phones say their own voice is still speaking long after it stopped. No sentence takes this long (ms). */
const STUCK_MS = 45_000;
let deviceSince = 0;
let askedAt = 0;

function deviceSpeaking(): boolean {
  const now = Date.now();
  const speaking = typeof window !== "undefined" && window.speechSynthesis?.speaking === true;
  if (!speaking || now - askedAt > 2_000) deviceSince = now;
  askedAt = now;
  return speaking && now - deviceSince < STUCK_MS;
}

export function voiceSpeaking(): boolean {
  for (const probe of probes) if (probe()) return true;
  /* The device's own voice, whoever asked for it. */
  return deviceSpeaking();
}
