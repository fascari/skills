import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { run } from '../src/cli.mjs';
import { hookCommand } from '../src/hooks.mjs';
import { ROOT } from '../scripts/lib/skills.mjs';

let home;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'fs-hook-'));
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

async function cli(...args) {
  const out = [];
  const io = { out: (t) => out.push(t), err: (t) => out.push(t), isTTY: false };
  const code = await run([...args, '--home', home], io);
  return { code, out: out.join('\n') };
}

const settingsFile = () => join(home, '.claude', 'settings.json');
const pluginFile = () => join(home, '.config', 'opencode', 'plugins', 'go-gates.js');
const settings = () => JSON.parse(readFileSync(settingsFile(), 'utf8'));

function write(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

const userSettings = {
  model: 'opus',
  hooks: {
    PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'mine' }] }],
    Stop: [{ hooks: [{ type: 'command', command: 'say done' }] }],
  },
};

describe('hook in a settings file', () => {
  it('adds one entry, keeps every other setting, and removes only its own', async () => {
    write(settingsFile(), JSON.stringify(userSettings));

    assert.equal((await cli('hook', 'add', '--provider', 'claude')).code, 0);
    assert.match((await cli('hook', 'add', '--provider', 'claude')).out, /unchanged/);

    const ours = { hooks: [{ type: 'command', command: hookCommand(), timeout: 600 }] };
    assert.deepEqual(settings(), {
      ...userSettings,
      hooks: { ...userSettings.hooks, Stop: [...userSettings.hooks.Stop, ours] },
    });

    await cli('hook', 'remove', '--provider', 'claude');
    assert.deepEqual(settings(), userSettings);
  });

  it('leaves a file it cannot parse as it is', async () => {
    write(settingsFile(), '{ broken');
    const r = await cli('hook', 'add', '--provider', 'claude');
    assert.equal(r.code, 2);
    assert.match(r.out, /cannot parse/);
    assert.equal(readFileSync(settingsFile(), 'utf8'), '{ broken');
  });

  it('is refreshed by update when the version changed, and never added by it', async () => {
    await cli('update', '--provider', 'claude');
    assert.equal(existsSync(settingsFile()), false);

    const old = hookCommand().replace(/@\S+/, '@v0.0.1');
    write(settingsFile(), JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: old }] }] } }));
    assert.match((await cli('update', '--provider', 'claude')).out, /hook claude +updated/);
    assert.deepEqual(settings().hooks.Stop.flatMap((g) => g.hooks.map((h) => h.command)), [hookCommand()]);
  });

  it('writes nothing on --dry-run and says which provider has no hook', async () => {
    const r = await cli('hook', 'add', '--provider', 'claude,opencode,grok', '--dry-run');
    assert.match(r.out, /would be installed/);
    assert.match(r.out, /no stop hook for Grok yet/);
    assert.equal(existsSync(settingsFile()) || existsSync(pluginFile()), false);
  });
});

describe('hook as a plugin file', () => {
  it('is written with the command, and removed', async () => {
    await cli('hook', 'add', '--provider', 'opencode');
    assert.ok(readFileSync(pluginFile(), 'utf8').includes(`const COMMAND = ${JSON.stringify(hookCommand().split(' '))};`));
    await cli('hook', 'remove', '--provider', 'opencode');
    assert.equal(existsSync(pluginFile()), false);
  });

  it('does not overwrite a plugin of the same name that someone else wrote', async () => {
    write(pluginFile(), 'export default {};');
    const r = await cli('hook', 'add', '--provider', 'opencode');
    assert.equal(r.code, 2);
    assert.equal(readFileSync(pluginFile(), 'utf8'), 'export default {};');
  });
});

