import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { ROOT } from '../scripts/lib/skills.mjs';

const GATES = join(ROOT, 'skills', 'go', 'go-gates', 'scripts');
const FIXTURES = join(ROOT, 'evals', 'fixtures', 'go-gates');

// An empty config dir, so a run never reads the developer's own repo configs.
const EMPTY_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'fs-gates-empty-'));
after(() => rmSync(EMPTY_CONFIG_DIR, { recursive: true, force: true }));

function sh(script, args, cwd = ROOT, env = {}) {
  const r = spawnSync('bash', [join(GATES, script), ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, AGENT_SKILLS_CONFIG_DIR: EMPTY_CONFIG_DIR, ...env },
  });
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
      'goroutine.go',
    ]);
    assert.equal(r.code, 1);
    const found = codes(r.out);
    for (const code of ['S2', 'S3', 'S5', 'S6', 'S7', 'S9', 'S10', 'S11', 'S12', 'S13', 'S15', 'S17', 'S18']) {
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
    const r = sh('style-greps.sh', ['--root', join(FIXTURES, 'violations'), '--waive', 'S15,S17', 'modern.go']);
    assert.equal(r.code, 0);
    assert.match(r.out, /WARN\s+S15 .*waived by the project/);
  });

  it('skips modern idiom checks the go.mod version does not allow', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      cpSync(join(FIXTURES, 'violations'), dir, { recursive: true });
      writeFileSync(join(dir, 'go.mod'), 'module example.com/violations\n\ngo 1.21\n');
      const found = codes(sh('style-greps.sh', ['--root', dir, 'modern.go', 'modern_test.go']).out);
      for (const code of ['S15']) assert.equal(found.has(code), false, `${code} must not fire on Go 1.21`);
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

  it('flags a goroutine without recover and clears one that recovers', () => {
    const r = sh('style-greps.sh', ['--root', join(FIXTURES, 'violations'), 'goroutine.go']);
    assert.match(r.out, /WARN\s+S18\s+goroutine\.go:8\b/);
    assert.doesNotMatch(r.out, /S18\s+goroutine\.go:18\b/);
  });

  it('accepts a goroutine that calls a same-package function which recovers', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
      writeFileSync(
        join(dir, 'x.go'),
        'package x\n\nimport "sync"\n\nfunc safely(f func() error) (err error) {\n\tdefer func() {\n\t\t_ = recover()\n\t}()\n\treturn f()\n}\n\nfunc run(wg *sync.WaitGroup) {\n\twg.Go(func() {\n\t\t_ = safely(work)\n\t})\n\twg.Go(func() {\n\t\twork()\n\t})\n}\n\nfunc work() error { return nil }\n',
      );
      const r = sh('style-greps.sh', ['--root', dir, 'x.go']);
      assert.doesNotMatch(r.out, /S18\s+x\.go:13\b/);
      assert.match(r.out, /WARN\s+S18\s+x\.go:16\b/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('leaves goroutines alone in package main and in tests', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    try {
      writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
      writeFileSync(join(dir, 'main.go'), 'package main\n\nfunc main() {\n\tgo func() {\n\t\twork()\n\t}()\n}\n\nfunc work() {}\n');
      writeFileSync(join(dir, 'x_test.go'), 'package main\n\nfunc a() {\n\tgo func() {\n\t\twork()\n\t}()\n}\n');
      const r = sh('style-greps.sh', ['--root', dir, 'main.go', 'x_test.go']);
      assert.doesNotMatch(r.out, /S18/);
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
    assert.match(r.out, /FAIL\s+project check: false/);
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

const has = (cmd) => spawnSync('sh', ['-c', `command -v ${cmd}`]).status === 0;

describe('check.sh project checks', () => {
  const repo = () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    const git = (...args) =>
      execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
    git('init', '-q', '-b', 'main');
    writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
    writeFileSync(join(dir, 'a.go'), 'package x\n');
    writeFileSync(join(dir, 'ci.yml'), 'steps: []\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'init');
    writeFileSync(join(dir, 'a.go'), 'package x\n\nfunc F() {}\n');
    return dir;
  };

  it('runs every recorded CI check and reports one that only runs in CI as not run', () => {
    const dir = repo();
    try {
      const r = sh('check.sh', ['--root', dir, '--no-test', '--repo-lint', 'true', '--repo-lint', 'echo boom && false', '--ci-only', 'image build']);
      assert.equal(r.code, 1);
      assert.match(r.out, /PASS\s+project check: true/);
      assert.match(r.out, /FAIL\s+project check: echo boom/);
      assert.match(r.out, /NOT RUN\s+CI check: image build \(runs only in CI\)/);
      assert.match(r.out, /1 CI-only check\(s\) not run/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('says the CI checks are unknown when none were recorded', () => {
    const dir = repo();
    try {
      const r = sh('check.sh', ['--root', dir, '--no-test']);
      assert.match(r.out, /SKIPPED\s+project checks: none recorded/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('warns when a CI file changed after the checks were recorded', () => {
    const dir = repo();
    try {
      const stale = sh('check.sh', ['--root', dir, '--no-test', '--ci-source', 'ci.yml', '--config-date', '2000-01-01']);
      assert.match(stale.out, /WARN\s+CI file ci\.yml changed on \d{4}-\d{2}-\d{2}, after the checks were recorded on 2000-01-01/);
      const fresh = sh('check.sh', ['--root', dir, '--no-test', '--ci-source', 'ci.yml', '--config-date', '2999-01-01']);
      assert.doesNotMatch(fresh.out, /CI file ci\.yml changed/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('check.sh repo config', () => {
  const GO_SECTION = [
    '## Go',
    'Go version: 1.26',
    'CI checks:',
    '- echo first-check (CI: ci.yml:3)',
    '- CI only: image build (CI: ci.yml:9), needs the registry',
    '- echo second-check',
    'CI sources: ci.yml other.yml',
    'Test: go test ./...',
    'Waivers:',
    '- S7: hand-written doubles, per CODEOWNERS:24',
    '- gochecknoglobals: package level vars, per lint.yml:2',
    'Updated: 2000-01-01',
    '',
  ].join('\n');

  const setup = (remote = '') => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    const cfgDir = mkdtempSync(join(tmpdir(), 'fs-gates-cfg-'));
    const git = (...args) =>
      execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
    git('init', '-q', '-b', 'main');
    if (remote) git('remote', 'add', 'origin', remote);
    writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
    writeFileSync(join(dir, 'a.go'), 'package x\n');
    writeFileSync(join(dir, 'ci.yml'), 'steps: []\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'init');
    writeFileSync(join(dir, 'a.go'), 'package x\n\nfunc F() {}\n');
    mkdirSync(join(cfgDir, 'repos'));
    return { dir, cfgDir, env: { AGENT_SKILLS_CONFIG_DIR: cfgDir } };
  };
  const cleanup = (...dirs) => dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));

  it('turns the checks, CI-only check, source, date and waivers of the config into gates', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      const file = join(cfgDir, 'repos', 'acme-widgets.md');
      writeFileSync(file, `# acme-widgets\n\n${GO_SECTION}\n## Branch\nName: x\n`);
      const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.match(r.out, new RegExp(`^config: ${file}$`, 'm'));
      assert.match(r.out, /PASS\s+project check: echo first-check$/m);
      assert.match(r.out, /PASS\s+project check: echo second-check$/m);
      assert.match(r.out, /NOT RUN\s+CI check: image build \(runs only in CI\)/);
      assert.match(r.out, /WARN\s+CI file ci\.yml changed on \d{4}-\d{2}-\d{2}, after the checks were recorded on 2000-01-01/);
      assert.doesNotMatch(r.out, /CI file other\.yml changed/);
      assert.match(r.out, /1 CI-only check\(s\) not run/);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('passes the waivers of the config on to the style greps', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      writeFileSync(join(cfgDir, 'repos', 'acme-widgets.md'), GO_SECTION);
      writeFileSync(join(dir, 'a_test.go'), 'package x\n\ntype fakeRepo struct{}\n');
      const waived = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.match(waived.out, /WARN\s+S7 .*waived by the project/);
      const direct = sh('check.sh', ['--root', dir, '--no-test', '--no-config'], ROOT, env);
      assert.doesNotMatch(direct.out, /waived by the project/);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('reads "Waivers: none" as no waivers and keeps Branch lines out of the checks', () => {
    const { dir, cfgDir, env } = setup('https://example.com/acme/widgets.git');
    try {
      writeFileSync(
        join(cfgDir, 'repos', 'acme-widgets.md'),
        '## Go\nCI checks:\n- echo only-check (CI: ci.yml:1)\nWaivers: none\nUpdated: 2999-01-01\n\n## Branch\nCI checks:\n- echo leaked\nWaivers:\n- S7: leaked\n',
      );
      const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.match(r.out, /PASS\s+project check: echo only-check$/m);
      assert.doesNotMatch(r.out, /leaked/);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('says so when there is no config file, and keeps the SKIPPED line', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.match(r.out, /^config: none \(run the setup-go-skills skill\)$/m);
      assert.match(r.out, /SKIPPED\s+project checks: none recorded/);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('says so when there is no origin remote', () => {
    const { dir, cfgDir, env } = setup();
    try {
      const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.match(r.out, /^config: none \(run the setup-go-skills skill\)$/m);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('finds the same file for an ssh, scp-like and https origin', () => {
    for (const remote of [
      'git@example.com:acme/widgets.git',
      'ssh://git@example.com:22/acme/widgets.git',
      'https://example.com/acme/widgets.git',
      'https://example.com/acme/widgets',
    ]) {
      const { dir, cfgDir, env } = setup(remote);
      try {
        writeFileSync(join(cfgDir, 'repos', 'acme-widgets.md'), GO_SECTION);
        const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
        assert.match(r.out, new RegExp(`^config: ${join(cfgDir, 'repos', 'acme-widgets.md')}$`, 'm'), remote);
      } finally {
        cleanup(dir, cfgDir);
      }
    }
  });

  it('reports a config file without a Go section', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      writeFileSync(join(cfgDir, 'repos', 'acme-widgets.md'), '## Branch\nName: x\n');
      const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.match(r.out, /^config: none \(.*has no ## Go section/m);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('uses the file named by --config, and a missing one is a usage error', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      const file = join(cfgDir, 'custom.md');
      writeFileSync(file, '## Go\nCI checks:\n- echo from-custom\n');
      const r = sh('check.sh', ['--root', dir, '--no-test', '--config', file], ROOT, env);
      assert.match(r.out, new RegExp(`^config: ${file}$`, 'm'));
      assert.match(r.out, /PASS\s+project check: echo from-custom$/m);
      const missing = sh('check.sh', ['--root', dir, '--no-test', '--config', join(cfgDir, 'nope.md')], ROOT, env);
      assert.equal(missing.code, 2);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('stops with a usage error on a recorded check that holds a placeholder', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      writeFileSync(
        join(cfgDir, 'repos', 'acme-widgets.md'),
        '## Go\nCI checks:\n- echo ok (CI: ci.yml:1)\n- tools/check.sh ./<service>/... (CI: ci.yml:2)\nUpdated: 2999-01-01\n',
      );
      const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.equal(r.code, 2);
      assert.match(r.out, /placeholder, which cannot run as written: tools\/check\.sh \.\/<service>\/\.\.\./);
      assert.doesNotMatch(r.out, /PASS|FAIL/);
      const bypass = sh('check.sh', ['--root', dir, '--no-test', '--repo-lint', 'true'], ROOT, env);
      assert.equal(bypass.code, 0, bypass.out);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('ignores the file with --no-config', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      writeFileSync(join(cfgDir, 'repos', 'acme-widgets.md'), GO_SECTION);
      const r = sh('check.sh', ['--root', dir, '--no-test', '--no-config'], ROOT, env);
      assert.match(r.out, /^config: none \(--no-config\)$/m);
      assert.doesNotMatch(r.out, /echo first-check/);
    } finally {
      cleanup(dir, cfgDir);
    }
  });

  it('does not read the file when a check flag is given', () => {
    const { dir, cfgDir, env } = setup('git@example.com:acme/widgets.git');
    try {
      writeFileSync(join(cfgDir, 'repos', 'acme-widgets.md'), GO_SECTION);
      const r = sh('check.sh', ['--root', dir, '--no-test', '--repo-lint', 'echo explicit'], ROOT, env);
      assert.match(r.out, /^config: not read/m);
      assert.match(r.out, /PASS\s+project check: echo explicit$/m);
      assert.doesNotMatch(r.out, /echo first-check/);
      assert.doesNotMatch(r.out, /image build/);
    } finally {
      cleanup(dir, cfgDir);
    }
  });
});

describe('check.sh golangci scope', { skip: !has('golangci-lint') }, () => {
  it('reports findings on added lines and files only, not on old code of a changed package', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    let link = '';
    try {
      const git = (...args) =>
        execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
      git('init', '-q', '-b', 'main');
      writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
      writeFileSync(join(dir, 'old.go'), 'package x\n\nvar Old = 1\n');
      git('add', '-A');
      git('commit', '-q', '-m', 'init');
      writeFileSync(join(dir, 'old.go'), 'package x\n\nvar Old = 1\n\nvar Edited = 2\n');
      writeFileSync(join(dir, 'new.go'), 'package x\n\nvar Fresh = 3\n');
      // Through a symlink: golangci's --new-from-merge-base reports nothing from one.
      link = `${dir}-link`;
      symlinkSync(dir, link);
      const r = sh('check.sh', ['--root', link, '--no-test']);
      const log = /full output in (\S+)/.exec(r.out)?.[1];
      const detail = `${r.out}${log ? readFileSync(log, 'utf8') : ''}`;
      assert.match(detail, /old\.go:5/);
      assert.match(detail, /new\.go:3/);
      assert.doesNotMatch(detail, /old\.go:3/);
    } finally {
      if (link) rmSync(link, { force: true });
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('check.sh golangci config layers', { skip: !has('golangci-lint') }, () => {
  const setup = () => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    const cfgDir = mkdtempSync(join(tmpdir(), 'fs-gates-cfg-'));
    const git = (...args) =>
      execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd: dir });
    git('init', '-q', '-b', 'main');
    writeFileSync(join(dir, 'go.mod'), 'module example.com/x\n\ngo 1.26\n');
    writeFileSync(join(dir, 'a.go'), 'package x\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'init');
    writeFileSync(join(dir, 'a.go'), 'package x\n\nfunc F() {}\n');
    return { dir, cfgDir };
  };

  it('uses the kit default, then the user config, then the project config, and names which', () => {
    const { dir, cfgDir } = setup();
    try {
      const env = { AGENT_SKILLS_CONFIG_DIR: cfgDir };
      assert.match(sh('check.sh', ['--root', dir, '--no-test'], ROOT, env).out, /golangci-lint, kit config/);
      writeFileSync(join(cfgDir, 'golangci.yml'), 'version: "2"\n');
      assert.match(sh('check.sh', ['--root', dir, '--no-test'], ROOT, env).out, /golangci-lint, user config/);
      writeFileSync(join(dir, '.golangci.yml'), 'version: "2"\n');
      assert.match(sh('check.sh', ['--root', dir, '--no-test'], ROOT, env).out, /golangci-lint, project config/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
      rmSync(cfgDir, { recursive: true, force: true });
    }
  });

  it('applies the user config rules in place of the kit default', () => {
    const { dir, cfgDir } = setup();
    try {
      writeFileSync(join(dir, 'a.go'), 'package x\n\nvar Global = 1\n');
      const env = { AGENT_SKILLS_CONFIG_DIR: cfgDir };
      writeFileSync(join(cfgDir, 'golangci.yml'), 'version: "2"\nlinters:\n  default: none\n  enable:\n    - gochecknoglobals\n');
      const r = sh('check.sh', ['--root', dir, '--no-test'], ROOT, env);
      assert.equal(r.code, 1);
      assert.match(r.out, /FAIL\s+lint \(golangci-lint, user config\)/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
      rmSync(cfgDir, { recursive: true, force: true });
    }
  });
});

describe('ide-problems.sh', { skip: !has('curl') || !has('python3') }, () => {
  const SCRIPT = join(GATES, 'ide-problems.sh');

  // A fake IDE MCP server. mode picks how it answers the tool call.
  function serve(mode) {
    const server = createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        const msg = JSON.parse(raw);
        if (msg.id === undefined) return res.writeHead(202).end();
        const init = msg.method === 'initialize';
        if (mode === 'http500' && !init) return res.writeHead(500).end('boom');
        const errors = mode === 'ssebad' ? [{ severity: 'WARNING', message: 'x' }] : [];
        const result = init
          ? { protocolVersion: '2025-06-18', capabilities: {} }
          : { content: [{ type: 'text', text: JSON.stringify({ errors }) }] };
        const body = JSON.stringify({ jsonrpc: '2.0', id: msg.id, result });
        const headers = { 'mcp-session-id': 'abc' };
        if (mode === 'garbage' && !init) return res.writeHead(200, headers).end('not json at all');
        if (mode === 'sse' || mode === 'ssebad') {
          res.writeHead(200, { ...headers, 'content-type': 'text/event-stream' });
          return res.end(`event: message\ndata: ${body}\n\n`);
        }
        res.writeHead(200, { ...headers, 'content-type': 'application/json' }).end(body);
      });
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
  }

  async function run(mode) {
    const server = await serve(mode);
    try {
      const url = `http://127.0.0.1:${server.address().port}/stream`;
      return await new Promise((resolve) => {
        const child = spawn('bash', [SCRIPT, '--url', url, '--project', '/tmp', 'a.go']);
        let out = '';
        child.stdout.on('data', (c) => (out += c));
        child.stderr.on('data', (c) => (out += c));
        child.on('close', (code) => resolve({ code, out }));
      });
    } finally {
      server.close();
    }
  }

  it('passes a clean file whether the server answers with JSON or an event stream', async () => {
    for (const mode of ['json', 'sse']) {
      const r = await run(mode);
      assert.equal(r.code, 0, `${mode}: ${r.out}`);
      assert.match(r.out, /PASS\s+a\.go/);
    }
  });

  it('fails a file with a problem, read from an event stream', async () => {
    const r = await run('ssebad');
    assert.equal(r.code, 1);
    assert.match(r.out, /FAIL\s+a\.go/);
  });

  it('exits 2, never 1, on an HTTP error or a body it cannot read', async () => {
    for (const mode of ['http500', 'garbage']) {
      const r = await run(mode);
      assert.equal(r.code, 2, `${mode}: ${r.out}`);
      assert.doesNotMatch(r.out, /Traceback/);
    }
  });
});

describe('kit golangci config', { skip: !has('golangci-lint') }, () => {
  const KIT_CFG = join(ROOT, 'skills', 'go', 'go-gates', 'golangci.example.yml');
  const lint = (goVersion) => {
    const dir = mkdtempSync(join(tmpdir(), 'fs-gates-'));
    writeFileSync(join(dir, 'go.mod'), `module example.com/x\n\ngo ${goVersion}\n`);
    writeFileSync(
      join(dir, 'pointer_helper.go'),
      'package x\n\nimport "os"\n\nfunc ptr[T any](v T) *T {\n\treturn &v\n}\n\nfunc Cfg() *int {\n\treturn ptr(30)\n}\n\nfunc Die() {\n\tos.Exit(1)\n}\n',
    );
    writeFileSync(
      join(dir, 'x_test.go'),
      'package x\n\nimport (\n\t"context"\n\t"testing"\n\t"time"\n)\n\nfunc TestX(t *testing.T) {\n\t_ = context.Background()\n\ttime.Sleep(time.Millisecond)\n}\n',
    );
    const r = spawnSync('golangci-lint', ['run', '-c', KIT_CFG, './...'], { cwd: dir, encoding: 'utf8' });
    rmSync(dir, { recursive: true, force: true });
    return `${r.stdout}${r.stderr}`;
  };

  it('catches what the removed style greps caught', () => {
    const out = lint('1.26');
    assert.match(out, /filename-format: Filename pointer_helper\.go/);
    assert.match(out, /deep-exit: calls to os\.Exit/);
    assert.match(out, /call of ptr\(x\) can be simplified to new\(x\) \(modernize\)/);
    assert.match(out, /could be replaced by t\.Context\(\) .*\(usetesting\)/);
    assert.match(out, /x_test\.go:\d+:\d+: use of `time\.Sleep` forbidden/);
  });

  it('leaves idioms alone when go.mod does not allow them', () => {
    const out = lint('1.21');
    assert.doesNotMatch(out, /modernize|usetesting/);
  });
});

