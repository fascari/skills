import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const IGNORED = new Set(['.git', '.DS_Store', '__pycache__']);

function collect(dir, prefix = '') {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED.has(entry.name)) continue;
    const full = join(dir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    let stat;
    try {
      stat = statSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory()) out.push(...collect(full, rel));
    else out.push({ rel, full });
  }
  return out;
}

// Content hash of a skill directory: path, length and content of every file in
// sorted order, with CRLF normalized in text files. Stable across copy and link
// installs, so it detects local edits.
export function hashDir(dir) {
  const files = collect(dir).sort((a, b) => Buffer.compare(Buffer.from(a.rel), Buffer.from(b.rel)));
  const hash = createHash('sha256');
  for (const { rel, full } of files) {
    let content = readFileSync(full);
    if (!content.includes(0)) content = Buffer.from(content.toString('utf8').replace(/\r\n/g, '\n'));
    hash.update(rel);
    hash.update('\0');
    hash.update(String(content.length));
    hash.update('\0');
    hash.update(content);
  }
  return hash.digest('hex');
}

export function lexists(path) {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}
