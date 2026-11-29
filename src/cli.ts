import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnrollmentService } from './composition.ts';
import { FileConfigSource } from './store/FileConfigSource.ts';
import { FileLock } from './store/FileLock.ts';
import { FileStateRepository } from './store/FileStateRepository.ts';

const USAGE = 'Usage: enroll <learnerId> | drop <learnerId> | status';

type Output = { ok: boolean; code: string; message?: string; [detail: string]: unknown };

const invalid = (message: string): Output => ({ ok: false, code: 'INVALID_REQUEST', message: `${message} ${USAGE}` });

// Thin layer: pick the command, call the service, return one result object.
async function execute(argv: string[], dataDir: string): Promise<Output> {
  const [command, learnerId] = argv;
  if (command !== 'enroll' && command !== 'drop' && command !== 'status') {
    return invalid(command ? `Unknown command "${command}".` : 'No command given.');
  }
  if (command !== 'status' && !learnerId) return invalid(`The ${command} command needs a learner ID.`);

  const service = createEnrollmentService({
    config: new FileConfigSource(dataDir),
    state: new FileStateRepository(dataDir),
    lock: new FileLock(dataDir),
    clock: { now: () => new Date().toISOString() },
  });
  if (command === 'enroll') return service.enroll(learnerId);
  if (command === 'drop') return service.drop(learnerId);
  return service.status();
}

async function main(): Promise<void> {
  const defaultDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
  const dataDir = process.env.ENROLLMENT_DATA_DIR || defaultDir;
  let result: Output;
  try {
    result = await execute(process.argv.slice(2), dataDir);
  } catch (err) {
    result = { ok: false, code: 'INTERNAL_ERROR', message: err instanceof Error ? err.message : String(err) };
  }
  process.stdout.write(JSON.stringify(result) + '\n');
  process.exitCode = result.ok ? 0 : 1;
}

await main();
