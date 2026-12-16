import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeKoda } from "../testing/fakeKoda";
import { PreferencesAPI } from "../../../lib/preferences";
import { SkillRoundTopBar } from "./SkillRoundTopBar";

const drawBar = (onHelp?: () => void) => {
  const koda = createFakeKoda();
  render(
    <SkillRoundTopBar
      koda={koda.sdk}
      onHelp={onHelp}
      title="Counting to ten"
      questionIndex={2}
      totalQuestions={5}
      onExit={() => undefined}
    />,
  );
  return koda;
};

beforeEach(() => PreferencesAPI.update({ voiceEnabled: true }));
afterEach(cleanup);

it("opens the lesson's own help and hides the control without a handler", () => {
  drawBar();
  expect(screen.queryByLabelText("Lesson help")).toBeNull();
  cleanup();
  const help = vi.fn();
  drawBar(help);
  fireEvent.click(screen.getByLabelText("Lesson help"));
  expect(help).toHaveBeenCalledOnce();
});

describe("spoken lesson audio", () => {
  it("uses the saved Koda voice preference from Settings", () => {
    const koda = drawBar();

    // One control at every width — the bar no longer draws a phone copy.
    const offButtons = screen.getAllByLabelText("Turn Koda’s voice off");
    expect(offButtons).toHaveLength(1);
    expect(offButtons[0].getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(offButtons[0]);

    expect(screen.getAllByLabelText("Turn Koda’s voice on")).toHaveLength(1);
    expect(PreferencesAPI.current().voiceEnabled).toBe(false);
    expect(JSON.parse(localStorage.getItem("koda_preferences_v1") ?? "{}").voiceEnabled).toBe(false);
    expect(koda.count("speech.stop")).toBe(1);
  });
});
