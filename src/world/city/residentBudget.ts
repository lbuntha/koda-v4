import { lowMemoryDevice } from "../../skills/kit/world3d/perf";

type Device = { deviceMemory?: number; hardwareConcurrency?: number };

/** Device hints are optional, especially in Safari. Keep the middle budget
 * when there is not enough information to choose a larger crowd. */
export function residentCount(device: Device = typeof navigator === "undefined" ? {} : navigator) {
  const cores = device.hardwareConcurrency;
  if (lowMemoryDevice(device) || (cores && cores <= 2)) return 4;
  if ((device.deviceMemory && device.deviceMemory <= 4) || (cores && cores <= 4)) return 8;
  return (device.deviceMemory ?? 0) >= 8 || (cores ?? 0) >= 8 ? 14 : 8;
}
