// Generates PWA icons as real PNGs without any dependencies.
// Usage: node scripts/generate-icons.mjs
// Writes public/icons/icon-192.png, icon-512.png, maskable-512.png
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "public", "icons");

// ---- tiny PNG encoder -------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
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

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  // raw scanlines: filter byte 0 + pixels
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- icon drawing -----------------------------------------------------------
const CORAL = [255, 122, 89]; // #ff7a59
const CORAL_DARK = [235, 92, 58];
const WHITE = [255, 255, 255];

function inRoundedRect(x, y, S, r, inset) {
  const L = inset;
  const T = inset;
  const R = S - inset;
  const B = S - inset;
  if (x < L || x > R || y < T || y > B) return false;
  const cx = Math.min(Math.max(x, L + r), R - r);
  const cy = Math.min(Math.max(y, T + r), B - r);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

// The ₹ glyph as simple geometry (stem + 3 bars), scaled for size S.
function inRupeeGlyph(x, y, S) {
  const cx = S / 2;
  const cy = S / 2;
  const u = S / 512; // unit scale
  // relative to center
  const rx = (x - cx) / u;
  const ry = (y - cy) / u;
  const inRect = (x0, y0, x1, y1) => rx >= x0 && rx <= x1 && ry >= y0 && ry <= y1;
  // stem
  if (inRect(-26, -110, 4, 130)) return true;
  // top bar
  if (inRect(-78, -110, 38, -82)) return true;
  // middle bar
  if (inRect(-90, -42, 58, -14)) return true;
  // bottom bar
  if (inRect(-102, 26, 78, 54)) return true;
  return false;
}

function makeIcon(S, { maskable = false } = {}) {
  const px = Buffer.alloc(S * S * 4);
  const inset = maskable ? 0 : S * 0.06;
  const glyphScale = maskable ? 0.72 : 0.92;
  const r = S * (maskable ? 0 : 0.22);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      // subtle vertical gradient on the clay button
      const t = y / S;
      let bg = [
        Math.round(CORAL[0] + (CORAL_DARK[0] - CORAL[0]) * t),
        Math.round(CORAL[1] + (CORAL_DARK[1] - CORAL[1]) * t),
        Math.round(CORAL[2] + (CORAL_DARK[2] - CORAL[2]) * t),
      ];
      let a = 0;
      if (maskable || inRoundedRect(x, y, S, r, inset)) {
        a = 255;
      }
      // glyph
      if (a === 255 && inRupeeGlyph(x, y, S / glyphScale)) {
        bg = WHITE;
      }
      px[i] = bg[0];
      px[i + 1] = bg[1];
      px[i + 2] = bg[2];
      px[i + 3] = a;
    }
  }
  return encodePNG(S, S, px);
}

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "icon-192.png"), makeIcon(192));
writeFileSync(join(OUT, "icon-512.png"), makeIcon(512));
writeFileSync(join(OUT, "maskable-512.png"), makeIcon(512, { maskable: true }));
console.log("Icons written to", OUT);
