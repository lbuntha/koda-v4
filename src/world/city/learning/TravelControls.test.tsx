import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";
import { TravelControls, type TravelControlsProps } from "./TravelControls";

vi.mock("../../../lib/sync", () => ({ SyncEngine: { recordDoc: () => {} } }));

beforeEach(() => { PreferencesAPI.update({ language: "en" }); });
afterEach(() => {
  cleanup();
  PreferencesAPI.update({ language: null });
});

function example(): TravelControlsProps {
  return {
    title: "Count on", minutes: 3, walkSeconds: 11.2,
    destination: { status: "mapped", places: ["school", "library"] },
    onWalk: vi.fn(), onStartHere: vi.fn(), onChangeVenue: vi.fn(),
  };
}

const button = (name: string) => screen.getByRole("button", { name });

it("separates the two estimates and preserves the task across a venue change", () => {
  const props = example();
  const { rerender } = render(<TravelControls {...props} />);
  expect(screen.getByText("Walk · 12 sec")).toBeTruthy();
  expect(screen.getByText("Study · 3 min")).toBeTruthy();
  const walk = button("Walk to Koda School");
  walk.focus();
  expect(document.activeElement).toBe(walk);
  fireEvent.click(button("Change venue"));
  expect(props.onChangeVenue).toHaveBeenCalledExactlyOnceWith();
  expect(props.onWalk).not.toHaveBeenCalled();
  rerender(<TravelControls {...props} selected="library" walkSeconds={5} />);
  expect(screen.getByRole("region", { name: props.title })).toBeTruthy();
  expect(screen.getByText("Walk · 5 sec")).toBeTruthy();
  fireEvent.click(button("Walk to Library"));
  expect(props.onWalk).toHaveBeenCalledExactlyOnceWith("library");
  expect(props.onStartHere).not.toHaveBeenCalled();
});

it.each([null, -1, NaN, Infinity])("keeps direct start when walking is unavailable (%s)", seconds => {
  const props = example();
  render(<TravelControls {...props} walkSeconds={seconds} />);
  expect(screen.queryByRole("button", { name: /Walk/ })).toBeNull();
  expect(screen.getByText(/can’t walk/)).toBeTruthy();
  fireEvent.click(button("Start here"));
  expect(props.onStartHere).toHaveBeenCalledExactlyOnceWith();
  expect(props.onWalk).not.toHaveBeenCalled();
  expect(button("Change venue")).toBeTruthy();
});

it("never walks to a stale choice and distinguishes direct from unavailable content", () => {
  const props = example();
  const { rerender } = render(<TravelControls {...props} selected="shop" />);
  expect(screen.queryByRole("button", { name: /Walk/ })).toBeNull();
  rerender(<TravelControls {...props} destination={{ status: "direct" }} />);
  expect(screen.getAllByRole("button")).toEqual([button("Start here")]);
  expect(screen.queryByText(/can’t walk/)).toBeNull();
  rerender(<TravelControls {...props} destination={{ status: "unavailable", reason: "content-unavailable" }} />);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
  expect(screen.getByRole("status").textContent).toContain("unavailable");
  expect(props.onStartHere).not.toHaveBeenCalled();
});

it("offers Khmer controls without a venue switch for a single library", () => {
  PreferencesAPI.update({ language: "km" });
  const props = example();
  render(<TravelControls {...props} destination={{ status: "mapped", places: ["library"] }} />);
  expect(screen.getByText("ដើរ · 12 វិនាទី")).toBeTruthy();
  expect(screen.getByText("រៀន · 3 នាទី")).toBeTruthy();
  expect(screen.getAllByRole("button")).toHaveLength(2);
  expect(button("ចាប់ផ្ដើមនៅទីនេះ")).toBeTruthy();
  fireEvent.click(button("ដើរទៅបណ្ណាល័យ"));
  expect(props.onWalk).toHaveBeenCalledExactlyOnceWith("library");
});

it("says where Koda is on arrival and shows no walk time with reduced motion", () => {
  const props = example();
  const { rerender } = render(<TravelControls {...props} walkSeconds={0} />);
  expect(screen.queryByText(/Walk · /)).toBeNull();
  expect(button("Walk to Koda School")).toBeTruthy();
  rerender(<TravelControls {...props} tripStatus="arrived" reason="A warm-up" />);
  expect(screen.queryByText("A warm-up")).toBeNull();
  expect(screen.queryByText("Koda School")).toBeNull();
  expect(button("Start here").closest("[data-travel-actions]")).toBeTruthy();
  expect(screen.getByText("You're at Koda School.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Walk to/ })).toBeNull();
  expect(button("Start here")).toBeTruthy();
});

it("reads in Khmer at the door", () => {
  PreferencesAPI.update({ language: "km" });
  render(<TravelControls {...example()} tripStatus="arrived" />);
  expect(screen.getByRole("status").textContent).toMatch(/^អ្នកមកដល់.+ហើយ។$/);
});
