import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Runs scripts/<name>.ts in a separate process and returns its exit code and output.
export function script(name: string, env: Record<string, string> = {}, ...args: string[]) {
  const res = spawnSync(process.execPath, [`scripts/${name}.ts`, ...args], {
    cwd: repoRoot,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
  return { status: res.status, stdout: res.stdout, stderr: res.stderr };
}
