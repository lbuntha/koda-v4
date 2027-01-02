import { act, render, screen } from "@testing-library/react";
import { StrictMode, useEffect, useState } from "react";
import { expect, it } from "vitest";

import { onStudioLink, openStudio, studioLinkFor, studioLinkUsed } from "./studioLink";

function App() {
  const [tab, setTab] = useState<string>("skills");
  useEffect(() => onStudioLink(setTab), []);
  return <p>{tab}</p>;
}

it("shows the tab a link asks for, and keeps what to open until the page is there", () => {
  render(<StrictMode><App /></StrictMode>);
  act(() => openStudio({ tab: "voice-studio", skill: "counting", line: "មួយ" }));
  expect(screen.getByText("voice-studio")).toBeTruthy();
  expect(studioLinkFor("translations")).toBeNull();
  expect(studioLinkFor("voice-studio")?.skill).toBe("counting");
  studioLinkUsed();
  act(() => openStudio({ tab: "translations", skill: "counting" }));
  expect(screen.getByText("translations")).toBeTruthy();
});
