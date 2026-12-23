import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SOURCE_ROOT } from './install.mjs';
import { PROVIDERS } from './providers.mjs';

const MODULE = 'github.com/fascari/go-gates/cmd/go-gates';
const TIMEOUT_SECONDS = 600;

// How each provider runs a command when the agent is about to stop. A provider
// with no entry has no hook here yet.
const TARGETS = {
  claude: {
    file: (base) => join(base, '.claude', 'settings.json'),
    write: writeSettings,
    remove: removeFromSettings,
    installed: (file) => stopCommands(readSettings(file)).find(isOurs),
  },
  opencode: {
    file: (base, scope) => join(base, ...(scope === 'project' ? ['.opencode'] : ['.config', 'opencode']), 'plugins', 'go-gates.js'),
    write: writePlugin,
    remove: removePlugin,
    installed: (file) => (existsSync(file) ? pluginCommand(readFileSync(file, 'utf8')) : undefined),
  },
};

export const HOOK_PROVIDERS = Object.keys(TARGETS);

export function hookCommand() {
  return `go run ${MODULE}@latest hook`;
}

export function applyHook({ action, providers, scope = 'user', dryRun = false, srcRoot = SOURCE_ROOT }, ctx) {
  const command = hookCommand();
  return providers.map((provider) => {
    const target = TARGETS[provider];
    if (!target) {
      return { provider, action: 'skipped', reason: `no stop hook for ${PROVIDERS[provider].label} yet` };
    }
    const file = target.file(scope === 'project' ? ctx.cwd : ctx.home, scope);
    const current = target.installed(file);
    const next = nextAction(action, current, command);
    if (dryRun || !['installed', 'updated', 'removed'].includes(next)) {
      return { provider, file, action: dryRun ? `would be ${next}` : next };
    }
    if (next === 'removed') target.remove(file);
    else target.write(file, command, srcRoot);
    return { provider, file, action: next };
  });
}

// `update` refreshes a hook that is there and never adds one.
function nextAction(action, current, command) {
  if (action === 'remove') return current ? 'removed' : 'absent';
  if (!current) return action === 'add' ? 'installed' : 'absent';
  return current === command ? 'unchanged' : 'updated';
}

function isOurs(command) {
  return command.includes(`${MODULE}@`) && command.endsWith(' hook');
}

function readSettings(file) {
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`cannot parse ${file}; fix it and run again, nothing was changed`);
  }
}

function saveSettings(file, settings) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
}

function stopCommands(settings) {
  return (settings.hooks?.Stop ?? []).flatMap((group) => group.hooks ?? []).map((hook) => hook.command ?? '');
}

function withoutOurs(settings) {
  const { Stop = [], ...others } = settings.hooks ?? {};
  const kept = Stop.map((group) => ({ ...group, hooks: (group.hooks ?? []).filter((hook) => !isOurs(hook.command ?? '')) })).filter(
    (group) => group.hooks.length > 0,
  );
  const hooks = kept.length > 0 ? { ...others, Stop: kept } : others;
  const { hooks: _, ...rest } = settings;
  return Object.keys(hooks).length > 0 ? { ...settings, hooks } : rest;
}

function writeSettings(file, command) {
  const settings = withoutOurs(readSettings(file));
  const ours = { hooks: [{ type: 'command', command, timeout: TIMEOUT_SECONDS }] };
  saveSettings(file, { ...settings, hooks: { ...settings.hooks, Stop: [...(settings.hooks?.Stop ?? []), ours] } });
}

function removeFromSettings(file) {
  saveSettings(file, withoutOurs(readSettings(file)));
}

function pluginCommand(source) {
  const list = source.match(/^const COMMAND = (\[.*\]);$/m)?.[1];
  const command = list ? JSON.parse(list).join(' ') : '';
  if (!isOurs(command)) throw new Error('plugins/go-gates.js exists and was not written by this installer; move it and run again');
  return command;
}

function writePlugin(file, command, srcRoot) {
  const template = readFileSync(join(srcRoot, 'hooks', 'opencode.js'), 'utf8');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, template.replace("['__GO_GATES_COMMAND__']", JSON.stringify(command.split(' '))));
}

function removePlugin(file) {
  rmSync(file);
}
