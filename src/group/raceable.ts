/**
 * Whether a skill's lessons can be raced on this device.
 *
 * Four things must agree: the owner's switch (`group.skills`), a signed-in
 * user, the child's grown-up ("Play with others"), and the skill's own `group_play` feature — the operator's choice in
 * the Skill Manager, or what the manifest declares when nobody has chosen. The
 * server checks the same before it opens a room (`routers/group_rooms.py`).
 */

import { ChildSettingsAPI } from "../lib/childSettings";
import { systemAllows } from "../lib/sync";
import { SkillStoreAPI } from "../lib/skillStore";
import { getSkill } from "../skills/registry";

/** The child's grown-up has left "Play with others" on (the default). */
export const childMayPlayWithOthers = (): boolean => ChildSettingsAPI.current().groupPlayEnabled;

/** Rebus Rush may be played with others: the owner's two switches for it. */
export const rebusTogether = (): boolean => systemAllows("rebus.enabled") && systemAllows("rebus.group");

/** Playing with someone new: on, waiting for a grown-up's yes, or switched off for everyone. */
export const myAgePlay = (): "on" | "ask" | "hidden" => {
  if (!(systemAllows("group.skills") || rebusTogether()) || !systemAllows("group.myAge")) return "hidden";
  return ChildSettingsAPI.current().playMyAge ? "on" : "ask";
};

export const skillCanRace = (skillId: string, { signedIn, allowed }: { signedIn: boolean; allowed: boolean }): boolean => {
  if (!signedIn || !allowed || !childMayPlayWithOthers()) return false;
  const declared = getSkill(skillId)?.features.some((f) => f.id === "group_play" && f.isEnabled) ?? false;
  return declared && SkillStoreAPI.isFeatureEnabled(skillId, "group_play", declared);
};
