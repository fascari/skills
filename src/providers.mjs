import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Data-driven provider table. When a provider changes its skill directory,
// edit this table and run `doctor` to verify. `alsoReads` lists providers whose
// skill directories this provider scans as well. OpenCode keeps one definition
// per skill id (the later source wins), so a second copy cannot show twice, but
// an older copy in another directory can shadow a newer one. Installing once
// avoids that. `instructions` is the global file the agent loads in every session.
export const PROVIDERS = {
  claude: {
    label: 'Claude Code',
    detect: (home) => join(home, '.claude'),
    user: (home) => join(home, '.claude', 'skills'),
    instructions: (home) => join(home, '.claude', 'CLAUDE.md'),
    project: (cwd) => join(cwd, '.claude', 'skills'),
    alsoReads: [],
  },
  codex: {
    label: 'Codex CLI',
    detect: (home) => join(home, '.codex'),
    user: (home) => join(home, '.agents', 'skills'),
    instructions: (home) => join(home, '.codex', 'AGENTS.md'),
    project: (cwd) => join(cwd, '.agents', 'skills'),
    alsoReads: [],
  },
  copilot: {
    label: 'GitHub Copilot',
    detect: (home) => join(home, '.copilot'),
    user: (home) => join(home, '.copilot', 'skills'),
    instructions: (home) => join(home, '.copilot', 'copilot-instructions.md'),
    project: (cwd) => join(cwd, '.agents', 'skills'),
    alsoReads: [],
  },
  opencode: {
    label: 'OpenCode',
    detect: (home) => join(home, '.config', 'opencode'),
    user: (home) => join(home, '.config', 'opencode', 'skills'),
    instructions: (home) => join(home, '.config', 'opencode', 'AGENTS.md'),
    project: (cwd) => join(cwd, '.agents', 'skills'),
    alsoReads: ['claude', 'codex'],
  },
  grok: {
    label: 'Grok',
    detect: (home) => join(home, '.grok'),
    user: (home) => join(home, '.grok', 'skills'),
    project: (cwd) => join(cwd, '.agents', 'skills'),
    alsoReads: ['claude', 'codex'],
  },
};

export const PROVIDER_NAMES = Object.keys(PROVIDERS);

export function destinationFor(provider, scope, { home, cwd }) {
  const p = PROVIDERS[provider];
  if (!p) throw new Error(`unknown provider "${provider}"`);
  return resolve(scope === 'project' ? p.project(cwd) : p.user(home));
}

export function detectProviders(home) {
  return PROVIDER_NAMES.filter((name) => existsSync(PROVIDERS[name].detect(home)));
}

// Resolves the directories to write. Providers that share a destination are
// written once. A provider that scans another selected provider's directory is
// skipped, so no skill is visible twice.
export function resolveTargets(selected, scope, ctx) {
  const chosen = [...new Set(selected)];
  for (const name of chosen) {
    if (!PROVIDERS[name]) throw new Error(`unknown provider "${name}"`);
  }
  const skipped = [];
  const active = [];
  for (const name of chosen) {
    const covers = PROVIDERS[name].alsoReads.find((other) => chosen.includes(other));
    if (covers) {
      skipped.push({
        provider: name,
        reason: `${PROVIDERS[name].label} also reads the ${PROVIDERS[covers].label} skills directory`,
      });
    } else {
      active.push(name);
    }
  }
  const byDir = new Map();
  for (const name of active) {
    const dir = destinationFor(name, scope, ctx);
    if (!byDir.has(dir)) byDir.set(dir, []);
    byDir.get(dir).push(name);
  }
  return {
    targets: [...byDir.entries()].map(([dir, providers]) => ({ dir, providers })),
    skipped,
  };
}
