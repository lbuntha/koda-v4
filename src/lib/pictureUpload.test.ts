import { describe, expect, it } from "vitest";

import { LADDER, PictureError, encodeToFit, fitWithin, idFromFileName, kindOf, runLimited } from "./pictureUpload";

describe("getting pictures ready for Image Studio", () => {
  it("names a picture from its file", () => {
    expect(idFromFileName("River Dolphin (2).webp")).toBe("river-dolphin-2");
    expect(idFromFileName("Café_Owl.PNG")).toBe("cafe-owl");
    expect(idFromFileName("សត្វ.png")).toBe("picture");
    expect(idFromFileName(`${"a".repeat(70)}.svg`)).toHaveLength(64);
  });

  it("takes SVG, WebP, PNG and JPEG only", () => {
    expect(kindOf({ name: "a.svg", type: "image/svg+xml" })).toBe("svg");
    expect(kindOf({ name: "a.WEBP", type: "" })).toBe("raster");
    expect(kindOf({ name: "a.jpg", type: "image/jpeg" })).toBe("raster");
    expect(kindOf({ name: "a.gif", type: "image/gif" })).toBeNull();
  });

  it("shrinks to 1024 on the longest side and never enlarges", () => {
    expect(fitWithin(4000, 2000)).toEqual({ w: 1024, h: 512 });
    expect(fitWithin(300, 600)).toEqual({ w: 300, h: 600 });
  });

  it("lowers quality, then size, until the picture fits", async () => {
    const tried: string[] = [];
    // Pretend bytes = pixels × quality / 4: only a smaller, lower step fits 256 KB.
    const encode = async (w: number, h: number, q: number) => {
      tried.push(`${w}x${h}@${q}`);
      return new Blob([new Uint8Array(Math.round((w * h * q) / 3))], { type: "image/webp" });
    };
    const out = await encodeToFit(1024, 1024, encode);
    expect(out.blob.size).toBeLessThanOrEqual(256 * 1024);
    expect(tried[0]).toBe("1024x1024@0.9");
    expect(tried.length).toBeGreaterThan(1);
    expect(tried.length).toBeLessThanOrEqual(LADDER.length);
  });

  it("says so when the browser cannot make WebP, or nothing fits", async () => {
    await expect(encodeToFit(10, 10, async () => new Blob(["x"], { type: "image/png" }))).rejects.toMatchObject({ code: "not_webp_capable" });
    const huge = async () => new Blob([new Uint8Array(300 * 1024)], { type: "image/webp" });
    await expect(encodeToFit(10, 10, huge)).rejects.toBeInstanceOf(PictureError);
  });

  it("uploads a few at a time, all of them", async () => {
    let running = 0;
    let most = 0;
    const done: number[] = [];
    await runLimited([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 5));
      done.push(n);
      running -= 1;
    });
    expect(most).toBe(3);
    expect(done.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});
