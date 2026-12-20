/**
 * A skill's manifest with the kit's standard features and settings filled in.
 *
 * The one definition of a shared switch ("Spoken voice", "Learn together") or
 * setting ("Speech rate") lives in `standard.json`. A skill's manifest names the
 * ones it uses:
 *
 *   "standard": {
 *     "features": ["audio_speech", { "id": "premium_lessons", "isEnabled": true }],
 *     "settings": ["speechRate", "freeLessons"]
 *   }
 *
 * and keeps only its own in `features` / `settingsSchema`. A string uses the
 * standard default; an object may change only `isEnabled`. A value in the
 * skill's own `settings` overrides the standard default (counting gives 10 free
 * lessons). Standard entries come first, in the kit's order, so every skill's
 * Features and Settings tabs read the same.
 *
 * Plain JavaScript on purpose: the app (`describe.ts`) and the server seed
 * (`scripts/generate-skill-seed.mjs`) both call it, so they cannot disagree.
 *
 * @param {Record<string, any>} manifest
 * @param {{ features: any[], settings: any[] }} standard
 * @returns {Record<string, any>}
 */
export function expandStandard(manifest, standard) {
  const picks = manifest.standard;
  if (!picks) return manifest;
  const { standard: _picks, ...rest } = manifest;
  const own = rest.features ?? [];
  const ownSchema = rest.settingsSchema ?? [];

  const features = [];
  const asked = new Map(
    (picks.features ?? []).map((p) => (typeof p === "string" ? [p, {}] : [p.id, p])),
  );
  for (const id of asked.keys()) {
    if (!standard.features.some((f) => f.id === id)) {
      throw new Error(`${manifest.id}: "${id}" is not a standard feature`);
    }
    if (own.some((f) => f.id === id)) {
      throw new Error(`${manifest.id}: "${id}" is standard; remove it from "features"`);
    }
  }
  for (const def of standard.features) {
    if (!asked.has(def.id)) continue;
    const choice = asked.get(def.id);
    features.push({ ...def, ...(typeof choice.isEnabled === "boolean" ? { isEnabled: choice.isEnabled } : {}) });
  }

  const keys = new Set(picks.settings ?? []);
  for (const key of keys) {
    if (!standard.settings.some((s) => s.key === key)) {
      throw new Error(`${manifest.id}: "${key}" is not a standard setting`);
    }
    if (ownSchema.some((s) => s.key === key)) {
      throw new Error(`${manifest.id}: "${key}" is standard; remove it from "settingsSchema"`);
    }
  }
  const settingsSchema = [];
  const defaults = {};
  for (const { default: value, ...field } of standard.settings) {
    if (!keys.has(field.key)) continue;
    settingsSchema.push(field);
    defaults[field.key] = value;
  }

  return {
    ...rest,
    features: [...features, ...own],
    settingsSchema: [...settingsSchema, ...ownSchema],
    settings: { ...defaults, ...(rest.settings ?? {}) },
  };
}
