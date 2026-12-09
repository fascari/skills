import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
      'modern.go',
      'modern_test.go',
    ]);
    assert.equal(r.code, 1);
    const found = codes(r.out);
    for (const code of ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17']) {
      assert.ok(found.has(code), `expected ${code} to fire`);
    }
  });

  it('fails on hand-written doubles only when the project generates mocks', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      cpSync(join(FIXTURES, 'violations'), dir, { recursive: true });
      const before = sh('style-greps.sh', ['--root', dir, 'rules_test.go']);
      assert.match(before.out, /^WARN\s+S7/m);
      writeFileSync(join(dir, '.mockery.yaml'), 'all: true\n');
      const after = sh('style-greps.sh', ['--root', dir, 'rules_test.go']);
      assert.match(after.out, /^HARD\s+S7/m);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports waived codes as warnings', () => {
    const r = sh('style-greps.sh', ['--root', join(FIXTURES, 'violations'), '--waive', 'S14,S15,S17', 'modern.go']);
    assert.equal(r.code, 0);
    assert.match(r.out, /WARN\s+S14 .*waived by the project/);
  });

  it('skips modern idiom checks the go.mod version does not allow', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      cpSync(join(FIXTURES, 'violations'), dir, { recursive: true });
      writeFileSync(join(dir, 'go.mod'), 'module example.com/violations\n\ngo 1.21\n');
      const found = codes(sh('style-greps.sh', ['--root', dir, 'modern.go', 'modern_test.go']).out);
      for (const code of ['S14', 'S15', 'S16']) assert.equal(found.has(code), false, `${code} must not fire on Go 1.21`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports only added lines with --added', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      const git = (...args) =>
        execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
      git('init', '-q');
      writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
      writeFileSync(join(dir, 'x.go'), 'package x\n\nfunc a() []int {\n\treturn append(append(nil, 1), 2)\n}\n');
      git('add', '-A');
      git('commit', '-q', '-m', 'init');
      writeFileSync(
        join(dir, 'x.go'),
        'package x\n\nfunc a() []int {\n\treturn append(append(nil, 1), 2)\n}\n\nfunc b() []int {\n\treturn append(append(nil, 3), 4)\n}\n',
      );
      const all = sh('style-greps.sh', ['--root', dir, 'x.go']);
      assert.match(all.out, /x\.go:4/);
      const added = sh('style-greps.sh', ['--root', dir, '--added', 'HEAD', 'x.go']);
      assert.doesNotMatch(added.out, /x\.go:4/);
      assert.match(added.out, /HARD\s+S15\s+x\.go:8/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('marks waived warnings', () => {
    const r = sh('style-greps.sh', ['--root', join(FIXTURES, 'violations'), '--waive', 'S11', 'lib.go']);
    assert.match(r.out, /WARN\s+S11 .*waived by the project/);
  });

  it('keeps WARN findings from failing the run', () => {
    const r = sh('style-greps.sh', ['--root', join(FIXTURES, 'violations'), 'warnonly.go']);
    assert.equal(r.code, 0);
    assert.ok(codes(r.out).has('S12'));
    assert.match(r.out, /0 hard, 1 warn/);
  });

  it('stops with a usage error on an unknown --added ref', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      const git = (...args) =>
        execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
      git('init', '-q');
      writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
      writeFileSync(join(dir, 'x.go'), 'package x\n');
      git('add', '-A');
      git('commit', '-q', '-m', 'init');
      const r = sh('style-greps.sh', ['--root', dir, '--added', 'origin/does-not-exist', 'x.go']);
      assert.equal(r.code, 2);
      assert.match(r.out, /--added origin\/does-not-exist is not a commit/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('check.sh', () => {
  const hasGo = spawnSync('go', ['version']).status === 0;
  const hasLint = spawnSync('golangci-lint', ['version']).status === 0;

  it('passes every gate on a clean module', { skip: !hasGo }, () => {
    const r = sh('check.sh', ['--root', join(FIXTURES, 'clean'), '--all', '--race']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /PASS\s+format/);
    assert.match(r.out, /PASS\s+vet/);
    assert.match(r.out, /PASS\s+tests/);
  });

  it('turns a waived golangci-lint gate into a warning', { skip: !hasGo || !hasLint }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      cpSync(join(FIXTURES, 'clean'), dir, { recursive: true });
      writeFileSync(join(dir, 'global.go'), 'package clean\n\nvar counter = 0\n\nfunc Count() int {\n\treturn counter\n}\n');
      const failing = sh('check.sh', ['--root', dir, '--all', '--no-test']);
      assert.match(failing.out, /FAIL\s+lint \(golangci-lint/);
      const waived = sh('check.sh', ['--root', dir, '--all', '--no-test', '--waive', 'golangci-lint']);
      assert.equal(waived.code, 0, waived.out);
      assert.match(waived.out, /WARN\s+lint \(golangci-lint.*waived by the project/);
      assert.match(waived.out, /full output in /);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when the project lint command fails', { skip: !hasGo }, () => {
    const r = sh('check.sh', ['--root', join(FIXTURES, 'clean'), '--all', '--no-test', '--repo-lint', 'false']);
    assert.equal(r.code, 1);
    assert.match(r.out, /FAIL\s+lint \(project: false\)/);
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

  it('stops with a usage error on an unknown --base instead of passing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      const git = (...args) =>
        execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
      git('init', '-q');
      writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
      writeFileSync(join(dir, 'x.go'), 'package x\n\nfunc a( ) {}\n');
      git('add', '-A');
      git('commit', '-q', '-m', 'init');
      const r = sh('check.sh', ['--root', dir, '--base', 'origin/does-not-exist', '--no-test']);
      assert.equal(r.code, 2);
      assert.match(r.out, /--base origin\/does-not-exist is not a commit/);
      assert.doesNotMatch(r.out, /nothing to check/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
