import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render } from "@testing-library/react";

import { ArtImageStore } from "../../lib/artImageStore";
import { SharedArtStore } from "../../lib/sharedArtStore";
import { SvgAsset } from "./SvgAsset";
import { artLibrarySnapshot } from "./useArt";

const dolphin = { id: "river-dolphin", category: "sea-friends", w: 512, h: 512, bytes: 30000, rev: 3, modified: 1 };

afterEach(() => ArtImageStore._reset());

describe("Image Studio WebP pictures", () => {
  it("draws a WebP picture lazily from its revision's URL, sized like an SVG", () => {
    ArtImageStore._reset([dolphin]);
    const { container } = render(<SvgAsset id="river-dolphin" size={64} title="Dolphin" />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("src")).toMatch(/\/art-images\/river-dolphin\.webp\?v=3$/);
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("alt")).toBe("Dolphin");
    expect(img.style.width).toBe("64px");
    expect(img.className).toContain("object-contain");
  });

  it("crops to fill when asked to cover (a banner)", () => {
    ArtImageStore._reset([dolphin]);
    const { container } = render(<SvgAsset id="river-dolphin" size="100%" cover />);
    expect(container.querySelector("img")!.className).toContain("object-cover");
  });

  it("shows the caller's fallback when the picture cannot load (offline, never seen)", () => {
    ArtImageStore._reset([dolphin]);
    const { container, getByText } = render(<SvgAsset id="river-dolphin" fallback={<span>tile</span>} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(getByText("tile")).toBeTruthy();
  });

  it("is listed in the picture library under its category, replacing a shared SVG of the same id", async () => {
    await SharedArtStore.replace([{ id: "river-dolphin", category: "old", markup: "<svg viewBox='0 0 1 1'/>", rev: 1, modified: 1 } as never]);
    ArtImageStore._reset([dolphin]);
    const entry = artLibrarySnapshot().find((a) => a.id === "river-dolphin");
    expect(entry).toMatchObject({ category: "sea-friends", image: true, markup: "" });
  });

  it("keeps the list on the device for an offline start, without the editable flag", () => {
    ArtImageStore.put({ ...dolphin, editable: true });
    const kept = JSON.parse(localStorage.getItem("koda_art_images_v1")!);
    expect(kept).toEqual([dolphin]);
    ArtImageStore.drop(["river-dolphin"]);
    expect(ArtImageStore.get("river-dolphin")).toBeUndefined();
  });
});
