// Machine-friendly queue: at most `n` processes hold a named slot at once. Stale slots of dead processes are reclaimed.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
export async function slot(name: string, n: number): Promise<() => void> {
  mkdirSync('.cache', { recursive: true }); let told = false;
  for (;;) {
    for (let i = 0; i < n; i++) {
      const f = `.cache/${name}.${i}.lock`; let free = false;
      try { writeFileSync(f, String(process.pid), { flag: 'wx' }); free = true; } catch { try { const pid = Number(readFileSync(f, 'utf8')); if (pid && !alive(pid)) rmSync(f, { force: true }); } catch { /* just released */ } }
      if (free) { const done = () => { try { if (readFileSync(f, 'utf8') === String(process.pid)) rmSync(f, { force: true }); } catch { /* gone */ } }; process.on('exit', done); for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => process.exit(1)); return done; }
    }
    if (!told) { told = true; console.log(`waiting for a free ${name} slot...`); } await new Promise((r) => setTimeout(r, 250 + Math.random() * 250));
  }
}
