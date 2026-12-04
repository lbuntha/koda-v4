/**
 * Run with `npm run icons` after changing the KD mark in public/favicon.svg.
 * Commit the generated brand assets alongside the source.
 */
import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const publicDir = path.resolve("public");
const out = path.join(publicDir, "icons");
const source = await readFile(path.join(publicDir, "favicon.svg"), "utf8");
const tileSize = 128;
const center = tileSize / 2;
const tile = source.match(/<rect id="koda-tile"[^>]+\/>/)?.[0];
const cornerRadius = /\brx="[0-9.]+"/;
const glyph = source.match(/<path id="koda-glyph"[^>]+\/>/)?.[0];
const mark = source.match(/<svg[^>]*>([\s\S]+)<\/svg>/)?.[1].trim();
if (!tile || !cornerRadius.test(tile) || !glyph || !mark) {
  throw new Error("favicon.svg: missing rounded tile or KD glyph");
}

function render(svg, width) {
  return sharp(Buffer.from(svg), { density: 144 }).resize({ width }).png().toBuffer();
}

function svgImage(width, height, viewBox, markup) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}" role="img" aria-label="Koda">
${markup}
</svg>
`;
}

async function writeSvgAndPng(name, svg, width) {
  await writeFile(path.join(out, `${name}.svg`), svg);
  await writeFile(path.join(out, `${name}.png`), await render(svg, width));
}

for (const size of [64, 192, 512]) {
  await writeFile(path.join(out, `icon-${size}.png`), await render(source, size));
}

// Launchers apply their own mask. The square fills the crop, while the KD
// fits inside the central 40%-radius safe area on Android.
const square = source.replace(tile, tile.replace(cornerRadius, 'rx="0"'));
const maskScale = 0.8;
const shift = center * (1 - maskScale);
const maskable = square.replace(glyph, `<g transform="translate(${shift} ${shift}) scale(${maskScale})">${glyph}</g>`);
for (const size of [192, 512]) {
  await writeFile(path.join(out, `maskable-${size}.png`), await render(maskable, size));
}
await writeFile(path.join(out, "apple-touch-icon.png"), await render(square, 180));

// Android uses the badge's alpha channel. Keep the three cutouts transparent.
const whiteGlyph = glyph.replace(/fill="[^"]+"/, 'fill="#FFFFFF"');
const badge = svgImage(512, 512, "0 0 128 128",
  `  <g transform="translate(${center} ${center}) scale(1.22) translate(-${center} -${center})">${whiteGlyph}</g>`);
await writeFile(path.join(publicDir, "badge.svg"), badge);
await writeFile(path.join(out, "badge-96.png"), await render(badge, 96));

// ICO stores three PNG images for browsers and clients that request favicon.ico.
const faviconSizes = [16, 32, 48];
const faviconImages = await Promise.all(faviconSizes.map(size => render(source, size)));
const directory = Buffer.alloc(6 + 16 * faviconSizes.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(faviconSizes.length, 4);
let imageOffset = directory.length;
for (const [index, size] of faviconSizes.entries()) {
  const entry = 6 + index * 16;
  const image = faviconImages[index];
  directory[entry] = size;
  directory[entry + 1] = size;
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(image.length, entry + 8);
  directory.writeUInt32LE(imageOffset, entry + 12);
  imageOffset += image.length;
}
await writeFile(path.join(publicDir, "favicon.ico"), Buffer.concat([directory, ...faviconImages]));

// Outlined lettering keeps the logo consistent without loading a font.
function wordmark(markup, ink, { width = 250, iconX = 0, letteringX = 94 } = {}) {
  const scale = `scale(${74 / tileSize})`;
  const transform = iconX ? `translate(${iconX} 0) ${scale}` : scale;
  return svgImage(width, 74, `0 0 ${width} 74`, `
  <g transform="${transform}">
    ${markup}
  </g>
  <g transform="translate(${letteringX} 9)" fill="none" stroke="${ink}" stroke-width="7.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 7V47M6 29 28 7M12 23 30 47"/>
    <path transform="translate(1 0)" d="M64 33C64 42 58 48 50 48S36 42 36 33 42 18 50 18 64 24 64 33Z"/>
    <path transform="translate(4 0)" d="M99 33C99 42 93 48 85 48S71 42 71 33 77 18 85 18 99 24 99 33ZM99 7V47"/>
    <path transform="translate(7 0)" d="M135 33C135 42 129 48 121 48S107 42 107 33 113 18 121 18 135 24 135 33ZM135 19V47"/>
  </g>`);
}

const violetGlyph = glyph.replace(/fill="[^"]+"/, 'fill="url(#koda-tile-gradient)"');
for (const [suffix, ink, transparentGlyph] of [
  ["", "#211633", violetGlyph],
  ["-light", "#FFFFFF", whiteGlyph],
]) {
  await writeSvgAndPng(`koda-wordmark${suffix}`, wordmark(mark, ink), 1000);

  const transparentMark = mark.replace(tile, "").replace(/^[ \t]+\n/gm, "").replace(glyph, transparentGlyph);
  await writeSvgAndPng(`koda-kd-transparent${suffix}`, svgImage(512, 512, "0 0 128 128", transparentMark), 512);
  const transparentWordmark = wordmark(transparentMark, ink, { width: 231, iconX: -5, letteringX: 75 });
  await writeSvgAndPng(`koda-wordmark-transparent${suffix}`, transparentWordmark, 1000);
}

await writeFile(path.resolve("src/assets/svg/brand/koda-logo.svg"), source);
console.log("Wrote Koda SVGs, wordmarks, favicon and platform icons");
