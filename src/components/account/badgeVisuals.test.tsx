import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import legacyFirstSteps from "../../assets/svg/badges/badge-first-steps.svg?raw";
import { BADGE_DEFAULTS } from "../../lib/badges";
import { SharedArtStore } from "../../lib/sharedArtStore";
import { badgeCharacter, BadgeIcon } from "./BadgeVisuals";

afterEach(() => vi.restoreAllMocks());

it("gives each default achievement its own portrait and character", () => {
  const { container } = render(<>{BADGE_DEFAULTS.map((rule) => <BadgeIcon key={rule.id} icon={rule.icon} size={44} />)}</>);
  const images = [...container.querySelectorAll("img")];
  const characters = BADGE_DEFAULTS.map((rule) => badgeCharacter(rule.icon));
  expect(images).toHaveLength(BADGE_DEFAULTS.length);
  expect(new Set(images.map((image) => image.src)).size).toBe(BADGE_DEFAULTS.length);
  expect(characters.every(Boolean)).toBe(true);
  expect(new Set(characters).size).toBe(BADGE_DEFAULTS.length);
  expect(images.every((image) => image.width === 44 && image.height === 44)).toBe(true);
});

it("replaces the old shared seed artwork and honors an operator's edit", () => {
  const id = "badge-first-steps";
  const shared = vi.spyOn(SharedArtStore, "get").mockReturnValue({
    id,
    category: "badges",
    markup: legacyFirstSteps,
  });
  const { container, rerender } = render(<BadgeIcon icon={`art:${id}`} />);
  expect(container.querySelector("img")?.getAttribute("src")).toContain("badge-first-steps.webp");

  const badgeImage = "data:image/webp;base64,UklGRg==";
  shared.mockReturnValue({ id, category: "badges", markup: legacyFirstSteps, badgeImage });
  rerender(<BadgeIcon icon={`art:${id}`} />);
  expect(container.querySelector("img")?.getAttribute("src")).toBe(badgeImage);

  shared.mockReturnValue({ id, category: "badges", markup: '<svg viewBox="0 0 20 20"><title>Custom badge</title><circle cx="10" cy="10" r="9"/></svg>' });
  rerender(<BadgeIcon icon={`art:${id}`} />);
  expect(container.querySelector("svg title")?.textContent).toBe("Custom badge");
});

it("renders the stored WebP for a custom badge art ID", () => {
  const badgeImage = "data:image/webp;base64,UklGRg==";
  vi.spyOn(SharedArtStore, "get").mockReturnValue({ id: "bright-spark", category: "badges", markup: legacyFirstSteps, badgeImage });
  const { container } = render(<BadgeIcon icon="art:bright-spark" size={34} />);
  expect(container.querySelector("img")?.getAttribute("src")).toBe(badgeImage);
});
