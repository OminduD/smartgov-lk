// Packages the CivicReady browser extension:
//  1. public/downloads/civicready-extension.zip: unzips to civicready-extension/ (manifest.json inside),
//     ready for chrome://extensions → Load unpacked.
//  2. public/demo/ext/: the content script and its modules, so the practice form can run the real
//     extension code in the page (?demo=1) without installing anything.
// Node built-ins only. Run: npm run package:extension
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const extensionDir = join(root, 'extension');
export const zipFolder = 'civicready-extension';
const zipPath = join(root, 'public/downloads/civicready-extension.zip');
const demoDir = join(root, 'public/demo/ext');
/** Files the demo page loads: the content script and the modules it imports. */
export const demoFiles = ['content.js', 'lib/formats.js', 'lib/i18n.js'];

/** Extension files to ship, as forward-slash paths relative to extension/. Tests and docs stay out. */
export function extensionFiles(dir = extensionDir) {
  const files = [];
  const walk = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (!/\.test\.ts$/.test(entry.name) && entry.name !== 'README.md') files.push(relative(dir, path).split('\\').join('/'));
    }
  };
  walk(dir);
  return files.sort();
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** @param {Uint8Array} bytes */
export function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * A minimal zip (deflate, UTF-8 names, no zip64). A fixed timestamp keeps the output byte-for-byte reproducible.
 * @param {{ name: string, data: Uint8Array }[]} entries
 */
export function buildZip(entries) {
  const time = 0; // 00:00:00
  const date = ((2026 - 1980) << 9) | (1 << 5) | 1; // 2026-01-01
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, 'utf8');
    const compressed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBytes, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    // extra length, comment length, disk number, internal attributes, external attributes: all 0
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + compressed.length;
  }
  const centralDir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralDir, end]);
}

export function packageExtension() {
  const files = extensionFiles();
  if (!files.includes('manifest.json')) throw new Error('extension/manifest.json is missing');
  const zip = buildZip(files.map((file) => ({ name: `${zipFolder}/${file}`, data: readFileSync(join(extensionDir, file)) })));
  mkdirSync(dirname(zipPath), { recursive: true });
  writeFileSync(zipPath, zip);

  rmSync(demoDir, { recursive: true, force: true });
  for (const file of demoFiles) {
    mkdirSync(dirname(join(demoDir, file)), { recursive: true });
    copyFileSync(join(extensionDir, file), join(demoDir, file));
  }
  return { zipPath, bytes: zip.length, files: files.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { bytes, files } = packageExtension();
  console.log(`civicready-extension.zip: ${files} files, ${(bytes / 1024).toFixed(1)} kB → public/downloads/; demo scripts → public/demo/ext/`);
}
