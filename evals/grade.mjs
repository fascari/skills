// Deterministic graders for eval scenarios. No model is involved: every verdict
// comes from a command exit code or a regular expression over the files.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT } from '../scripts/lib/skills.mjs';

const SKILL = readFileSync(join(ROOT, 'skills', 'go', 'go-gates', 'SKILL.md'), 'utf8');
const VERSION = SKILL.match(/go-gates@(v\d+\.\d+\.\d+)/)[1];

export const GO_GATES = ['run', `github.com/fascari/go-gates/cmd/go-gates@${VERSION}`];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function globToRegExp(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '(?:.*/)?').replace(/\*/g, '[^/]*');
  return new RegExp(`(?:^|/)${escaped}$`);
}

function filesMatching(dir, glob) {
  const re = globToRegExp(glob);
  return walk(dir).filter((file) => re.test(relative(dir, file)));
}

const graders = {
  gates(dir, { args = [] }) {
    const r = spawnSync('go', [...GO_GATES, 'check', '--root', dir, ...args], { encoding: 'utf8' });
    return { pass: r.status === 0, detail: `${r.stdout}${r.stderr}`.trim().split('\n').slice(-12).join('\n') };
  },
  'file-exists'(dir, { glob }) {
    const found = filesMatching(dir, glob);
    return { pass: found.length > 0, detail: found.length > 0 ? found.map((f) => relative(dir, f)).join(', ') : `no file matches ${glob}` };
  },
  regex(dir, { glob, pattern, expect }) {
    const re = new RegExp(pattern, 'm');
    const hits = filesMatching(dir, glob).filter((file) => re.test(readFileSync(file, 'utf8')));
    const present = hits.length > 0;
    const pass = expect === 'present' ? present : !present;
    return { pass, detail: `${expect} /${pattern}/ in ${glob}: ${present ? `found in ${hits.map((f) => relative(dir, f)).join(', ')}` : 'not found'}` };
  },
};

export function grade(dir, specs) {
  return specs.map((spec) => {
    const fn = graders[spec.type];
    if (!fn) return { grader: spec.type, pass: false, detail: `unknown grader "${spec.type}"` };
    try {
      return { grader: spec.type, ...fn(dir, spec) };
    } catch (error) {
      return { grader: spec.type, pass: false, detail: error.message };
    }
  });
}

export function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}
