import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";
import { ActivityCard } from "./ActivityCard";
import { resolveDestinations } from "./destinations";
import { destinationExamples, exampleSteps } from "./fixtures";

vi.mock("../../../lib/sync", () => ({ SyncEngine: { recordDoc: () => {} } }));

afterEach(() => {
  cleanup();
  PreferencesAPI.update({ language: null });
});

const lesson = { title: "Count on", reason: "Practice adding two more.", minutes: 3 };

describe("ActivityCard", () => {
  it.each(destinationExamples)("offers only valid actions for $name", ({ request, expected }) => {
    PreferencesAPI.update({ language: "en" });
    const onAction = vi.fn();
    render(<ActivityCard {...lesson} destination={resolveDestinations(request)} onAction={onAction} />);
    expect(screen.getByRole("region", { name: lesson.title })).toBeTruthy();
    expect(onAction).not.toHaveBeenCalled();
    const available = expected.status !== "unavailable";
    expect(screen.queryByText(lesson.reason) !== null).toBe(available);
    expect(screen.queryByText("About 3 min") !== null).toBe(available);
    for (const [id, label] of [["school", "Koda School"], ["library", "Library"]] as const) {
      expect(screen.queryByText(label) !== null).toBe(expected.status === "mapped" && expected.places.includes(id));
    }
    if (available) {
      fireEvent.click(screen.getByRole("button", { name: "Start here" }));
    } else {
      expect(screen.queryByRole("button", { name: "Start here" })).toBeNull();
      expect(screen.getByText("This activity is unavailable right now.")).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose another" }));
    expect(onAction.mock.calls.flat()).toEqual(available ? ["start", "later", "choose-another"] : ["later", "choose-another"]);
  });

  it("shows Khmer labels and removes Start when a book becomes unavailable", () => {
    PreferencesAPI.update({ language: "km" });
    const props = { title: "ឆ្មារបស់ខ្ញុំ", reason: "តោះអានរឿងខ្លី។", minutes: 5, onAction: vi.fn() };
    const book = { step: exampleSteps.read, availablePlaces: ["library"] } as const;
    const { rerender } = render(<ActivityCard {...props} destination={resolveDestinations({ ...book, contentAvailable: true })} />);
    expect(screen.getByRole("heading", { name: props.title })).toBeTruthy();
    expect(screen.getByText(props.reason)).toBeTruthy();
    expect(screen.getByText("បណ្ណាល័យ")).toBeTruthy();
    expect(screen.getByText("ប្រហែល 5 នាទី")).toBeTruthy();
    expect(screen.getByRole("button", { name: "ចាប់ផ្ដើមនៅទីនេះ" })).toBeTruthy();
    rerender(<ActivityCard {...props} destination={resolveDestinations({ ...book, contentAvailable: false })} />);
    expect(screen.getByText("សកម្មភាពនេះមិនអាចធ្វើបានទេនៅពេលនេះ។")).toBeTruthy();
    expect(screen.getAllByRole("button").map(button => button.textContent)).toEqual(["ពេលក្រោយ", "ជ្រើសរើសសកម្មភាពផ្សេង"]);
    expect(props.onAction).not.toHaveBeenCalled();
  });
});
