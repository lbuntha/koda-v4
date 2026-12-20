import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = path.join(root, "src", "skills");
const target = path.join(root, "server", "app", "skill_defaults.json");

// The kit's shared features and settings, filled in exactly as the app does.
const { expandStandard } = await import(path.join(root, "src", "skills", "kit", "standard", "expand.mjs"));
const standard = JSON.parse(await fs.readFile(path.join(root, "src", "skills", "kit", "standard", "standard.json"), "utf8"));

const skills = [];
for (const entry of await fs.readdir(skillsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const manifestPath = path.join(skillsDir, entry.name, "manifest.json");
  try {
    const manifest = expandStandard(JSON.parse(await fs.readFile(manifestPath, "utf8")), standard);
    if (manifest.id !== entry.name) {
      throw new Error(`manifest id "${manifest.id}" does not match folder "${entry.name}"`);
    }
    const lessonsPath = path.join(skillsDir, entry.name, "lessons.json");
    const lessonFile = JSON.parse(await fs.readFile(lessonsPath, "utf8"));
    skills.push({ ...manifest, lessons: Array.isArray(lessonFile.lessons) ? lessonFile.lessons : [] });
  } catch (error) {
    if (error?.code === "ENOENT") continue;
    throw error;
  }
}

skills.sort((a, b) => a.id.localeCompare(b.id));
await fs.writeFile(target, `${JSON.stringify(skills, null, 2)}\n`);
console.log(`Wrote ${skills.length} skill registrations to ${path.relative(root, target)}`);
