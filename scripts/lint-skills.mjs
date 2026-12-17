#!/usr/bin/env node
// Structural checks for every skill. Costs no model tokens.
import { readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';
import { ROOT, discoverSkills, listFiles } from './lib/skills.mjs';

const DESCRIPTION_MAX = 300;
const SKILL_MAX = 6 * 1024;
const REFERENCE_MAX = 6 * 1024;
const KNOWN_EXTRA_TOKENS = new Set(['go-skills']);
const TEXT_EXT = new Set(['.md', '.sh', '.mjs', '.json', '.yml', '.yaml', '.go']);

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);

const skills = discoverSkills();
if (skills.length === 0) fail('skills/', 'no skills found');

const names = new Set();
for (const skill of skills) {
  const where = relative(ROOT, skill.file);
  const fm = skill.frontmatter;
  if (!fm) {
    fail(where, 'missing frontmatter');
    continue;
  }
  if (!fm.name) fail(where, 'frontmatter has no name');
  if (fm.name && fm.name !== skill.dirName) fail(where, `name "${fm.name}" must equal the directory "${skill.dirName}"`);
  if (names.has(fm.name)) fail(where, `duplicate skill name "${fm.name}"`);
  names.add(fm.name);
  if (!fm.description) fail(where, 'frontmatter has no description');
  if (fm.description && fm.description.length > DESCRIPTION_MAX) {
    fail(where, `description is ${fm.description.length} characters, limit is ${DESCRIPTION_MAX}`);
  }
  const size = statSync(skill.file).size;
  if (size > SKILL_MAX) fail(where, `SKILL.md is ${size} bytes, limit is ${SKILL_MAX}`);

  for (const file of listFiles(skill.dir)) {
    const rel = relative(skill.dir, file);
    if (rel.startsWith(`references${'/'}`) && extname(file) === '.md') {
      const refSize = statSync(file).size;
      if (refSize > REFERENCE_MAX) fail(relative(ROOT, file), `reference is ${refSize} bytes, limit is ${REFERENCE_MAX}`);
      if (!skill.text.includes(rel)) fail(relative(ROOT, file), `not linked from SKILL.md (expected the text "${rel}")`);
    }
    if (rel.startsWith(`scripts${'/'}`) && extname(file) === '.sh') {
      if ((statSync(file).mode & 0o111) === 0) fail(relative(ROOT, file), 'script is not executable');
    }
  }
}

// Skills referenced by name in backticks must exist.
const nameRe = /`((?:go-[a-z]+(?:-[a-z]+)*)|codebase-design|setup-go-skills|which-skill)`/g;
for (const skill of skills) {
  for (const match of skill.text.matchAll(nameRe)) {
    const token = match[1];
    if (!names.has(token) && !KNOWN_EXTRA_TOKENS.has(token)) {
      fail(relative(ROOT, skill.file), `refers to unknown skill \`${token}\``);
    }
  }
}

// The router must name every other skill, so it cannot drift from the set.
const router = skills.find((s) => s.dirName === 'which-skill');
if (router) {
  for (const skill of skills) {
    if (skill === router) continue;
    if (!router.text.includes(`\`${skill.dirName}\``)) {
      fail(relative(ROOT, router.file), `does not mention skill \`${skill.dirName}\``);
    }
  }
}

// Plain-prose hygiene across text files: no em dashes, no emoji.
const roots = ['skills', 'docs', 'evals', 'scripts', 'src', 'bin', 'tests'].map((d) => join(ROOT, d));
const files = [join(ROOT, 'README.md'), join(ROOT, 'AGENTS.md'), join(ROOT, 'ATTRIBUTION.md')];
for (const dir of roots) {
  try {
    files.push(...listFiles(dir));
  } catch {
    // directory may not exist yet
  }
}
const emoji = /\p{Extended_Pictographic}/u;
for (const file of files) {
  if (!TEXT_EXT.has(extname(file))) continue;
  if (file.includes('node_modules')) continue;
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (line.includes('\u2014')) fail(`${relative(ROOT, file)}:${i + 1}`, 'em dash; use a comma, a period or "and"');
    if (emoji.test(line) && basename(file) !== 'lint-skills.mjs') fail(`${relative(ROOT, file)}:${i + 1}`, 'emoji');
  });
}

// Skills stay provider-agnostic: the installer decides the provider. No provider name, no
// provider home directory, and no invocation syntax such as /name, $name or @name. CLAUDE.md
// and AGENTS.md are project files a repository may hold, so they stay allowed. A "Source:" line
// cites where a rule came from.
const providerRe = /Claude Code|\bCodex\b|\bCopilot\b|\bOpenCode\b|\bGrok\b|~\/\.(?:claude|codex|copilot|grok)\b|\.config\/opencode/i;
const invokeRe = new RegExp(`(?:^|[\\s\`(])[/$@](${[...names].join('|')})\\b`);
for (const file of listFiles(join(ROOT, 'skills'))) {
  if (!TEXT_EXT.has(extname(file)) && extname(file) !== '.sh') continue;
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    const where = `${relative(ROOT, file)}:${i + 1}`;
    if (line.startsWith('Source:')) return;
    if (providerRe.test(line)) fail(where, 'names a provider; skills are provider-agnostic, the installer picks the provider');
    if (invokeRe.test(line)) fail(where, 'provider invocation syntax; name the skill in backticks instead');
  });
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`lint-skills: ${skills.length} skills OK`);
