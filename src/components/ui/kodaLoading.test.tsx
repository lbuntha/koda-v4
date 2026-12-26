import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { WorldLoading } from "../../world/WorldLoading";
import { UIOverlayLoader, UIPageLoader, UISpinner } from "./UISpinner";

it("uses the animated monogram for page, overlay and world loading", () => {
  const { getAllByRole, getByRole } = render(
    <>
      <UIPageLoader label="Loading the shop" />
      <UIOverlayLoader isOpen />
      <UIOverlayLoader isOpen={false} />
      <WorldLoading screen />
      <WorldLoading />
    </>,
  );
  expect(getByRole("status", { name: "Loading the shop" })).toBeTruthy();
  const loaders = getAllByRole("status");
  expect(loaders).toHaveLength(4);
  for (const loader of loaders) {
    expect(loader.textContent).toBe("Loading…");
    expect(loader.querySelector("img")?.getAttribute("src")).toBe("/koda-loading.svg");
  }
});

it("keeps a compact panel loader labelled", () => {
  const { getByRole } = render(<UISpinner label="Loading friends" />);
  expect(getByRole("status", { name: "Loading friends" })).toBeTruthy();
});
