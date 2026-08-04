// Packages project files into downloadable ZIPs in public/:
//   node scripts/make-download-zip.mjs          -> public/paistrack-source.zip
//   node scripts/make-download-zip.mjs dist     -> public/paistrack-dist.zip
// Pure Node — uses built-in zlib (deflate) and a small CRC32 implementation.
import { deflateRawSync } from "node:zlib";
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

const MODE = process.argv[2] === "dist" ? "dist" : "source";
const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(
  ROOT,
  "public",
  MODE === "dist" ? "paistrack-dist.zip" : "paistrack-source.zip",
);
const SRC_ROOT = MODE === "dist" ? join(ROOT, "dist") : ROOT;

const EXCLUDE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".cache"]);
const EXCLUDE_FILES = new Set([
  "paistrack-source.zip",
  "paistrack-dist.zip",
  "paistrack-source.tar.gz",
  ".DS_Store",
  // Secrets stay out of the downloadable package (the deploy key lives in
  // .env.local). Users get .env.example with the non-secret values instead.
  ".env.local",
]);

// ---- CRC32 ----
const crcTable = (() => {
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
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---- DOS date/time ----
function dosDateTime(ms) {
  const d = new Date(ms);
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

// ---- Collect files ----
function collect(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!EXCLUDE_DIRS.has(entry.name)) collect(abs, out);
    } else if (!EXCLUDE_FILES.has(entry.name)) {
      out.push({ abs, rel: relative(SRC_ROOT, abs) });
    }
  }
  return out;
}

// ---- Build zip ----
const files = collect(SRC_ROOT).sort((a, b) => a.rel.localeCompare(b.rel));
const localParts = [];
const central = [];
let offset = 0;

for (const { abs, rel } of files) {
  const data = readFileSync(abs);
  const name = Buffer.from(rel.split(sep).join("/"), "utf8");
  const compressed = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const { time, date } = dosDateTime(statSync(abs).mtimeMs);

  const localHeader = Buffer.alloc(30);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt16LE(0x0800, 6);
  localHeader.writeUInt16LE(8, 8);
  localHeader.writeUInt16LE(time, 10);
  localHeader.writeUInt16LE(date, 12);
  localHeader.writeUInt32LE(crc, 14);
  localHeader.writeUInt32LE(compressed.length, 18);
  localHeader.writeUInt32LE(data.length, 22);
  localHeader.writeUInt16LE(name.length, 26);
  localHeader.writeUInt16LE(0, 28);

  localParts.push(localHeader, name, compressed);

  const centralHeader = Buffer.alloc(46);
  centralHeader.writeUInt32LE(0x02014b50, 0);
  centralHeader.writeUInt16LE(20, 4);
  centralHeader.writeUInt16LE(20, 6);
  centralHeader.writeUInt16LE(0x0800, 8);
  centralHeader.writeUInt16LE(8, 10);
  centralHeader.writeUInt16LE(time, 12);
  centralHeader.writeUInt16LE(date, 14);
  centralHeader.writeUInt32LE(crc, 16);
  centralHeader.writeUInt32LE(compressed.length, 20);
  centralHeader.writeUInt32LE(data.length, 24);
  centralHeader.writeUInt16LE(name.length, 28);
  centralHeader.writeUInt16LE(0, 30);
  centralHeader.writeUInt16LE(0, 32);
  centralHeader.writeUInt16LE(0, 34);
  centralHeader.writeUInt16LE(0, 36);
  centralHeader.writeUInt32LE(0, 38);
  centralHeader.writeUInt32LE(offset, 42);

  central.push(centralHeader, name);
  offset += localHeader.length + name.length + compressed.length;
}

const centralSize = central.reduce((n, p) => n + p.length, 0);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(0, 4);
eocd.writeUInt16LE(0, 6);
eocd.writeUInt16LE(files.length, 8);
eocd.writeUInt16LE(files.length, 10);
eocd.writeUInt32LE(centralSize, 12);
eocd.writeUInt32LE(offset, 16);
eocd.writeUInt16LE(0, 20);

writeFileSync(OUT, Buffer.concat([...localParts, ...central, eocd]));
const size = statSync(OUT).size;
console.log(`Wrote ${OUT} (${(size / 1024).toFixed(1)} KB, ${files.length} files)`);
if (!existsSync(OUT)) process.exit(1);
