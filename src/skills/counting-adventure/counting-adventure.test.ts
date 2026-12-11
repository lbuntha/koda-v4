import { describeActivitySmoke, describeSkillContract, describeSkillLocales } from "../kit/testing";
import { skill } from ".";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("counting-adventure", { source: { dir: "src/skills/counting-adventure", helper: "ta" } });
