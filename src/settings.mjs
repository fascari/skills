import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PROVIDERS } from './providers.mjs';

const BLOCK = /<!-- go-skills:start -->[\s\S]*?(?:<!-- go-skills:end -->|$)/;
const SERVICE_LAYOUT_LINE = /^- This project uses the service layout:.*\n/m;

function readIfExists(file) {
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

function settingsFiles(home) {
  const dir = join(home, '.config', 'agent-skills');
  const repos = join(dir, 'repos');
  const repoFiles = existsSync(repos) ? readdirSync(repos).filter((f) => f.endsWith('.md')).sort() : [];
  return [join(dir, 'user.md'), ...repoFiles.map((f) => join(repos, f))];
}

function goBlock(text) {
  return text.match(BLOCK)?.[0].replace(SERVICE_LAYOUT_LINE, '').trim();
}

// Paths into an installed skill, written with ~, $HOME or the full home directory. Skills that
// are not in the catalog belong to the user, so they are left out.
function missingSkillFiles(text, home, names) {
  const plain = text.replaceAll(home, '~').replaceAll('$HOME', '~');
  const missing = new Set();
  for (const provider of Object.values(PROVIDERS)) {
    const dir = `~${provider.user(home).slice(home.length)}/`;
    for (const rest of plain.split(dir).slice(1)) {
      const file = rest.match(/^[\w./-]*/)[0].replace(/[./]+$/, '');
      if (names.has(file.split('/')[0]) && !existsSync(join(provider.user(home), file))) missing.add(`${dir}${file}`);
    }
  }
  return [...missing];
}

// Reports what an update leaves behind, because these files belong to the user and the installer
// never writes them: an old go-skills block and paths to skill files that are gone.
export function staleSettings({ home, catalog, sourceRoot }) {
  const findings = [];
  const setup = catalog.skills.find((s) => s.name === 'setup-go-skills');
  const current = goBlock(readFileSync(join(sourceRoot, setup.path, 'SKILL.md'), 'utf8'));
  const names = new Set(catalog.skills.map((s) => s.name));
  const instructions = Object.values(PROVIDERS).filter((p) => p.instructions).map((p) => p.instructions(home));

  for (const file of [...instructions, ...settingsFiles(home)]) {
    const text = readIfExists(file);
    const shown = `~${file.slice(home.length)}`;
    const block = goBlock(text);
    if (block && block !== current) {
      findings.push(`${shown}: the go-skills block differs from the current one, ask your agent to replace it with setup-go-skills`);
    }
    for (const path of missingSkillFiles(text, home, names)) {
      findings.push(`${shown}: cites ${path}, which does not exist`);
    }
  }
  return findings;
}
