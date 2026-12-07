import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { run } from '../src/cli.mjs';

function makeIo() {
  const out = [];
  const err = [];
  return {
    out: (t) => out.push(t),
    err: (t) => err.push(t),
    isTTY: false,
    stdout: () => out.join('\n'),
    stderr: () => err.join('\n'),
  };
}

let home;
let cwd;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'fs-test-home-'));
  cwd = mkdtempSync(join(tmpdir(), 'fs-test-cwd-'));
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
  rmSync(cwd, { recursive: true, force: true });
});

async function cli(...args) {
  const io = makeIo();
  const code = await run([...args, '--home', home, '--cwd', cwd], io);
  return { code, out: io.stdout(), err: io.stderr() };
}

const claudeDir = () => join(home, '.claude', 'skills');
const agentsDir = () => join(home, '.agents', 'skills');

describe('add', () => {
  it('refuses to run without a provider when not on a terminal', async () => {
    const r = await cli('add');
    assert.equal(r.code, 2);
    assert.match(r.err, /no provider selected/);
    assert.equal(existsSync(claudeDir()), false);
  });

  it('rejects an unknown provider and an unknown skill', async () => {
    assert.equal((await cli('add', '--provider', 'vim')).code, 2);
    const r = await cli('add', '--provider', 'claude', '--skill', 'nope');
    assert.equal(r.code, 2);
    assert.match(r.err, /no skill matches/);
  });

  it('installs the default set and leaves opt-in skills out', async () => {
    const r = await cli('add', '--provider', 'claude');
    assert.equal(r.code, 0);
    assert.ok(existsSync(join(claudeDir(), 'go-style', 'SKILL.md')));
    assert.ok(existsSync(join(claudeDir(), 'setup-go-skills', 'SKILL.md')));
    assert.equal(existsSync(join(claudeDir(), 'go-service-architecture')), false);
  });

  it('installs an opt-in skill when it is named', async () => {
    const r = await cli('add', '--provider', 'claude', '--skill', 'go-service-architecture');
    assert.equal(r.code, 0);
    assert.ok(existsSync(join(claudeDir(), 'go-service-architecture', 'SKILL.md')));
    assert.equal(existsSync(join(claudeDir(), 'go-style')), false);
  });

  it('supports globs and groups', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-t*');
    assert.ok(existsSync(join(claudeDir(), 'go-testing')));
    assert.equal(existsSync(join(claudeDir(), 'go-style')), false);
    await cli('add', '--provider', 'codex', '--group', 'engineering');
    assert.ok(existsSync(join(agentsDir(), 'codebase-design')));
    assert.equal(existsSync(join(agentsDir(), 'go-style')), false);
  });

  it('preserves the executable bit of bundled scripts', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-gates');
    const mode = statSync(join(claudeDir(), 'go-gates', 'scripts', 'check.sh')).mode;
    assert.ok((mode & 0o111) !== 0, 'check.sh must stay executable');
  });

  it('writes a manifest and a second run changes nothing', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style');
    const manifest = JSON.parse(readFileSync(join(claudeDir(), '.fascari-skills.json'), 'utf8'));
    assert.equal(manifest.installed['go-style'].mode, 'copy');
    const again = await cli('add', '--provider', 'claude', '--skill', 'go-style');
    assert.match(again.out, /unchanged\s+go-style/);
  });

  it('dry run writes nothing', async () => {
    const r = await cli('add', '--provider', 'claude', '--dry-run');
    assert.match(r.out, /would be installed/);
    assert.equal(existsSync(claudeDir()), false);
  });
});

describe('local edits and foreign files', () => {
  it('keeps a locally edited skill unless forced', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style');
    const file = join(claudeDir(), 'go-style', 'SKILL.md');
    writeFileSync(file, `${readFileSync(file, 'utf8')}\nlocal note\n`);
    const kept = await cli('add', '--provider', 'claude', '--skill', 'go-style');
    assert.match(kept.out, /skipped\s+go-style\s+\(modified locally/);
    assert.match(readFileSync(file, 'utf8'), /local note/);
    const forced = await cli('add', '--provider', 'claude', '--skill', 'go-style', '--force');
    assert.match(forced.out, /updated\s+go-style/);
    assert.doesNotMatch(readFileSync(file, 'utf8'), /local note/);
  });

  it('does not touch a directory it did not install', async () => {
    const dir = join(claudeDir(), 'go-style');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), 'mine');
    const r = await cli('add', '--provider', 'claude', '--skill', 'go-style');
    assert.match(r.out, /skipped\s+go-style\s+\(exists and is not managed/);
    assert.equal(readFileSync(join(dir, 'SKILL.md'), 'utf8'), 'mine');
  });
});