describe('plugin', () => {
  // The answers come from a real process, so the plugin is tested through the contract it has with go-gates.
  async function start(script, { parentID } = {}) {
    const answer = join(home, 'answer');
    writeFileSync(answer, `#!/bin/sh\n${script}\n`);
    chmodSync(answer, 0o755);
    const source = readFileSync(join(ROOT, 'hooks', 'opencode.js'), 'utf8').replace('__GO_GATES_COMMAND__', answer);
    const file = join(home, 'plugin.mjs');
    writeFileSync(file, source);
    const { default: plugin } = await import(pathToFileURL(file).href);
    const sent = [];
    let idle;
    await plugin.setup({
      location: { directory: home },
      session: {
        get: async () => ({ parentID }),
        synthetic: async (message) => sent.push(message),
        hook: async (name, callback) => {
          assert.equal(name, 'experimental.idle');
          idle = callback;
          return { dispose() {} };
        },
      },
    });
    return { sent, stop: (event) => idle({ sessionID: 'ses_1', ...event }) };
  }

  it('says nothing on a pass', async () => {
    const { sent, stop } = await start('exit 0');
    await stop();
    assert.deepEqual(sent, []);
  });

  it('hands the reason back to the session that stopped', async () => {
    const { sent, stop } = await start(`cat > ${'"$0".in'}; echo '{"decision":"block","reason":"HARD S21 loan.go:10"}'`);
    await stop();
    assert.deepEqual(sent, [{ sessionID: 'ses_1', text: 'HARD S21 loan.go:10' }]);
    assert.deepEqual(JSON.parse(readFileSync(join(home, 'answer.in'), 'utf8')), {
      session_id: 'ses_1',
      cwd: home,
      hook_event_name: 'Stop',
    });
  });

  it('stops handing it back after five times in a row, and says so', async () => {
    const { sent, stop } = await start(`echo '{"decision":"block","reason":"HARD"}'`);
    for (let i = 0; i < 6; i += 1) await stop();
    assert.equal(sent.length, 6);
    assert.match(sent[5].text, /tell the user.*still fails after 5 attempts/s);
  });

  for (const [name, script, want] of [
    ['a released failure', `echo '{"systemMessage":"still failing"}'`, /tell the user.*still failing/],
    ['a command that fails', 'echo no go >&2; exit 1', /nothing was verified: exit 1 no go/],
    ['an answer it does not know', 'echo hello', /nothing was verified: it printed no known answer/],
  ]) {
    it(`reports ${name} once, not on every stop`, async () => {
      const { sent, stop } = await start(script);
      for (let i = 0; i < 6; i += 1) await stop();
      assert.equal(sent.length, 1);
      assert.match(sent[0].text, want);
    });
  }

  it('does not answer the stop its own notice caused, even when every notice differs', async () => {
    const { sent, stop } = await start(`echo "{\\"systemMessage\\":\\"failing $$\\"}"`);
    await stop();
    await stop();
    assert.equal(sent.length, 1);
  });

  it('takes a notice that differs only in its log file as the same', async () => {
    const { sent, stop } = await start(`printf '{"systemMessage":"no linter\\\\nFull output in /tmp/go-gates.%s"}' $$`);
    for (let i = 0; i < 6; i += 1) await stop();
    assert.equal(sent.length, 1);
    assert.match(sent[0].text, /Full output in/);
  });

  it('leaves a subagent alone', async () => {
    const block = `echo '{"decision":"block","reason":"HARD"}'`;
    const child = await start(block, { parentID: 'ses_0' });
    await child.stop();
    assert.deepEqual(child.sent, []);
  });

  it('waits for a subagent, but not for a shell such as a server left running', async () => {
    const { sent, stop } = await start(`echo '{"decision":"block","reason":"HARD"}'`);
    await stop({ background: [{ kind: 'subagent', sessionID: 'ses_1' }] });
    assert.equal(sent.length, 0);
    await stop({ background: [{ kind: 'shell', sessionID: 'ses_1' }] });
    assert.equal(sent.length, 1);
  });

  it('runs one check at a time for a session', async () => {
    const { sent, stop } = await start(`sleep 0.2; echo '{"decision":"block","reason":"HARD"}'`);
    await Promise.all([stop(), stop()]);
    assert.equal(sent.length, 1);
  });
});
