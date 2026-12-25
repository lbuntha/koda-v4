import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { request, play } = vi.hoisted(() => ({ request: vi.fn(), play: vi.fn() }));
vi.mock("../sync/api", async (original) => ({ ...(await original<typeof import("../sync/api")>()), request }));
vi.mock("../sync/session", async (original) => ({ ...(await original<typeof import("../sync/session")>()), accessToken: async () => "token" }));
vi.mock("./player", async (original) => ({
  ...(await original<typeof import("./player")>()),
  createMusicPlayer: () => ({ play, setVolume: vi.fn(), retry: vi.fn(), sounding: () => null }),
}));

import { calmChoiceWith } from "../calmSounds/choice";
import { ChildSettingsAPI } from "../childSettings";
import { PreferencesAPI } from "../preferences";
import { cacheSystemSetting } from "../sync/system";
import { LearningMusic, useMusic, useMusicScene, refreshTracks, SCENES_SETTING, type MusicScene } from "./index";

const song = (mood: string, n: string) => ({ id: mood, name: { en: mood }, mood, file: n.repeat(64), seconds: 60, bytes: 10 });
function Button() {
  const music = useMusic();
  return music.has ? <button aria-pressed={music.on} onClick={music.toggle}>music</button> : null;
}
function Practice() {
  useMusicScene("practice");
  return null;
}
const App = ({ scene, practice = false }: { scene: MusicScene | null; practice?: boolean }) => <><LearningMusic learner="mia" scene={scene} />{practice && <Practice />}<Button /></>;
const playing = () => play.mock.lastCall?.[0];

beforeEach(async () => {
  localStorage.clear();
  ChildSettingsAPI.set("mia", { musicEnabled: true, musicInPractice: false });
  PreferencesAPI.update({ soundEnabled: true });
  cacheSystemSetting(SCENES_SETTING, "");
  request.mockResolvedValue({ tracks: [song("happy", "a"), song("focus", "b"), song("calm", "c"), { id: "broken" }] });
  await refreshTracks(true);
  play.mockClear();
});

describe("music where the child is", () => {
  it("follows the child, and has no button where there are no songs", () => {
    const { rerender } = render(<App scene="city" />);
    expect(playing()).toBe("happy");
    rerender(<App scene="lesson" />);
    expect(playing()).toBe("focus");
    rerender(<App scene="games" />);
    expect(playing()).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    act(() => cacheSystemSetting(SCENES_SETTING, '{"games":"calm"}'));
    expect(playing()).toBe("calm");
  });

  it("keeps practice quiet until a parent allows it, and a parent's off is off everywhere", () => {
    render(<App scene="lesson" practice />);
    expect(playing()).toBeNull();
    act(() => void ChildSettingsAPI.set("mia", { musicInPractice: true }));
    expect(playing()).toBe("focus");
    act(() => void ChildSettingsAPI.set("mia", { musicEnabled: false }));
    expect(playing()).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("one tap turns it off, and on again, with the family's sound if that was off", () => {
    render(<App scene="city" />);
    fireEvent.click(screen.getByRole("button"));
    expect(playing()).toBeNull();
    act(() => PreferencesAPI.update({ soundEnabled: false }));
    fireEvent.click(screen.getByRole("button"));
    expect(PreferencesAPI.current().soundEnabled).toBe(true);
    expect(playing()).toBe("happy");
  });

  it("in the library, songs are one of the calm sounds: first for a child who never chose, gone when they pick rain", () => {
    expect(calmChoiceWith(null, true).sound).toBe("music");
    expect(calmChoiceWith('{"sound":"rain","volume":1}', true).sound).toBe("rain");
    expect(calmChoiceWith('{"sound":"music","volume":1}', false).sound).toBe("rain");
    const { unmount } = render(<App scene="library" />);
    expect(playing()).toBe("calm");
    unmount();
    localStorage.setItem("koda_calm_sound_v1__mia", '{"sound":"rain","volume":1}');
    render(<App scene="library" />);
    expect(playing()).toBeNull();
  });
});
