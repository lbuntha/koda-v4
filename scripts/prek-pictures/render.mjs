/**
 * Renders `models.js` in headless Chrome and saves each picture. Run it only after changing a model.
 * The `prek-` in front of each name is what keeps it for offline play (`globPatterns` in vite.config.ts).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSync } from "esbuild";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = "src/skills/kit/early/pictures";
const COVER = "public/skills";
const work = mkdtempSync(join(tmpdir(), "prek-"));
try {
  const only = process.argv.includes("--explorers") ? process.argv.slice(2).filter((n) => n !== "--explorers") : null;
  const js = buildSync({ entryPoints: ["scripts/prek-pictures/models.js"], bundle: true, write: false, format: "iife" }).outputFiles[0].text;
  const page = join(work, "page.html");
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><body><script>${only ? `window.ONLY=${JSON.stringify(only)}` : ""}</script><script>${js.replaceAll("</script", "<\\/script")}</script>`);
  const { stdout, stderr } = spawnSync(CHROME, ["--headless=new", "--enable-unsafe-swiftshader", `--user-data-dir=${join(work, "profile")}`, "--virtual-time-budget=20000", "--dump-dom", `file://${page}`], { encoding: "utf8", maxBuffer: 1 << 28, timeout: 90000, killSignal: "SIGKILL" });
  const found = stdout?.match(/<pre id="out">([^<]*)<\/pre>/)?.[1];
  if (!found) throw new Error(`Nothing was drawn.\n${stderr?.slice(-1500)}`);
  for (const folder of [OUT, "public/grades"]) mkdirSync(folder, { recursive: true });
  for (const id of ["prek-math", "prek-words", "prek-art", "kindergarten-math", "grade1-math", "grade2-math", "grade3-math", "grade1-english", "grade1-science", "grade1-community", "kindergarten-community", "kindergarten-science", "kindergarten-english"]) mkdirSync(join(COVER, id), { recursive: true });
  const { pictures, widths } = JSON.parse(found);
  const selected = new Set(process.argv.slice(2).filter((n) => n !== "--explorers"));
  if (!selected.size) writeFileSync("src/skills/kit/early/letters.json", `${JSON.stringify(widths)}\n`);
  for (const [name, url] of Object.entries(pictures)) {
    if (selected.size && !selected.has(name)) continue;
    const bytes = Buffer.from(url.split(",")[1], "base64");
    const shared = { "cover-grade1-community": "grade1-community/thumbnail.webp", "cover-grade1-science": "grade1-science/thumbnail.webp", "cover-grade1-english": "grade1-english/thumbnail.webp", "cover-english": "kindergarten-english/thumbnail.webp", "cover-science": "kindergarten-science/thumbnail.webp", "cover-community": "kindergarten-community/thumbnail.webp", "cover-kindergarten": "kindergarten-math/thumbnail.webp", "cover-grade1": "grade1-math/thumbnail.webp", "cover-grade2": "grade2-math/thumbnail.webp", "cover-grade3": "grade3-math/thumbnail.webp", cover: "prek-math/thumbnail.webp", "cover-words": "prek-words/thumbnail.webp", "cover-art": "prek-art/thumbnail.webp" }[name];
    if (name.startsWith("grade-")) writeFileSync(join("public/grades", `${name}.webp`), bytes);
    else writeFileSync(shared ? join(COVER, shared) : join(OUT, `prek-${name}.webp`), bytes);
    console.log(name, `${(bytes.length / 1024).toFixed(1)} KB`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
