import { existsSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const MANIFEST_FILE = '.fascari-skills.json';

export function readManifest(dir) {
  const file = join(dir, MANIFEST_FILE);
  if (!existsSync(file)) return { version: 1, installed: {} };
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    return { version: 1, installed: data.installed ?? {} };
  } catch {
    throw new Error(`cannot parse ${file}; fix or delete it`);
  }
}

export function writeManifest(dir, manifest) {
  const file = join(dir, MANIFEST_FILE);
  if (Object.keys(manifest.installed).length === 0) {
    rmSync(file, { force: true });
    return;
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}
