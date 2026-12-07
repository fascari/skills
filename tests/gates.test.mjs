import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ROOT } from '../scripts/lib/skills.mjs';

const GATES = join(ROOT, 'skills', 'go', 'go-gates', 'scripts');
const FIXTURES = join(ROOT, 'evals', 'fixtures', 'go-gates');

function sh(script, args, cwd = ROOT) {
  const r = spawnSync('bash', [join(GATES, script), ...args], { cwd, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

const codes = (out) => new Set([...out.matchAll(/^(?:HARD|WARN)\s+(S\d+)/gm)].map((m) => m[1]));

describe('style-greps', () => {
  it('passes the clean fixture', () => {
    const r = sh('style-greps.sh', ['--root', join(FIXTURES, 'clean'), 'loan.go', 'loan_test.go']);
    assert.equal(r.code, 0);
    assert.match(r.out, /0 hard, 0 warn/);
  });

  it('fires every check on the violations fixture and fails on hard findings', () => {
    const r = sh('style-greps.sh', [
      '--root',
      join(FIXTURES, 'violations'),
      'bad_name.go',
      'export_test.go',
      'rules_test.go',
      'lib.go',
    ]);
    assert.equal(r.code, 1);
    const found = codes(r.out);
    for (const code of ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13']) {
      assert.ok(found.has(code), `expected ${code} to fire`);
    }
  });

  it('keeps WARN findings from failing the run', () => {
    const r = sh('style-greps.sh', ['--root', join(FIXTURES, 'violations'), 'warnonly.go']);
    assert.equal(r.code, 0);
    assert.ok(codes(r.out).has('S12'));
    assert.match(r.out, /0 hard, 1 warn/);
  });
});

describe('check.sh', () => {
  const hasGo = spawnSync('go', ['version']).status === 0;

  it('passes every gate on a clean module', { skip: !hasGo }, () => {
    const r = sh('check.sh', ['--root', join(FIXTURES, 'clean'), '--all', '--race']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /PASS\s+format/);
    assert.match(r.out, /PASS\s+vet/);
    assert.match(r.out, /PASS\s+tests/);
  });

  it('reports nothing to do when no Go files changed', { skip: !hasGo }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      const git = (...args) =>
        execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
      git('init', '-q');
      writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.22\n');
      writeFileSync(join(dir, 'x.go'), 'package x\n');
      git('add', '-A');
      git('commit', '-q', '-m', 'init');
      const r = sh('check.sh', ['--root', dir]);
      assert.equal(r.code, 0);
      assert.match(r.out, /no changed Go files/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses a directory that is not a module', () => {
    const r = sh('check.sh', ['--root', ROOT]);
    assert.equal(r.code, 2);
  });
});
