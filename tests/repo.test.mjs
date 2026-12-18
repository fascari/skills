import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ROOT } from '../scripts/lib/skills.mjs';

function node(script, args = [], env = {}, cwd = ROOT) {
  const r = spawnSync('node', [join(ROOT, 'scripts', script), ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, SCRUB_TERMS: '', SCRUB_REQUIRED: '', ...env },
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

describe('skill lint and catalog', () => {
  it('every skill passes the structural lint', () => {
    const r = node('lint-skills.mjs');
    assert.equal(r.code, 0, r.out);
  });

  it('rejects a shell script shipped inside a skill', () => {
    const dir = join(ROOT, 'skills', 'go', 'go-gates', 'scripts');
    const created = !existsSync(dir);
    mkdirSync(dir, { recursive: true });
    const script = join(dir, 'probe.sh');
    writeFileSync(script, '#!/bin/sh\n', { mode: 0o755 });
    try {
      const r = node('lint-skills.mjs');
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /probe\.sh: skills ship no shell scripts/);
    } finally {
      rmSync(script, { force: true });
      if (created) rmSync(dir, { recursive: true, force: true });
    }
  });

  it('catalog.json matches the skills tree', () => {
    const r = node('build-catalog.mjs', ['--check']);
    assert.equal(r.code, 0, r.out);
  });
});

describe('scrub gate', () => {
  // Built from parts so this file does not trip the repository's own gate.
  const SHORT = ['s', 'm'].join('');
  const HOME_PATH = ['/Us', 'ers/someone/project'].join('');
  const MAIL = ['who@', 'corp-mail.io'].join('');
  function tempRepo(files) {
    const dir = mkdtempSync(join(tmpdir(), 'fs-scrub-'));
    execFileSync('git', ['init', '-q'], { cwd: dir });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    return dir;
  }

  it('fails on a blocklisted term without printing the term', () => {
    const dir = tempRepo({ 'a.md': 'we worked with Acme Widgets\n' });
    try {
      const r = node('scrub.mjs', [dir], { SCRUB_TERMS: 'acme widgets' });
      assert.equal(r.code, 1);
      assert.match(r.out, /a\.md:1/);
      assert.doesNotMatch(r.out, /acme/i);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('matches short terms as whole words only', () => {
    const dir = tempRepo({ 'a.md': 'smart assembly\n' });
    try {
      assert.equal(node('scrub.mjs', [dir], { SCRUB_TERMS: SHORT }).code, 0);
      writeFileSync(join(dir, 'b.md'), `the ${SHORT.toUpperCase()} team\n`);
      assert.equal(node('scrub.mjs', [dir], { SCRUB_TERMS: SHORT }).code, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('flags absolute home paths and e-mail addresses on its own', () => {
    const dir = tempRepo({ 'a.md': `see ${HOME_PATH}\n`, 'b.md': `mail me at ${MAIL}\n` });
    try {
      const r = node('scrub.mjs', [dir], { SCRUB_TERMS: 'unrelated-term' });
      assert.equal(r.code, 1);
      assert.match(r.out, /absolute home path/);
      assert.match(r.out, /e-mail address/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('allows reserved example e-mail domains', () => {
    const dir = tempRepo({ 'a.md': 'user@example.com\n' });
    try {
      assert.equal(node('scrub.mjs', [dir], { SCRUB_TERMS: 'unrelated-term' }).code, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when a blocklist is required but missing', () => {
    const dir = tempRepo({ 'a.md': 'clean\n' });
    try {
      const r = node('scrub.mjs', [dir], { SCRUB_REQUIRED: '1', HOME: dir });
      assert.equal(r.code, 1);
      assert.match(r.out, /no blocklist/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('checks a commit message without printing the term', () => {
    const dir = tempRepo({ 'a.md': 'clean\n' });
    try {
      const bad = join(dir, 'MSG');
      writeFileSync(bad, 'Port the Acme Widgets rules\n# a comment line is ignored\n');
      const blocked = node('scrub.mjs', ['--message', bad], { SCRUB_TERMS: 'acme widgets' });
      assert.equal(blocked.code, 1);
      assert.match(blocked.out, /commit message:1/);
      assert.doesNotMatch(blocked.out, /acme/i);
      writeFileSync(bad, 'Port the rules\n# Acme Widgets only in a comment\n');
      assert.equal(node('scrub.mjs', ['--message', bad], { SCRUB_TERMS: 'acme widgets' }).code, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('this repository is clean', () => {
    const r = node('scrub.mjs');
    assert.equal(r.code, 0, r.out);
  });
});
