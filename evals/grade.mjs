// Deterministic graders for eval scenarios. No model is involved: every verdict
// comes from a command exit code or a regular expression over the files.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { ROOT } from '../scripts/lib/skills.mjs';

// Set GO_GATES_VERSION to compare runs made at different times against the same rules.
const VERSION = process.env.GO_GATES_VERSION || 'latest';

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
  // Runs tests the agent never saw, on a copy, so the graded directory stays as the agent left it.
  acceptance(dir, { suite }) {
    const copy = mkdtempSync(join(tmpdir(), 'eval-acceptance-'));
    try {
      cpSync(dir, copy, { recursive: true });
      cpSync(join(ROOT, 'evals', 'fixtures', 'acceptance', suite), join(copy, 'internal', 'acceptance'), { recursive: true });
      const r = spawnSync('go', ['test', '-race', '-count=1', './internal/acceptance'], { cwd: copy, encoding: 'utf8' });
      const failed = [...`${r.stdout}`.matchAll(/^\s*--- FAIL: (\S+)/gm)].map((m) => m[1]);
      return { pass: r.status === 0, detail: r.status === 0 ? 'all passed' : `failed: ${failed.join(', ') || `${r.stdout}${r.stderr}`.trim().slice(0, 400)}` };
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  },
  // Limits what one receiver type may own, the countable side of Divergent Change.
  'methods-per-type'(dir, { max }) {
    const counts = new Map();
    for (const file of filesMatching(dir, '*.go').filter((f) => !f.endsWith('_test.go'))) {
      for (const m of readFileSync(file, 'utf8').matchAll(/^func \(\w* ?\*?(\w+)(?:\[\w+\])?\)/gm)) {
        const key = `${relative(dir, file).replace(/\/[^/]+$/, '')}.${m[1]}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    const over = [...counts].filter(([, n]) => n > max).map(([type, n]) => `${type} ${n}`);
    return { pass: over.length === 0, detail: over.length === 0 ? `no type over ${max}` : over.join(', ') };
  },
  'comment-lines'(dir, { max }) {
    const over = [];
    for (const file of filesMatching(dir, '*.go')) {
      let run = 0;
      readFileSync(file, 'utf8').split('\n').concat('').forEach((line, i) => {
        if (/^\s*\/\/(?!go:)/.test(line)) run += 1;
        else {
          if (run > max) over.push(`${relative(dir, file)}:${i - run + 1} (${run})`);
          run = 0;
        }
      });
    }
    return { pass: over.length === 0, detail: over.length === 0 ? `no comment over ${max} lines` : over.join(', ') };
  },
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
