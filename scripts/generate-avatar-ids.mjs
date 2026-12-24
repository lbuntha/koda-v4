/** Tells the server which avatars exist: src/lib/avatars.ts → server/app/avatars.json (checked by src/lib/avatars.test.ts). */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { AVATARS } = await tsImport("../src/lib/avatars.ts", import.meta.url);
await writeFile(path.join(root, "server", "app", "avatars.json"), `${JSON.stringify(AVATARS.map((a) => a.id))}\n`);
console.log(`${AVATARS.length} avatars written for the server`);