describe('providers', () => {
  it('skips a provider that already reads another selected provider directory', async () => {
    const r = await cli('add', '--provider', 'claude,opencode', '--skill', 'go-style');
    assert.match(r.out, /skipped opencode/);
    assert.ok(existsSync(join(claudeDir(), 'go-style')));
    assert.equal(existsSync(join(home, '.config', 'opencode', 'skills')), false);
  });

  it('installs once when providers share a project directory', async () => {
    const r = await cli('add', '--provider', 'codex,copilot,opencode', '--scope', 'project', '--skill', 'go-style');
    const dirs = r.out.split('\n').filter((l) => l.includes('[') && !l.startsWith(' ') && !l.startsWith('skipped'));
    assert.equal(dirs.length, 1);
    assert.ok(existsSync(join(cwd, '.agents', 'skills', 'go-style', 'SKILL.md')));
  });

  it('requires an explicit provider choice for every tool', async () => {
    const r = await cli('add', '--all-providers', '--skill', 'go-style', '--dry-run');
    assert.equal(r.code, 0);
    assert.match(r.out, /\.claude\/skills/);
    assert.match(r.out, /\.copilot\/skills/);
  });
});

describe('link mode', () => {
  it('symlinks to the checkout and removes only the link', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style', '--mode', 'link');
    const dest = join(claudeDir(), 'go-style');
    assert.ok(lstatSync(dest).isSymbolicLink());
    const target = readlinkSync(dest);
    await cli('remove', '--provider', 'claude', '--skill', 'go-style');
    assert.equal(existsSync(dest), false);
    assert.ok(existsSync(join(target, 'SKILL.md')), 'the source checkout must survive removal');
  });
});

describe('remove, update, list and doctor', () => {
  it('removes managed skills and the manifest when empty', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style,go-errors');
    const r = await cli('remove', '--provider', 'claude');
    assert.match(r.out, /removed\s+go-style/);
    assert.equal(existsSync(join(claudeDir(), 'go-style')), false);
    assert.equal(existsSync(join(claudeDir(), '.fascari-skills.json')), false);
  });

  it('refuses to remove an edited skill without force', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style');
    const file = join(claudeDir(), 'go-style', 'SKILL.md');
    writeFileSync(file, 'edited');
    const r = await cli('remove', '--provider', 'claude', '--skill', 'go-style');
    assert.match(r.out, /skipped\s+go-style\s+\(modified locally/);
    assert.ok(existsSync(file));
  });

  it('update refreshes unchanged skills and keeps edited ones', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style,go-errors');
    writeFileSync(join(claudeDir(), 'go-errors', 'SKILL.md'), 'edited');
    const r = await cli('update', '--provider', 'claude');
    assert.match(r.out, /unchanged\s+go-style/);
    assert.match(r.out, /skipped\s+go-errors\s+\(modified locally/);
  });

  it('lists installed skills with their state', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style');
    writeFileSync(join(claudeDir(), 'go-style', 'SKILL.md'), 'edited');
    const r = await cli('list', '--provider', 'claude');
    assert.match(r.out, /modified\s+go-style/);
  });

  it('doctor reports a skill installed in two read directories and a missing skill', async () => {
    await cli('add', '--provider', 'claude', '--skill', 'go-style');
    await cli('add', '--provider', 'opencode', '--skill', 'go-style');
    const twice = await cli('doctor');
    assert.equal(twice.code, 1);
    assert.match(twice.out, /installed in two directories/);
    rmSync(join(home, '.config', 'opencode'), { recursive: true, force: true });
    rmSync(join(claudeDir(), 'go-style'), { recursive: true, force: true });
    const missing = await cli('doctor');
    assert.match(missing.out, /missing from/);
  });

  it('doctor is quiet on a clean machine', async () => {
    const r = await cli('doctor');
    assert.equal(r.code, 0);
    assert.match(r.out, /no problems/);
  });
});
