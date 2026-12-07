#!/usr/bin/env node
// Blocklist gate for a public repository: fails when a file mentions a term
// that must never appear (an employer, a company, a product).
//
// The blocklist is read from, in order of precedence:
//   1. the SCRUB_TERMS environment variable (newline or comma separated)
//   2. a .scrub-terms file at the repository root (gitignored)
//   3. ~/.config/skills-scrub/terms
// One term per line. A plain term matches case-insensitively as a substring, or
// as a whole word when it is 4 characters or shorter. A line "re:PATTERN" is a
// case-insensitive regular expression. Lines starting with "#" are comments.
//
// The report prints file and line only. It never prints the matched term, so a
// CI log cannot leak the list.
//
// Built-in checks always run: absolute home directory paths and e-mail
// addresses (other than reserved example domains).
//
// Usage:
//   scrub.mjs [ROOT]              scan every non-ignored file under ROOT
//   scrub.mjs --message FILE      scan one commit message file (for a commit-msg hook)
//
// Exit: 0 clean, 1 findings. With no blocklist, exit 0 with a warning unless
// SCRUB_REQUIRED=1, which turns a missing blocklist into a failure.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const args = process.argv.slice(2);
const messageIndex = args.indexOf('--message');
const messageFile = messageIndex >= 0 ? args[messageIndex + 1] : null;
const rootArg = args.find((arg, i) => !arg.startsWith('--') && (messageIndex < 0 || i !== messageIndex + 1));
const root = resolve(rootArg ?? new URL('../', import.meta.url).pathname);

function loadTerms() {
  if (process.env.SCRUB_TERMS) return process.env.SCRUB_TERMS.split(/[\n,]/);
  for (const file of [join(root, '.scrub-terms'), join(homedir(), '.config', 'skills-scrub', 'terms')]) {
    if (existsSync(file)) return readFileSync(file, 'utf8').split('\n');
  }
  return null;
}

function compile(raw) {
  const rules = [];
  for (const line of raw) {
    const term = line.trim();
    if (!term || term.startsWith('#')) continue;
    if (term.startsWith('re:')) {
      rules.push(new RegExp(term.slice(3), 'i'));
      continue;
    }
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rules.push(new RegExp(term.length <= 4 ? `\\b${escaped}\\b` : escaped, 'i'));
  }
  return rules;
}

const rawTerms = loadTerms();
const blocklist = rawTerms ? compile(rawTerms) : [];

const builtin = [
  { re: /\/(?:Users|home)\/[A-Za-z0-9._-]+\//, label: 'absolute home path' },
  {
    re: /\b[A-Za-z0-9._%+-]+@(?!example\.(?:com|org|net)\b|users\.noreply\.github\.com\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
    label: 'e-mail address',
  },
];

function scanText(label, text, out) {
  text.split('\n').forEach((line, i) => {
    if (messageFile && line.startsWith('#')) return;
    blocklist.forEach((re, index) => {
      if (re.test(line)) out.push(`${label}:${i + 1}  blocklist entry #${index + 1}`);
    });
    for (const { re, label: why } of builtin) {
      if (re.test(line)) out.push(`${label}:${i + 1}  ${why}`);
    }
  });
}

if (messageFile) {
  const findings = [];
  scanText('commit message', readFileSync(messageFile, 'utf8'), findings);
  if (findings.length > 0) {
    console.error(findings.join('\n'));
    console.error('\nscrub: the commit message names a blocked term. Reword it and commit again.');
    process.exit(1);
  }
  process.exit(0);
}

let files;
try {
  files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
} catch {
  console.error('scrub: not a git repository, cannot list files');
  process.exit(2);
}

const findings = [];
for (const rel of files) {
  if (rel.startsWith('node_modules/') || rel === 'package-lock.json') continue;
  let text;
  try {
    text = readFileSync(join(root, rel), 'utf8');
  } catch {
    continue;
  }
  if (text.includes('\0')) continue;
  text.split('\n').forEach((line, i) => {
    blocklist.forEach((re, index) => {
      if (re.test(line)) findings.push(`${rel}:${i + 1}  blocklist entry #${index + 1}`);
    });
    for (const { re, label } of builtin) {
      if (re.test(line)) findings.push(`${rel}:${i + 1}  ${label}`);
    }
  });
}

if (rawTerms === null) {
  console.warn('scrub: no blocklist found (SCRUB_TERMS, .scrub-terms or ~/.config/skills-scrub/terms); only built-in checks ran');
  if (process.env.SCRUB_REQUIRED === '1') {
    console.error('scrub: SCRUB_REQUIRED=1 and no blocklist is configured');
    process.exit(1);
  }
}

if (findings.length > 0) {
  console.error(findings.join('\n'));
  console.error(`\nscrub: ${findings.length} finding(s) in ${relative(process.cwd(), root) || '.'}`);
  process.exit(1);
}
console.log(`scrub: clean (${files.length} files, ${blocklist.length} blocklist entries)`);
