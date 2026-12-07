import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export const ROOT = new URL('../../', import.meta.url).pathname.replace(/\/$/, '');

// Skills that are not part of the default install.
export const OPT_IN = new Set(['go-service-architecture']);

export function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!match) return null;
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (m) data[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return { data, body: text.slice(match[0].length) };
}

// Finds skills laid out as skills/<group>/<name>/SKILL.md.
export function discoverSkills(root = ROOT) {
  const base = join(root, 'skills');
  const skills = [];
  for (const group of readdirSync(base, { withFileTypes: true })) {
    if (!group.isDirectory()) continue;
    for (const entry of readdirSync(join(base, group.name), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = join(base, group.name, entry.name);
      const file = join(dir, 'SKILL.md');
      try {
        statSync(file);
      } catch {
        continue;
      }
      const text = readFileSync(file, 'utf8');
      const fm = parseFrontmatter(text);
      skills.push({
        group: group.name,
        dirName: entry.name,
        dir,
        path: relative(root, dir),
        file,
        text,
        frontmatter: fm ? fm.data : null,
      });
    }
  }
  return skills.sort((a, b) => a.group.localeCompare(b.group) || a.dirName.localeCompare(b.dirName));
}

export function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

export function buildCatalog(root = ROOT) {
  return {
    skills: discoverSkills(root).map((s) => ({
      name: s.frontmatter?.name ?? s.dirName,
      group: s.group,
      path: s.path,
      default: !OPT_IN.has(s.dirName),
      invocation: s.frontmatter?.['disable-model-invocation'] === 'true' ? 'user' : 'model',
      description: s.frontmatter?.description ?? '',
    })),
  };
}
