#!/usr/bin/env node
// Builds the static documentation site from the catalog and every SKILL.md,
// so the site always matches what the installer ships. Output: site/.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { Marked } from 'marked';
import { ROOT, buildCatalog, listFiles, parseFrontmatter } from './lib/skills.mjs';

const OUT = process.argv[2] ? resolve(process.argv[2]) : join(ROOT, 'site');
const REPO = 'https://github.com/fascari/skills';

const GROUPS = [
  { id: 'engineering', title: 'Task flow and design' },
  { id: 'general', title: 'Shipping and writing' },
  { id: 'go', title: 'Go' },
];

const escape = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Markdown to HTML. Links to sibling Markdown files point at their generated pages.
function markdown() {
  const md = new Marked();
  md.use({
    renderer: {
      code({ text }) {
        return `<pre><code>${escape(text)}</code></pre>\n`;
      },
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        const external = /^[a-z]+:/i.test(href);
        const target = external ? href : href.replace(/\.md(#|$)/, '.html$1');
        return `<a href="${escape(target)}">${label}</a>`;
      },
    },
  });
  return md;
}

function page({ title, depth, body }) {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<link rel="icon" type="image/svg+xml" href="${up}favicon.svg">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<header class="top"><div class="wrap">
<a class="brand" href="${up}index.html">skills</a>
<nav><a href="${up}index.html#skills">Skills</a><a href="${up}flow.html">Flow</a><a href="${up}sources.html">Sources</a><a href="${REPO}">GitHub</a><a href="/">felipeascari.dev</a></nav>
</div></header>
<main class="wrap">
${body}
</main>
<footer class="wrap"><p><a href="${up}sources.html">Sources and credits</a> · Generated from <a href="${REPO}">fascari/skills</a> · MIT licensed</p></footer>
</body>
</html>
`;
}

function badge(skill) {
  return skill.invocation === 'user'
    ? '<span class="badge user">you invoke</span>'
    : '<span class="badge model">agent can load</span>';
}

function card(skill, up) {
  const optIn = skill.default ? '' : '<span class="badge">opt-in</span>';
  return `<a class="card" href="${up}${skill.name}/index.html">
<h3>${escape(skill.name)}</h3>
<p>${escape(skill.description)}</p>
<div class="badges">${badge(skill)}${optIn}</div>
</a>`;
}

function indexPage(catalog) {
  const sections = GROUPS.map((group) => {
    const skills = catalog.skills
      .filter((s) => s.group === group.id)
      .sort((a, b) => (a.invocation === b.invocation ? 0 : a.invocation === 'user' ? -1 : 1));
    if (skills.length === 0) return '';
    return `<section><h2>${escape(group.title)}</h2><div class="grid">${skills.map((s) => card(s, 'skills/')).join('\n')}</div></section>`;
  }).join('\n');

  return page({
    title: 'skills',
    depth: 0,
    body: `<section class="hero">
<h1>Agent skills for software engineering</h1>
<p>A language-agnostic task flow, from an unclear ticket to a reviewed commit, plus Go rules and an installer for Claude Code, Codex CLI, GitHub Copilot, OpenCode and Grok.</p>
<p class="byline">By <a href="/">Felipe Ascari</a></p>
</section>
<section>
<h2>Why these skills</h2>
<p>Throughout my career I have cared about good practices when building systems, whether in code, in architecture or in the process around them. Working with AI agents doesn't change that.</p>
<p>These skills gather what I have learned recently about patterns, coding methods and mental models, especially for Go, the language I have focused on for the last five years. I studied the leading authors on each topic and kept what makes sense in my day-to-day work.</p>
<p>For the development flow I followed many of the fundamentals Matt Pocock teaches at <a href="https://www.aihero.dev/">AI Hero</a>. They have worked well for me so far, and I keep looking for ways to improve the flow. I'm sharing the result here, organized as skills, and I'd welcome your <a href="${REPO}/issues">feedback</a>.</p>
</section>
<section>
<h2>Install</h2>
<pre><code>npx github:fascari/skills add</code></pre>
<p>Then invoke <code>which-skill</code> in the agent you use and describe what you want to do, and it names the skill to run next without running anything. The <a href="flow.html">task flow</a> shows how the steps connect.</p>
</section>
<section id="skills">
<h2>Skills</h2>
<p><strong>You invoke</strong> a skill by typing it, and these orchestrate work or act outside the session. <strong>The agent can load</strong> the others on its own when the task fits.</p>
</section>
${sections}
<section class="built-on">
<h2>Built on published work</h2>
<p>The skills draw on books, style guides and the work of other engineers, and cite them at the end.</p>
<a class="button" href="sources.html">See all sources</a>
</section>`,
  });
}

function skillPages(catalog, md) {
  for (const skill of catalog.skills) {
    const dir = join(ROOT, skill.path);
    const outDir = join(OUT, 'skills', skill.name);
    mkdirSync(outDir, { recursive: true });
    const { body } = parseFrontmatter(readFileSync(join(dir, 'SKILL.md'), 'utf8'));
    const source = `${REPO}/blob/main/${skill.path}/SKILL.md`;
    writeFileSync(
      join(outDir, 'index.html'),
      page({
        title: `${skill.name} | skills`,
        depth: 2,
        body: `<p class="crumbs"><a href="../../index.html#skills">Skills</a> / ${escape(skill.name)}</p>
<div class="badges">${badge(skill)}</div>
<p class="lead">${escape(skill.description)}</p>
<article>${linkSkills(md.parse(body), catalog, '../../').replace(/<code>(references\/[\w-]+)\.md<\/code>/g, '<a href="$1.html"><code>$1.md</code></a>')}</article>
<p class="source"><a href="${source}">View SKILL.md on GitHub</a> · <a href="../../sources.html">All sources</a></p>`,
      }),
    );
    for (const file of listFiles(dir)) {
      const rel = relative(dir, file);
      if (!rel.endsWith('.md') || rel === 'SKILL.md') continue;
      const target = join(outDir, rel.replace(/\.md$/, '.html'));
      mkdirSync(dirname(target), { recursive: true });
      const depth = rel.split('/').length + 1;
      writeFileSync(
        target,
        page({
          title: `${skill.name}: ${rel} | skills`,
          depth,
          body: `<p class="crumbs"><a href="${'../'.repeat(depth - 2)}index.html">${escape(skill.name)}</a> / ${escape(rel)}</p>
<article>${md.parse(readFileSync(file, 'utf8'))}</article>`,
        }),
      );
    }
  }
}

// Turns `skill-name` code spans into links to that skill's page.
function linkSkills(html, catalog, up) {
  const names = new Set(catalog.skills.map((s) => s.name));
  return html.replace(/<code>([a-z][a-z-]*)<\/code>/g, (m, name) =>
    names.has(name) ? `<a href="${up}skills/${name}/index.html"><code>${name}</code></a>` : m,
  );
}

function flowPage(md, catalog) {
  const text = readFileSync(join(ROOT, 'docs', 'flow.md'), 'utf8');
  return page({ title: 'Task flow | skills', depth: 0, body: `<article>${linkSkills(md.parse(text), catalog, '')}</article>` });
}

function sourceLines(file) {
  return readFileSync(file, 'utf8').split('\n').filter((line) => /^Sources?:/.test(line)).map((line) => line.replace(/^Sources?:\s*/, '').replace(/^[a-z]/, (c) => c.toUpperCase()));
}

// Every source the skills cite, read from the skills so the page cannot drift from them.
function sourcesPage(md, catalog) {
  const sections = GROUPS.map((group) => {
    const rows = catalog.skills.filter((s) => s.group === group.id).flatMap((skill) => {
      const lines = listFiles(join(ROOT, skill.path)).filter((f) => f.endsWith('.md')).sort().flatMap(sourceLines);
      return lines.length > 0 ? [`- \`${skill.name}\`: ${lines.join(' ')}`] : [];
    });
    return `## ${group.title}\n\n${rows.join('\n')}`;
  });
  const attribution = readFileSync(join(ROOT, 'ATTRIBUTION.md'), 'utf8');
  const licenses = attribution.slice(attribution.indexOf('These works carry'));
  const text = `# Sources\n\nThe skills paraphrase published work and copy no passage.\n\n${sections.join('\n\n')}\n\n## Licenses\n\n${licenses}`;
  return page({ title: 'Sources | skills', depth: 0, body: `<article>${linkSkills(md.parse(text), catalog, '')}</article>` });
}

const catalog = buildCatalog();
const md = markdown();
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.html'), indexPage(catalog));
writeFileSync(join(OUT, 'flow.html'), flowPage(md, catalog));
writeFileSync(join(OUT, 'sources.html'), sourcesPage(md, catalog));
skillPages(catalog, md);
cpSync(join(ROOT, 'site-assets'), OUT, { recursive: true });
cpSync(join(ROOT, 'docs', 'images'), join(OUT, 'images'), { recursive: true });
writeFileSync(join(OUT, '.nojekyll'), '');
console.log(`site: ${catalog.skills.length} skills written to ${relative(process.cwd(), OUT) || '.'}`);
