import { useEffect, useSyncExternalStore } from "react";

import { SharedArtStore } from "../../lib/sharedArtStore";
import { ArtStore } from "../../lib/sync/artStore";
import { ArtImageStore } from "../../lib/artImageStore";
import { hasSvgAsset, svgAssets, type SvgAssetEntry } from "./registry";

/**
 * Every asset the app can draw, resolved the way `SvgAsset` resolves one.
 *
 * Family art wins over shared art, which wins over the bundle, deduped by id —
 * so a picker offers the same picture that will actually render, once, filed
 * under the category whoever owns it filed it under.
 *
 * A picker built on this shows art the moment somebody files it on the Art
 * page, without waiting for a release to bundle it. Empty is a normal state.
 */
export const useArtLibrary = (): SvgAssetEntry[] => {
  useSyncExternalStore(ArtStore.subscribe, ArtStore.version, ArtStore.version);
  useSyncExternalStore(SharedArtStore.subscribe, SharedArtStore.version, SharedArtStore.version);
  useSyncExternalStore(ArtImageStore.subscribe, ArtImageStore.version, ArtImageStore.version);

  useEffect(() => {
    void ArtStore.load();
    void SharedArtStore.load();
    void ArtImageStore.load();
  }, []);

  return artLibrarySnapshot();
};

/**
 * The same library, read once without subscribing: for code outside a screen
 * (the coin shop buying or wearing a picture from an Art collection).
 */
let cached: { key: string; library: SvgAssetEntry[] } | null = null;

export const artLibrarySnapshot = (): SvgAssetEntry[] => {
  // Rebuilt only when either store changes: the toolbar asks on every draw.
  const key = `${ArtStore.version()}|${SharedArtStore.version()}|${SharedArtStore.isAuthoritative()}|${ArtImageStore.version()}`;
  if (cached?.key === key) return cached.library;
  const byId = new Map<string, SvgAssetEntry>();
  // Once a complete shared snapshot has arrived it decides what exists, the
  // same rule `SvgAsset` renders by — otherwise a picker would offer a bundled
  // tile an operator deleted, and the tile would draw blank when picked.
  if (!SharedArtStore.isAuthoritative()) {
    for (const asset of svgAssets) byId.set(asset.id, asset);
  }
  for (const asset of SharedArtStore.all()) {
    byId.set(asset.id, { id: asset.id, category: asset.category, markup: asset.markup });
  }
  // Image Studio WebP pictures: no markup (drawn by URL), and they replace a shared SVG of the same id.
  for (const image of ArtImageStore.all()) {
    byId.set(image.id, { id: image.id, category: image.category, markup: "", image: true });
  }
  for (const asset of ArtStore.all().values()) {
    byId.set(asset.id, { id: asset.id, category: asset.category, markup: asset.markup });
  }
  const library = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
  cached = { key, library };
  return library;
};

/**
 * Every id filed under one collection, across the art libraries.
 *
 * The same order `SvgAsset` resolves markup in — family, shared, bundle —
 * deduped by id, so a family asset overriding a shipped one is offered once,
 * under the category its owner filed it under.
 */
export const useArtCategory = (category: string): string[] =>
  useArtLibrary()
    .filter((asset) => asset.category === category)
    .map((asset) => asset.id);

/**
 * Whether an id names artwork in any of the libraries.
 *
 * `hasSvgAsset` answers for the bundle alone, which is the wrong question
 * anywhere a family or the shared collection can supply art the build never
 * saw: a thumbnail set to a shared-only id looked like "not artwork" and got
 * printed as its own letters. This asks the same three stores `SvgAsset` draws
 * from, in the same order, so what is claimed to exist is what will render.
 */
export const useHasArt = (id: string): boolean => {
  useSyncExternalStore(ArtStore.subscribe, ArtStore.version, ArtStore.version);
  useSyncExternalStore(SharedArtStore.subscribe, SharedArtStore.version, SharedArtStore.version);
  useSyncExternalStore(ArtImageStore.subscribe, ArtImageStore.version, ArtImageStore.version);

  useEffect(() => {
    void ArtStore.load();
    void SharedArtStore.load();
    void ArtImageStore.load();
  }, []);

  if (ArtStore.get(id) || SharedArtStore.get(id) || ArtImageStore.get(id)) return true;
  // A complete shared snapshot decides; before it lands the bundle answers.
  return SharedArtStore.isAuthoritative() ? false : hasSvgAsset(id);
};
