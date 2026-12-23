import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { adminSoundsText, CITY_SOUNDS, CITY_SOUNDS_SETTING, citySoundNow, parseAdminSounds, parseMyCitySounds } from "../../lib/citySounds";
import { SyncEngine } from "../../lib/sync/engine";
import { cacheSystemSetting } from "../../lib/sync/system";
import en from "../../lib/i18n/locales/en.json";
import km from "../../lib/i18n/locales/km.json";
import { objectSounds } from "../../skills/kit/world3d/sound/objectSounds";
import { CitySoundsAdmin } from "./CitySoundsAdmin";
import { CitySoundsSettings } from "./CitySoundsSettings";

const admin = (value: string) => cacheSystemSetting(CITY_SOUNDS_SETTING, value);
let recordDoc: ReturnType<typeof vi.spyOn>;
let sample: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  localStorage.clear();
  admin("");
  recordDoc = vi.spyOn(SyncEngine, "recordDoc").mockImplementation(() => undefined as never);
  sample = vi.spyOn(objectSounds, "sample").mockImplementation(() => undefined);
});

it("starts soft in style A, then follows Admin, then the user's own choice", () => {
  expect(citySoundNow("mia", "perk")).toEqual({ on: true, style: "A", loudness: "soft" });
  admin('{"perk":"B loud"}');
  expect(citySoundNow("mia", "perk")).toEqual({ on: true, style: "B", loudness: "loud" });
  render(<CitySoundsSettings learner="mia" soundEnabled />);
  fireEvent.click(within(screen.getByRole("group", { name: "Style of A thirsty plant feels better" })).getByText("A"));
  expect(citySoundNow("mia", "perk")).toEqual({ on: true, style: "A", loudness: "loud" });
  expect(citySoundNow("dara", "perk").style).toBe("B");
  expect(recordDoc).toHaveBeenLastCalledWith("citySounds", "mia", { on: true, loudness: null, styles: { perk: "A" } }, { learnerId: "mia" });
  expect(sample).toHaveBeenLastCalledWith("perk", { on: true, style: "A", loudness: "loud" });
});

it("a user can set the loudness, and turn City sounds off and on", () => {
  render(<CitySoundsSettings learner="mia" soundEnabled />);
  fireEvent.click(screen.getByText("Medium"));
  expect(citySoundNow("mia", "visitor").loudness).toBe("medium");
  fireEvent.click(screen.getByRole("switch"));
  expect(citySoundNow("mia", "visitor").on).toBe(false);
  expect(screen.queryByText("Loudness")).toBeNull();
  fireEvent.click(screen.getByRole("switch"));
  expect(citySoundNow("mia", "visitor")).toMatchObject({ on: true, loudness: "medium" });
});

it("a sound Admin turned off is hidden and stays off; all off hides the card", () => {
  admin('{"visitor":"A soft off"}');
  localStorage.setItem("koda_city_sounds_v1__mia", '{"on":true,"loudness":"loud","styles":{"visitor":"B"}}');
  const view = render(<CitySoundsSettings learner="mia" soundEnabled />);
  expect(screen.queryByText("A visitor is here")).toBeNull();
  expect(citySoundNow("mia", "visitor").on).toBe(false);
  view.unmount();
  admin(JSON.stringify(Object.fromEntries(CITY_SOUNDS.map((id) => [id, "A soft off"]))));
  expect(render(<CitySoundsSettings learner="mia" soundEnabled />).container.innerHTML).toBe("");
});

it("says what to do when Sound effects is off", () => {
  render(<CitySoundsSettings learner="mia" soundEnabled={false} />);
  expect(screen.getByText("Turn on Sound effects first")).toBeTruthy();
  expect(screen.getByRole("switch")).toHaveProperty("disabled", true);
});

it("Admin hears and saves each choice, keeping the others", () => {
  const save = vi.fn();
  render(<CitySoundsAdmin title="City sounds" description="" value='{"perk":"B loud","bell":"B medium"}' busy={false} onSave={save} />);
  fireEvent.click(screen.getByRole("button", { name: "Listen: Your city grew" }));
  expect(sample).toHaveBeenCalledWith("morning", { on: true, style: "A", loudness: "soft" });
  fireEvent.click(screen.getByRole("switch", { name: "Your city grew" }));
  expect(parseAdminSounds(save.mock.lastCall![0])).toEqual({
    perk: { on: true, style: "B", loudness: "loud" }, bell: { on: true, style: "B", loudness: "medium" }, morning: { on: false, style: "A", loudness: "soft" },
  });
});

it("survives broken data, and fits the server's 500 letters", () => {
  for (const bad of ["", "{", "[]", "null", "5"]) {
    expect(parseAdminSounds(bad)).toEqual({});
    expect(parseMyCitySounds(bad)).toEqual({ on: true, loudness: null, styles: {} });
  }
  expect(parseMyCitySounds('{"on":true,"loudness":"huge","styles":{"perk":"Z","visitor":"B"}}')).toEqual({ on: true, loudness: null, styles: { visitor: "B" } });
  const all = Object.fromEntries(["tonight", "morning", "perk", "visitor", "crossing", "bell", "ride", "door"].map((id) => [id, { on: false, style: "B", loudness: "medium" } as const]));
  expect(adminSoundsText(all).length).toBeLessThan(500);
});

it("names every sound in both languages", () => {
  for (const catalog of [en, km]) for (const id of CITY_SOUNDS) expect(catalog.settings.citySounds.names[id]).toBeTruthy();
});
