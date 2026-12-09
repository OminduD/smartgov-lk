import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { buildZip, crc32, demoFiles, extensionFiles, zipFolder } from './package.mjs';

/** Reads a zip through its central directory, checking every entry's CRC. */
function readZip(zip: Buffer) {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0, 'end of central directory');
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const entries = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    assert.equal(zip.readUInt32LE(at), 0x02014b50);
    const crc = zip.readUInt32LE(at + 16);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = inflateRawSync(zip.subarray(start, start + size));
    assert.equal(crc32(data), crc, `${name} CRC`);
    entries.set(name, data);
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return entries;
}

test('crc32 matches the standard check value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});

test('the zip round-trips, including UTF-8 names and empty files', () => {
  const zip = buildZip([
    { name: 'a/hello.txt', data: Buffer.from('hello hello hello') },
    { name: 'a/සිංහල.txt', data: Buffer.from('தமிழ்') },
    { name: 'a/empty', data: Buffer.alloc(0) },
  ]);
  const entries = readZip(zip);
  assert.equal(entries.get('a/hello.txt')?.toString(), 'hello hello hello');
  assert.equal(entries.get('a/සිංහල.txt')?.toString(), 'தமிழ்');
  assert.equal(entries.get('a/empty')?.length, 0);
});

test('the extension package holds the manifest and everything it names, but no tests or docs', () => {
  const files = extensionFiles();
  assert.ok(files.includes('manifest.json'));
  assert.ok(files.every((file) => !file.endsWith('.test.ts') && file !== 'README.md'));
  const manifest = JSON.parse(buildZipEntry(files, 'manifest.json'));
  const named = [
    manifest.background.service_worker, manifest.action.default_popup,
    ...manifest.content_scripts.flatMap((script: { js: string[] }) => script.js),
    ...Object.values(manifest.icons as Record<string, string>),
    ...manifest.web_accessible_resources.flatMap((item: { resources: string[] }) => item.resources),
  ];
  for (const file of [...named, ...demoFiles]) assert.ok(files.includes(file), `${file} is packaged`);
});

function buildZipEntry(files: string[], wanted: string) {
  const entries = readZip(buildZip(files.map((file) => ({
    name: `${zipFolder}/${file}`, data: readFileSync(new URL(`../../extension/${file}`, import.meta.url)),
  }))));
  assert.ok([...entries.keys()].every((name) => name.startsWith(`${zipFolder}/`)), 'everything sits in one folder');
  return entries.get(`${zipFolder}/${wanted}`)!.toString('utf8');
}
