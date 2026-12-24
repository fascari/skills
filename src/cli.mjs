import { parseArgs } from 'node:util';
import { HOOK_PROVIDERS, applyHook, missingTools } from './hooks.mjs';
import { PROVIDERS, PROVIDER_NAMES, detectProviders } from './providers.mjs';
import { staleSettings } from './settings.mjs';
import {
  SOURCE_ROOT,
  applyInstall,
  applyRemove,
  applyUpdate,
  context,
  doctor,
  loadCatalog,
  packageVersion,
  selectSkills,
  statusReport,
} from './install.mjs';

const HELP = `fascari-skills: install agent skills into Claude Code, Codex, GitHub Copilot, OpenCode and Grok

Usage
  fascari-skills add     [options]   install skills
  fascari-skills update  [options]   refresh installed skills from this source
  fascari-skills remove  [options]   remove skills this installer installed
  fascari-skills list    [options]   show the catalog, or what is installed
  fascari-skills doctor  [options]   find missing, edited or duplicated installs, and
                                     settings of yours that an update left behind
  fascari-skills hook add|remove [options]
                                     run go-gates each time the agent is about to
                                     stop (claude, opencode). 'update' refreshes it

Options
  --provider <list>     claude, codex, copilot, opencode, grok (comma separated).
                        There is no default: you choose which tools to touch.
  --all-providers       every provider, as an explicit opt-in
  --scope <scope>       user (default) or project
  --skill <list>        skill names or globs, e.g. 'go-*'. Naming a skill installs
                        it even when it is opt-in
  --group <name>        limit to a group, e.g. go
  --include-opt-in      also install opt-in skills
  --dry-run             show what would change, write nothing
  --force               overwrite or remove locally edited or unmanaged skills
  --home <dir>          home directory to use (default: your home)
  --cwd <dir>           project directory for --scope project
  -h, --help            show this help
  -v, --version         show the version

With no --provider on a terminal, 'add' opens an interactive prompt.`;

const OPTIONS = {
  provider: { type: 'string' },
  'all-providers': { type: 'boolean' },
  scope: { type: 'string' },
  skill: { type: 'string', multiple: true },
  group: { type: 'string' },
  'include-opt-in': { type: 'boolean' },
  'dry-run': { type: 'boolean' },
  force: { type: 'boolean' },
  home: { type: 'string' },
  cwd: { type: 'string' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
};

function splitList(values) {
  return (values ?? []).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);
}

function fail(io, message) {
  io.err(`error: ${message}`);
  return 2;
}

function printRows(io, results, skipped, dir) {
  for (const note of skipped) io.out(`skipped ${note.provider}: ${note.reason}`);
  for (const target of results) {
    io.out(`${dir(target.dir)}  [${target.providers.join(', ')}]`);
    for (const row of target.rows) {
      io.out(`  ${row.action.padEnd(16)} ${row.skill}${row.reason ? `  (${row.reason})` : ''}`);
    }
  }
}

function tilde(home) {
  return (dir) => (dir.startsWith(home) ? `~${dir.slice(home.length)}` : dir);
}

