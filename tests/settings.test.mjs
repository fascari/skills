import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { run } from '../src/cli.mjs';

const SETUP = readFileSync(new URL('../skills/go/setup-go-skills/SKILL.md', import.meta.url), 'utf8');
const BLOCK = SETUP.match(/<!-- go-skills:start -->[\s\S]*?<!-- go-skills:end -->/)[0];
const SERVICE_LINE = SETUP.match(/^- This project uses the service layout:.*$/m)[0];

let home;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'fs-test-home-'));
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

async function cli(...args) {
  const out = [];
  const code = await run([...args, '--home', home], { out: (t) => out.push(t), err: (t) => out.push(t), isTTY: false });
  return { code, out: out.join('\n') };
}

function write(path, text) {
  const file = join(home, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

describe('settings an update leaves behind', () => {
  it('doctor and update warn about an old block and never edit it', async () => {
    const text = `# Mine\n\n${BLOCK.replace('Before Go work', 'Before writing Go')}\n`;
    const file = write('.claude/CLAUDE.md', text);
    await cli('add', '--provider', 'claude');

    const doctor = await cli('doctor');
    const update = await cli('update', '--provider', 'claude');

    assert.equal(doctor.code, 1);
    assert.match(doctor.out, /problem: ~\/\.claude\/CLAUDE\.md: the go-skills block differs/);
    assert.equal(update.code, 0);
    assert.match(update.out, /warning: ~\/\.claude\/CLAUDE\.md: the go-skills block differs/);
    assert.equal(readFileSync(file, 'utf8'), text);
  });

  it('accepts the current block, with and without the service layout line', async () => {
    write('.claude/CLAUDE.md', `# Mine\n\n${BLOCK}\n\nMore of mine.\n`);
    write('.codex/AGENTS.md', BLOCK.replace('<!-- go-skills:end', `${SERVICE_LINE}\n<!-- go-skills:end`));

    assert.deepEqual(await cli('doctor'), { code: 0, out: 'doctor: no problems found' });
  });

  it('reports a cited skill file that is gone', async () => {
    await cli('add', '--provider', 'claude');
    write('.config/agent-skills/user.md', 'Run ~/.claude/skills/go-gates/scripts/gone.sh.\n');
    write('.config/agent-skills/repos/acme-library.md', `See \`${home}/.claude/skills/go-gates/old.md\`.\n`);

    const r = await cli('doctor');

    assert.equal(r.code, 1);
    assert.equal(r.out, [
      'problem: ~/.config/agent-skills/user.md: cites ~/.claude/skills/go-gates/scripts/gone.sh, which does not exist',
      'problem: ~/.config/agent-skills/repos/acme-library.md: cites ~/.claude/skills/go-gates/old.md, which does not exist',
    ].join('\n'));
  });

  it('accepts a cited file that exists, a skill of the user and a placeholder', async () => {
    await cli('add', '--provider', 'claude');
    write('.config/agent-skills/user.md', [
      'Read ~/.claude/skills/go-gates/SKILL.md.',
      'Read ~/.claude/skills/my-own/notes.md.',
      'Read ~/.claude/skills/<name>/SKILL.md.',
    ].join('\n'));

    assert.deepEqual(await cli('doctor'), { code: 0, out: 'doctor: no problems found' });
  });
});
