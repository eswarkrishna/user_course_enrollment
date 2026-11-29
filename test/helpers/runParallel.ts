import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export type CliResult = { ok: boolean; code: string; [detail: string]: any };

function runOne(args: string[], dataDir: string): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['src/cli.ts', ...args], {
      cwd: repoRoot,
      env: { ...process.env, ENROLLMENT_DATA_DIR: dataDir },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', reject);
    child.on('close', () => {
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        reject(new Error(`CLI "${args.join(' ')}" printed no JSON. stdout: ${stdout} stderr: ${stderr}`));
      }
    });
  });
}

// Starts every command at the same time and waits for all. Results come back in input order,
// which only matches results to commands; it says nothing about execution order.
export function runParallel(commands: string[][], dataDir: string): Promise<CliResult[]> {
  return Promise.all(commands.map((args) => runOne(args, dataDir)));
}

// Runs one command at a time and waits for each (used for setup that needs a fixed order).
export function runSequential(commands: string[][], dataDir: string): Promise<CliResult[]> {
  return commands.reduce<Promise<CliResult[]>>(
    async (acc, args) => [...(await acc), await runOne(args, dataDir)],
    Promise.resolve([]),
  );
}

// Fresh temp dir: offering capacity 2, prerequisite CS101, learners u01..u12 who all qualify.
export function makeConcurrencyData(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enroll-conc-'));
  fs.writeFileSync(
    path.join(dir, 'offering.json'),
    JSON.stringify({ courseId: 'CS201', capacity: 2, prerequisites: ['CS101'] }),
  );
  const learners = Array.from({ length: 12 }, (_, i) => ({
    learnerId: `u${String(i + 1).padStart(2, '0')}`,
    completedCourses: ['CS101'],
  }));
  fs.writeFileSync(path.join(dir, 'learners.json'), JSON.stringify(learners));
  return dir;
}
