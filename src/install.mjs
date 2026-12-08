import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, unlinkSync, lstatSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { hashDir, lexists } from './hash.mjs';
import { readManifest, writeManifest } from './manifest.mjs';
import { PROVIDERS, resolveTargets } from './providers.mjs';

export const SOURCE_ROOT = resolve(new URL('../', import.meta.url).pathname);

export function loadCatalog(root = SOURCE_ROOT) {
  return JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));
}

export function packageVersion(root = SOURCE_ROOT) {
  return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
}

function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`);
}

// Picks skills from the catalog. Naming a skill with --skill installs it even
// when it is opt-in. Without --skill the default set is installed.
export function selectSkills(catalog, { skills = [], group, includeOptIn = false } = {}) {
  let pool = catalog.skills;
  if (group) pool = pool.filter((s) => s.group === group);
  if (skills.length > 0) {
    const matchers = skills.map((s) => ({ raw: s, re: globToRegExp(s) }));
    for (const { raw, re } of matchers) {
      if (!catalog.skills.some((s) => re.test(s.name))) throw new Error(`no skill matches "${raw}"`);
    }
    return pool.filter((s) => matchers.some(({ re }) => re.test(s.name)));
  }
  return pool.filter((s) => s.default || includeOptIn);
}

function isLink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

function removePath(path) {
  if (isLink(path)) unlinkSync(path);
  else rmSync(path, { recursive: true, force: true });
}

function copyDir(src, dest) {
  cpSync(src, dest, {
    recursive: true,
    dereference: false,
    filter: (source) => !source.endsWith('.DS_Store'),
  });
}

// Codex ignores `disable-model-invocation` in SKILL.md. It reads the same
// intent from agents/openai.yaml, so the installer writes that sidecar for a
// Codex target and the kit keeps one source of truth, the frontmatter.
function writeCodexSidecar(dest, skill) {
  const file = join(dest, 'agents', 'openai.yaml');
  if (skill.invocation !== 'user' || existsSync(file)) return;
  mkdirSync(join(dest, 'agents'), { recursive: true });
  writeFileSync(file, 'policy:\n  allow_implicit_invocation: false\n');
}

function installOne({ skill, srcRoot, destDir, providers = [], manifest, force, dryRun, version }) {
  const src = join(srcRoot, skill.path);
  const dest = join(destDir, skill.name);
  const entry = manifest.installed[skill.name];
  const srcHash = hashDir(src);

  if (lexists(dest)) {
    if (!entry && !force) {
      return { skill: skill.name, action: 'skipped', reason: 'exists and is not managed by this installer (use --force)' };
    }
    if (entry && entry.mode === 'copy' && !force) {
      const current = hashDir(dest);
      if (current !== entry.hash) {
        return { skill: skill.name, action: 'skipped', reason: 'modified locally (use --force)' };
      }
      if (entry.sourceHash === srcHash) {
        return { skill: skill.name, action: 'unchanged' };
      }
    }
  }

  const action = lexists(dest) ? 'updated' : 'installed';
  if (dryRun) return { skill: skill.name, action: `would be ${action}` };

  mkdirSync(destDir, { recursive: true });
  if (lexists(dest)) removePath(dest);
  copyDir(src, dest);
  if (providers.includes('codex')) writeCodexSidecar(dest, skill);
  manifest.installed[skill.name] = { mode: 'copy', group: skill.group, hash: hashDir(dest), sourceHash: srcHash, version };
  return { skill: skill.name, action };
}

export function context(options = {}) {
  return {
    home: resolve(options.home ?? process.env.FASCARI_SKILLS_HOME ?? homedir()),
    cwd: resolve(options.cwd ?? process.cwd()),
  };
}

export function planInstall({ providers, scope = 'user' }, ctx) {
  return resolveTargets(providers, scope, ctx);
}

// Re-installs every skill recorded in each target's manifest from the current
// source as a copy. Locally edited copies are kept, and a skill recorded as a
// link by an older version becomes a copy.
export function applyUpdate({ providers, scope = 'user', catalog, force = false, dryRun = false, srcRoot = SOURCE_ROOT }, ctx) {
  const { targets, skipped } = resolveTargets(providers, scope, ctx);
  const version = packageVersion(srcRoot);
  const results = [];
  for (const target of targets) {
    const manifest = readManifest(target.dir);
    const rows = [];
    for (const [name, entry] of Object.entries(manifest.installed)) {
      const skill = catalog.skills.find((s) => s.name === name);
      if (!skill) {
        rows.push({ skill: name, action: 'skipped', reason: 'no longer in the catalog' });
        continue;
      }
      rows.push(installOne({ skill, srcRoot, destDir: target.dir, providers: target.providers, manifest, force, dryRun, version }));
    }
    if (!dryRun) writeManifest(target.dir, manifest);
    results.push({ ...target, rows });
  }
  return { results, skipped };
}

export function applyInstall({ providers, scope = 'user', skills, force = false, dryRun = false, srcRoot = SOURCE_ROOT }, ctx) {
  const { targets, skipped } = resolveTargets(providers, scope, ctx);
  const version = packageVersion(srcRoot);
  const results = [];
  for (const target of targets) {
    const manifest = readManifest(target.dir);
    const rows = skills.map((skill) =>
      installOne({ skill, srcRoot, destDir: target.dir, providers: target.providers, manifest, force, dryRun, version }),
    );
    if (!dryRun) writeManifest(target.dir, manifest);
    results.push({ ...target, rows });
  }
  return { results, skipped };
}

export function applyRemove({ providers, scope = 'user', names = [], force = false, dryRun = false }, ctx) {
  const { targets, skipped } = resolveTargets(providers, scope, ctx);
  const results = [];
  for (const target of targets) {
    const manifest = readManifest(target.dir);
    const wanted = names.length > 0 ? names : Object.keys(manifest.installed);
    const rows = [];
    for (const name of wanted) {
      const entry = manifest.installed[name];
      const dest = join(target.dir, name);
      if (!entry) {
        rows.push({ skill: name, action: 'skipped', reason: 'not installed by this installer' });
        continue;
      }
      if (entry.mode === 'copy' && lexists(dest) && !force && hashDir(dest) !== entry.hash) {
        rows.push({ skill: name, action: 'skipped', reason: 'modified locally (use --force)' });
        continue;
      }
      if (dryRun) {
        rows.push({ skill: name, action: 'would be removed' });
        continue;
      }
      if (lexists(dest)) removePath(dest);
      delete manifest.installed[name];
      rows.push({ skill: name, action: 'removed' });
    }
    if (!dryRun) writeManifest(target.dir, manifest);
    results.push({ ...target, rows });
  }
  return { results, skipped };
}

export function statusReport({ providers, scope = 'user' }, ctx) {
  const { targets, skipped } = resolveTargets(providers, scope, ctx);
  return {
    skipped,
    targets: targets.map((target) => {
      const manifest = readManifest(target.dir);
      const rows = Object.entries(manifest.installed).map(([name, entry]) => {
        const dest = join(target.dir, name);
        let state = 'ok';
        if (!lexists(dest)) state = 'missing';
        else if (entry.mode === 'copy' && hashDir(dest) !== entry.hash) state = 'modified';
        return { name, mode: entry.mode, version: entry.version, state };
      });
      return { ...target, rows };
    }),
  };
}

// Reports problems an install cannot see on its own: managed skills that are
// missing or edited, and skills present in two directories one provider reads,
// where one copy shadows the other.
export function doctor({ scope = 'user' } = {}, ctx) {
  const findings = [];
  const visible = new Map();
  for (const [name, provider] of Object.entries(PROVIDERS)) {
    const dir = scope === 'project' ? provider.project(ctx.cwd) : provider.user(ctx.home);
    const manifest = readManifest(dir);
    for (const [skill, entry] of Object.entries(manifest.installed)) {
      const dest = join(dir, skill);
      if (!lexists(dest)) findings.push(`${provider.label}: ${skill} is in the manifest but missing from ${dir}`);
      else if (entry.mode === 'link') findings.push(`${provider.label}: ${skill} is a link from an older version, run add or update to replace it with a copy`);
      else if (entry.mode === 'copy' && hashDir(dest) !== entry.hash) findings.push(`${provider.label}: ${skill} was modified locally`);
      if (!visible.has(skill)) visible.set(skill, []);
      visible.get(skill).push({ provider: name, dir });
    }
  }
  for (const [skill, places] of visible) {
    for (const place of places) {
      const reads = PROVIDERS[place.provider].alsoReads;
      const other = places.find((p) => p !== place && reads.includes(p.provider));
      if (other) {
        findings.push(
          `${PROVIDERS[place.provider].label}: ${skill} is installed in two directories it reads (${place.dir} and ${other.dir}); one shadows the other, so keep a single copy`,
        );
      }
    }
  }
  return findings;
}
