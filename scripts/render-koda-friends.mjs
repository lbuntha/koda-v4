// Run after build-koda-friends.mjs. Both stills come from the same posed runtime model.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const chrome = process.env.CHROME_PATH || (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome");
const models = new URL("../src/assets/models/", import.meta.url);
const ids = ["bear", "bunny", "fox", "penguin", "owl"];
const stem = id => id === "bear" ? "koda" : "koda-" + id;
const data = Object.fromEntries(ids.map(id => [id, readFileSync(new URL(stem(id)+".glb", models), "base64")]));
const temp = mkdtempSync(join(tmpdir(), "friend-render-"));
try {
  await build({
    entryPoints: [new URL("./friend-studio.js", import.meta.url).pathname],
    bundle: true, outfile: join(temp, "studio.js"),
  });
  const page = join(temp, "index.html");
  writeFileSync(page, '<body><script>window.models='+JSON.stringify(data)+'</script><script src="studio.js"></script>');
  const html = execFileSync(chrome, [
    "--headless", "--enable-unsafe-swiftshader", "--user-data-dir="+join(temp,"profile"),
    "--dump-dom", pathToFileURL(page).href,
  ], { encoding:"utf8", maxBuffer: 16*1024*1024 });
  const images = [...html.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)];
  if (images.length !== ids.length*2) throw new Error("Incomplete render: "+html.slice(0,160));
  ids.forEach((id,i) => {
    writeFileSync(new URL("full-body/koda-full-"+id+".webp",models), Buffer.from(images[2*i][1],"base64"));
    writeFileSync(new URL(stem(id)+"-portrait.webp",models), Buffer.from(images[2*i+1][1],"base64"));
  });
} finally {
  rmSync(temp,{recursive:true,force:true});
}
