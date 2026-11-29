import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const seedDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');

// A temp data directory holding copies of the seed offering and learners.
export function makeTempData(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enroll-data-'));
  fs.copyFileSync(path.join(seedDir, 'offering.json'), path.join(dir, 'offering.json'));
  fs.copyFileSync(path.join(seedDir, 'learners.json'), path.join(dir, 'learners.json'));
  return dir;
}
