// Runs go-gates each time a session is about to go idle, and hands a failure back to the agent.
// Installed by fascari-skills, which refreshes it on update. Every decision about the code belongs to go-gates.
import { spawn } from 'node:child_process';

const COMMAND = ['__GO_GATES_COMMAND__'];
const TIMEOUT_MS = 600_000;
const MAX_BLOCKS = 5;

function ask(cwd, sessionID) {
  return new Promise((resolve) => {
    const child = spawn(COMMAND[0], COMMAND.slice(1), { cwd, stdio: ['pipe', 'pipe', 'pipe'], timeout: TIMEOUT_MS });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr = (stderr + chunk).slice(-500)));
    child.on('error', (error) => resolve(unchecked(error.message)));
    child.on('close', (code, signal) => {
      if (code !== 0) return resolve(unchecked(`exit ${code ?? signal} ${stderr.trim()}`));
      resolve(answerIn(stdout.trim()));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify({ session_id: sessionID, cwd, hook_event_name: 'Stop' }));
  });
}

function answerIn(stdout) {
  if (stdout === '') return {};
  try {
    const { decision, reason, systemMessage } = JSON.parse(stdout);
    if (decision === 'block' && reason) return { reason };
    if (systemMessage) return { notice: systemMessage };
  } catch {
    // Falls through: output that is not an answer means nothing was checked.
  }
  return unchecked('it printed no known answer');
}

function unchecked(why) {
  return { notice: `go-gates did not run, so nothing was verified: ${why}` };
}

async function setup(ctx) {
  const cwd = ctx.location.directory;
  const running = new Set();
  const blocks = new Map();
  const lastNotice = new Map();
  const relaying = new Set();

  // A plugin has no way to show a warning, so the agent relays it, and only once while it stays the same.
  async function tell(sessionID, notice) {
    // The log file has a new name on every run, so it says nothing about the notice being new.
    const subject = notice.replace(/^Full output in .*$/gm, '');
    if (lastNotice.get(sessionID) === subject) return;
    lastNotice.set(sessionID, subject);
    relaying.add(sessionID);
    await ctx.session.synthetic({ sessionID, text: `Change nothing and tell the user, in their language: ${notice}` });
  }

  async function onIdle({ sessionID, background = [] }) {
    if (running.has(sessionID)) return;
    // This stop only ends the relay of a notice. Checking it could send another notice, without end.
    if (relaying.delete(sessionID)) return;
    running.add(sessionID);
    try {
      const session = await ctx.session.get({ sessionID });
      // A subagent still running wakes the session when it ends, and that later stop is the one to check.
      const waiting = background.some((work) => work.kind === 'subagent' && work.sessionID === sessionID);
      if (session.parentID || waiting) return;
      const { reason, notice } = await ask(cwd, sessionID);
      const count = reason ? (blocks.get(sessionID) ?? 0) + 1 : 0;
      if (count > MAX_BLOCKS) {
        blocks.delete(sessionID);
        await tell(sessionID, `go-gates still fails after ${MAX_BLOCKS} attempts.\n${reason}`);
        return;
      }
      blocks.set(sessionID, count);
      if (reason) await ctx.session.synthetic({ sessionID, text: reason });
      else if (notice) await tell(sessionID, notice);
      else lastNotice.delete(sessionID);
    } catch (error) {
      // A hook that throws fails the user's session, so the CI is what catches this change.
      console.warn(`go-gates hook: ${error}`);
    } finally {
      running.delete(sessionID);
    }
  }

  const registration = await ctx.session.hook('experimental.idle', onIdle);
  return () => registration.dispose();
}

export default { id: 'go-gates', setup };
