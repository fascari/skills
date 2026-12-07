#!/usr/bin/env node
// Generates catalog.json from the skills tree. With --check, fails when the
// committed catalog.json is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildCatalog } from './lib/skills.mjs';

const target = join(ROOT, 'catalog.json');
const next = `${JSON.stringify(buildCatalog(), null, 2)}\n`;

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(target, 'utf8');
  } catch {
    // missing file counts as drift
  }
  if (current !== next) {
    console.error('catalog.json is out of date. Run: npm run catalog');
    process.exit(1);
  }
  console.log('catalog.json is up to date');
} else {
  writeFileSync(target, next);
  console.log(`wrote catalog.json (${JSON.parse(next).skills.length} skills)`);
}
