// Bakes favicon.png (32x32) from the mouse1 sprite in sprites.js.
// Run from anywhere:  node tools/bake-favicon.mjs
// Re-run whenever mouse1 or the PALETTE changes. No npm packages needed.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SIZE = 32;
const SCALE = 2; // 12 art pixels x 2 = 24 px, centered with 4 px padding

// Load sprites.js with a stub document so its canvas baking doesn't fail.
const stubCanvas = { getContext: () => ({ fillRect() {} }) };
const sandbox = { document: { createElement: () => stubCanvas }, console };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(root, "sprites.js"), "utf8") + "\n;this.__out = { PALETTE, SPRITES };",
  sandbox,
);
const { PALETTE, SPRITES } = sandbox.__out;
const rows = SPRITES.mouse1;

// RGBA pixels, transparent by default.
const pixels = Buffer.alloc(SIZE * SIZE * 4);
const offset = (SIZE - rows.length * SCALE) / 2;
rows.forEach((row, y) => {
  [...row].forEach((ch, x) => {
    const hex = PALETTE[ch];
    if (!hex) return; // "." = see-through
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (let dy = 0; dy < SCALE; dy++) {
      for (let dx = 0; dx < SCALE; dx++) {
        const i = ((offset + y * SCALE + dy) * SIZE + offset + x * SCALE + dx) * 4;
        pixels.set([...rgb, 255], i);
      }
    }
  });
});

// Minimal PNG encoder: signature + IHDR + IDAT + IEND.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type: RGBA
// compression, filter, interlace = 0

// Each scanline starts with filter byte 0 (none).
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  pixels.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outPath = path.join(root, "favicon.png");
fs.writeFileSync(outPath, png);
console.log(`Wrote ${path.relative(root, outPath)} (${SIZE}x${SIZE}, ${png.length} bytes)`);
