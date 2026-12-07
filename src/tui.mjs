import * as p from '@clack/prompts';
import { PROVIDERS, PROVIDER_NAMES, detectProviders, resolveTargets } from './providers.mjs';

// Interactive flow for `add`. Returns null when the user cancels.
// Nothing is preselected for providers: the user opts in to every tool.
export async function promptAdd({ catalog, ctx, scope, mode, show }) {
  p.intro('fascari-skills');
  const detected = new Set(detectProviders(ctx.home));

  const providers = await p.multiselect({
    message: 'Which tools should receive the skills? (space to select)',
    options: PROVIDER_NAMES.map((name) => ({
      value: name,
      label: PROVIDERS[name].label,
      hint: detected.has(name) ? 'detected on this machine' : undefined,
    })),
    required: true,
  });
  if (p.isCancel(providers)) return cancel();

  const chosenScope = await p.select({
    message: 'Where should they be installed?',
    initialValue: scope,
    options: [
      { value: 'user', label: 'User', hint: 'available in every project' },
      { value: 'project', label: 'Project', hint: `only in ${ctx.cwd}` },
    ],
  });
  if (p.isCancel(chosenScope)) return cancel();

  const skills = await p.multiselect({
    message: 'Which skills?',
    options: catalog.skills.map((skill) => ({
      value: skill.name,
      label: skill.name,
      hint: [skill.default ? null : 'opt-in', skill.invocation === 'user' ? 'you invoke it' : null].filter(Boolean).join(', ') || undefined,
    })),
    initialValues: catalog.skills.filter((s) => s.default).map((s) => s.name),
    required: true,
  });
  if (p.isCancel(skills)) return cancel();

  const chosenMode = await p.select({
    message: 'How should they be installed?',
    initialValue: mode,
    options: [
      { value: 'copy', label: 'Copy', hint: 'independent files, update with the update command' },
      { value: 'link', label: 'Link', hint: 'symlink to this checkout, edits apply immediately' },
    ],
  });
  if (p.isCancel(chosenMode)) return cancel();

  const { targets, skipped } = resolveTargets(providers, chosenScope, ctx);
  const lines = targets.map((t) => `${show(t.dir)}  [${t.providers.join(', ')}]`);
  for (const note of skipped) lines.push(`skipped ${note.provider}: ${note.reason}`);
  lines.push('', `${skills.length} skill(s), ${chosenMode} mode`);
  p.note(lines.join('\n'), 'Plan');

  const confirmed = await p.confirm({ message: 'Install?' });
  if (p.isCancel(confirmed) || !confirmed) return cancel();

  p.outro('Installing');
  return { providers, scope: chosenScope, mode: chosenMode, skills };
}

function cancel() {
  p.cancel('Cancelled');
  return null;
}