export async function run(argv, io = defaultIo()) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
  } catch (error) {
    return fail(io, error.message);
  }
  const { values, positionals } = parsed;
  const command = positionals[0] ?? (values.help ? 'help' : 'help');

  if (values.version) {
    io.out(packageVersion());
    return 0;
  }
  if (values.help || command === 'help') {
    io.out(HELP);
    return 0;
  }

  const scope = values.scope ?? 'user';
  if (!['user', 'project'].includes(scope)) return fail(io, `--scope must be user or project, got "${scope}"`);

  const ctx = context({ home: values.home, cwd: values.cwd });
  const catalog = loadCatalog();
  const show = tilde(ctx.home);
  const settings = () => (scope === 'user' ? staleSettings({ home: ctx.home, catalog, sourceRoot: SOURCE_ROOT }) : []);

  if (command === 'list') return list({ values, scope, ctx, catalog, io, show });
  if (command === 'doctor') {
    const findings = [...doctor({ scope }, ctx), ...settings()];
    if (findings.length === 0) {
      io.out('doctor: no problems found');
      return 0;
    }
    findings.forEach((f) => io.out(`problem: ${f}`));
    return 1;
  }
  if (!['add', 'install', 'update', 'remove', 'hook'].includes(command)) return fail(io, `unknown command "${command}"\n\n${HELP}`);

  let providers = values['all-providers'] ? PROVIDER_NAMES : splitList(values.provider ? [values.provider] : []);
  const unknown = providers.filter((p) => !PROVIDERS[p]);
  if (unknown.length > 0) return fail(io, `unknown provider "${unknown[0]}". Choose from: ${PROVIDER_NAMES.join(', ')}`);

  if (command === 'hook') return hook({ action: positionals[1], providers, scope, values, ctx, io, show });

  let skills;
  let finalScope = scope;
  if ((command === 'add' || command === 'install') && providers.length === 0) {
    if (!io.isTTY) {
      return fail(io, `no provider selected. Pass --provider ${PROVIDER_NAMES.join('|')} or --all-providers`);
    }
    const { promptAdd } = await import('./tui.mjs');
    const answer = await promptAdd({ catalog, ctx, scope, show });
    if (!answer) {
      io.out('cancelled');
      return 130;
    }
    providers = answer.providers;
    finalScope = answer.scope;
    skills = catalog.skills.filter((s) => answer.skills.includes(s.name));
  }
  if (providers.length === 0) {
    return fail(io, `no provider selected. Pass --provider ${PROVIDER_NAMES.join('|')} or --all-providers`);
  }

  const common = { providers, scope: finalScope, force: Boolean(values.force), dryRun: Boolean(values['dry-run']) };

  try {
    if (command === 'add' || command === 'install') {
      skills ??= selectSkills(catalog, {
        skills: splitList(values.skill),
        group: values.group,
        includeOptIn: values['include-opt-in'],
      });
      if (skills.length === 0) return fail(io, 'no skills selected');
      const { results, skipped } = applyInstall({ ...common, skills }, ctx);
      printRows(io, results, skipped, show);
      return 0;
    }
    if (command === 'update') {
      const { results, skipped } = applyUpdate({ ...common, catalog }, ctx);
      printRows(io, results, skipped, show);
      const hooked = providers.filter((p) => HOOK_PROVIDERS.includes(p));
      const refreshed = applyHook({ action: 'update', providers: hooked, scope: finalScope, dryRun: common.dryRun }, ctx);
      printHooks(io, refreshed.filter((row) => !row.action.endsWith('absent')), show);
      settings().forEach((f) => io.out(`warning: ${f}`));
      return 0;
    }
    const { results, skipped } = applyRemove({ ...common, names: splitList(values.skill) }, ctx);
    printRows(io, results, skipped, show);
    return 0;
  } catch (error) {
    return fail(io, error.message);
  }
}

function hook({ action, providers, scope, values, ctx, io, show }) {
  if (!['add', 'remove'].includes(action)) return fail(io, 'hook takes add or remove');
  if (providers.length === 0) return fail(io, `no provider selected. Pass --provider ${HOOK_PROVIDERS.join('|')}`);
  try {
    printHooks(io, applyHook({ action, providers, scope, dryRun: Boolean(values['dry-run']) }, ctx), show);
    if (action === 'add') {
      for (const { tool, install } of missingTools()) io.out(`warning: ${tool} was not found, and the hook needs it. Install it: ${install}`);
    }
    return 0;
  } catch (error) {
    return fail(io, error.message);
  }
}

function printHooks(io, rows, show) {
  for (const row of rows) {
    io.out(`hook ${row.provider.padEnd(9)} ${row.action.padEnd(16)} ${row.file ? show(row.file) : `(${row.reason})`}`);
  }
}

function list({ values, scope, ctx, catalog, io, show }) {
  const providers = values['all-providers'] ? PROVIDER_NAMES : splitList(values.provider ? [values.provider] : []);
  if (providers.length === 0) {
    for (const skill of catalog.skills) {
      const tags = [skill.group, skill.default ? 'default' : 'opt-in', skill.invocation === 'user' ? 'user-invoked' : 'auto'];
      io.out(`${skill.name.padEnd(26)} ${tags.join(', ')}`);
    }
    io.out(`\ndetected providers: ${detectProviders(ctx.home).join(', ') || 'none'}`);
    return 0;
  }
  const unknown = providers.filter((p) => !PROVIDERS[p]);
  if (unknown.length > 0) return fail(io, `unknown provider "${unknown[0]}". Choose from: ${PROVIDER_NAMES.join(', ')}`);
  const { targets, skipped } = statusReport({ providers, scope }, ctx);
  for (const note of skipped) io.out(`skipped ${note.provider}: ${note.reason}`);
  for (const target of targets) {
    io.out(`${show(target.dir)}  [${target.providers.join(', ')}]`);
    if (target.rows.length === 0) io.out('  (nothing installed by this installer)');
    for (const row of target.rows) io.out(`  ${row.state.padEnd(9)} ${row.name}  (${row.mode}, v${row.version})`);
  }
  return 0;
}

function defaultIo() {
  return {
    out: (text) => process.stdout.write(`${text}\n`),
    err: (text) => process.stderr.write(`${text}\n`),
    isTTY: Boolean(process.stdin.isTTY && process.stdout.isTTY),
  };
}
