import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

const out = mkdtempSync(join(tmpdir(), 'fs-test-site-'));
after(() => rmSync(out, { recursive: true, force: true }));

describe('documentation site', () => {
  it('builds a page for every skill plus the index, flow and sources', () => {
    execFileSync(process.execPath, ['scripts/build-site.mjs', out]);
    const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'));
    for (const page of ['index.html', 'flow.html', 'sources.html', 'style.css', 'favicon.svg']) {
      assert.ok(existsSync(join(out, page)), `${page} is missing`);
    }
    for (const skill of catalog.skills) {
      assert.ok(existsSync(join(out, 'skills', skill.name, 'index.html')), `${skill.name} has no page`);
    }
    const index = readFileSync(join(out, 'index.html'), 'utf8');
    for (const skill of catalog.skills) assert.ok(index.includes(`skills/${skill.name}/index.html`), `${skill.name} is not linked from the index`);
    const skill = readFileSync(join(out, 'skills', catalog.skills[0].name, 'index.html'), 'utf8');
    assert.ok(index.includes('rel="icon" type="image/svg+xml" href="favicon.svg"'));
    assert.ok(skill.includes('href="../../favicon.svg"'));
  });
});
