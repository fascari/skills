import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { ROOT, listFiles } from '../scripts/lib/skills.mjs';
import { GO_GATES, grade } from '../evals/grade.mjs';

const EVALS = join(ROOT, 'evals');
const config = JSON.parse(readFileSync(join(EVALS, 'scenarios.json'), 'utf8'));
const hasGoGates = spawnSync('go', [...GO_GATES, 'version']).status === 0;

function workdir(solution) {
  const dir = mkdtempSync(join(tmpdir(), 'fs-eval-'));
  cpSync(join(EVALS, config.project), dir, { recursive: true });
  if (solution) cpSync(join(EVALS, 'fixtures', 'solutions', solution), dir, { recursive: true });
  return dir;
}

describe('scenarios', () => {
  it('declare unique ids, a prompt and graders', () => {
    const ids = new Set();
    for (const s of config.scenarios) {
      assert.ok(!ids.has(s.id), `duplicate scenario ${s.id}`);
      ids.add(s.id);
      assert.ok(s.prompt.length > 20);
      assert.ok(s.graders.length > 0);
    }
  });
});

describe('graders discriminate on the testing-table scenario', { skip: !hasGoGates }, () => {
  const scenario = config.scenarios.find((s) => s.id === 'testing-table');

  it('pass a solution that follows go-testing', () => {
    const dir = workdir('testing-table/good');
    try {
      const results = grade(dir, scenario.graders);
      const failed = results.filter((r) => !r.pass);
      assert.deepEqual(failed, [], JSON.stringify(failed, null, 2));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fail a solution that breaks the rules', () => {
    const dir = workdir('testing-table/bad');
    try {
      const results = grade(dir, scenario.graders);
      assert.ok(results.some((r) => !r.pass), 'a bad solution must fail at least one grader');
      assert.equal(results.find((r) => r.grader === 'gates').pass, false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fail when the agent wrote nothing', () => {
    const dir = workdir(null);
    try {
      const results = grade(dir, scenario.graders);
      assert.equal(results.find((r) => r.grader === 'file-exists').pass, false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('go-gates version', () => {
  it('is written in the go-gates skill only', () => {
    const pinned = [join(ROOT, 'skills'), EVALS]
      .flatMap((dir) => listFiles(dir))
      .filter((file) => !file.includes(`${join(EVALS, 'results')}`))
      .filter((file) => /go-gates@v\d/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(ROOT, file));
    assert.deepEqual(pinned, [join('skills', 'go', 'go-gates', 'SKILL.md')]);
  });

  it('is the one the grader runs', () => {
    const skill = readFileSync(join(ROOT, 'skills', 'go', 'go-gates', 'SKILL.md'), 'utf8');
    assert.ok(skill.includes(GO_GATES[1]), `${GO_GATES[1]} is not in the go-gates skill`);
  });
});

describe('runner', () => {
  it('lists the planned runs on --dry-run without spending anything', () => {
    const r = spawnSync('node', [join(EVALS, 'run.mjs'), '--dry-run', '--scenario', 'testing-table'], { encoding: 'utf8' });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /would run: testing-table \/ without/);
    assert.match(r.stdout, /would run: testing-table \/ with /);
  });

  it('provides skills and the setup instruction block for with-setup', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-eval-runner-'));
    const marker = join(dir, 'condition-status');
    const command = `test -f AGENTS.md && grep -q 'go-skills:start' AGENTS.md && test -f .agents/skills/go-style/SKILL.md; echo $? > '${marker}'`;
    try {
      const r = spawnSync('node', [
        join(EVALS, 'run.mjs'),
        '--provider', 'opencode',
        '--condition', 'with-setup',
        '--scenario', 'testing-table',
        '--agent-cmd', command,
      ], { encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(readFileSync(marker, 'utf8').trim(), '0');
      assert.match(readFileSync(join(EVALS, 'fixtures', 'setup', 'AGENTS.md'), 'utf8'), /go-skills:start/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
