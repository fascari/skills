#!/usr/bin/env node
// Live eval runner. For each scenario it copies the fixture project into a temp
// directory, optionally installs skills and setup guidance into it, runs YOUR
// agent command with the scenario prompt, then grades the result.
//
// It measures quality (grader pass rate), wall time and, when --usage-regex
// captures one, a usage number (tokens or cost) from the agent output. Running it spends model tokens, so it is never part of `npm test`.
//
// Usage:
//   node evals/run.mjs --agent-cmd '<your agent command with {prompt}>' \
//     [--provider claude|codex|copilot|opencode|grok] [--scenario id[,id]] \
//     [--condition with|with-setup|without|both] [--usage-regex '<regex with one number group>'] \
//     [--runs 1] [--dry-run]
//
//   Claude Code: claude -p {prompt} --setting-sources project --permission-mode acceptEdits \
//                --allowedTools 'Bash(go *),Read,Edit,Write' --output-format json
//   Codex:       codex exec --sandbox workspace-write {prompt}
//   Do not pass --bare to Claude Code: bare mode skips skill discovery.
//
//   {prompt} is replaced by the shell-quoted scenario prompt. The command runs in
//   the temp project directory.
//
//   node evals/run.mjs --grade-only <dir> --scenario <id>
//   grades an existing directory without running an agent.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from '../scripts/lib/skills.mjs';
import { applyInstall, context, loadCatalog } from '../src/install.mjs';
import { grade } from './grade.mjs';

const { values } = parseArgs({
  options: {
    'agent-cmd': { type: 'string' },
    provider: { type: 'string', default: 'claude' },
    scenario: { type: 'string' },
    condition: { type: 'string', default: 'both' },
    'usage-regex': { type: 'string' },
    runs: { type: 'string', default: '1' },
    'grade-only': { type: 'string' },
    'dry-run': { type: 'boolean' },
  },
});

const config = JSON.parse(readFileSync(join(ROOT, 'evals', 'scenarios.json'), 'utf8'));
const wanted = values.scenario ? values.scenario.split(',') : config.scenarios.map((s) => s.id);
const scenarios = config.scenarios.filter((s) => wanted.includes(s.id));
if (scenarios.length === 0) {
  console.error(`no scenario matches "${values.scenario}"`);
  process.exit(2);
}

if (values['grade-only']) {
  const results = grade(resolve(values['grade-only']), scenarios[0].graders);
  for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.grader}  ${r.detail.split('\n')[0]}`);
  process.exit(results.every((r) => r.pass) ? 0 : 1);
}

if (!values['agent-cmd'] && !values['dry-run']) {
  console.error('pass --agent-cmd (see the header of this file) or --dry-run');
  process.exit(2);
}

const conditions = values.condition === 'both' ? ['without', 'with'] : [values.condition];
const quote = (text) => `'${text.replace(/'/g, `'\\''`)}'`;
const promptOf = (scenario) => (scenario.promptFile ? readFileSync(join(ROOT, 'evals', scenario.promptFile), 'utf8') : scenario.prompt);
const summary = [];

for (const scenario of scenarios) {
  for (const condition of conditions) {
    for (let run = 1; run <= Number(values.runs); run += 1) {
      const label = `${scenario.id} / ${condition} / run ${run}`;
      if (values['dry-run']) {
        console.log(`would run: ${label}`);
        continue;
      }
      const work = mkdtempSync(join(tmpdir(), `eval-${scenario.id}-`));
      cpSync(join(ROOT, 'evals', scenario.project ?? config.project), work, { recursive: true });
      // A clean git baseline: some agent CLIs refuse to run outside a repository,
      // and a baseline commit makes the agent's changes easy to diff.
      const git = (...args) => execFileSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@example.com', ...args], { cwd: work });
      git('init', '-q');
      git('add', '-A');
      git('commit', '-q', '-m', 'baseline');
      if (condition === 'with' || condition === 'with-setup') {
        const ctx = context({ home: work, cwd: work });
        applyInstall({ providers: [values.provider], scope: 'project', skills: loadCatalog().skills.filter((s) => s.default) }, ctx);
      }
      if (condition === 'with-setup') {
        cpSync(join(ROOT, 'evals', 'fixtures', 'setup', 'AGENTS.md'), join(work, 'AGENTS.md'));
      }
      const started = Date.now();
      const cmd = values['agent-cmd'].replace('{prompt}', quote(promptOf(scenario)));
      const agent = spawnSync('sh', ['-c', cmd], { cwd: work, encoding: 'utf8', timeout: 20 * 60 * 1000 });
      const seconds = Math.round((Date.now() - started) / 1000);
      const results = grade(work, scenario.graders);
      let metric = null;
      if (values['usage-regex']) {
        const m = new RegExp(values['usage-regex']).exec(`${agent.stdout}${agent.stderr}`);
        metric = m ? Number(m[1]) : null;
      }
      const passed = results.filter((r) => r.pass).length;
      summary.push({ scenario: scenario.id, condition, run, passed, total: results.length, seconds, metric, results });
      console.log(`${label}: ${passed}/${results.length} graders, ${seconds}s${metric === null ? '' : `, metric ${metric}`}`);
      rmSync(work, { recursive: true, force: true });
    }
  }
}

if (summary.length > 0) {
  const out = join(ROOT, 'evals', 'results');
  mkdirSync(out, { recursive: true });
  const file = join(out, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(file, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`\nresults written to ${file}`);
}
