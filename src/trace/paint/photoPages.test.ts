import { expect, it } from "vitest";

import { isPhotoPage } from "./photoPages";

it("knows a child's own pages from lesson pictures by id", () => {
  expect(isPhotoPage("photo-abc123")).toBe(true);
  expect(isPhotoPage("carrot-1")).toBe(false);
});
