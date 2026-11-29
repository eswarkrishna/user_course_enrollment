import fs from 'node:fs/promises';
import path from 'node:path';
import type { ConfigSource } from '../core/ports.ts';
import type { Learner, Offering } from '../core/types.ts';

export class FileConfigSource implements ConfigSource {
  private readonly dataDir: string;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
  }

  async loadOffering(): Promise<Offering> {
    const value = await this.readJson('offering.json');
    const o = value as Partial<Offering> | null;
    const ok =
      o !== null &&
      typeof o === 'object' &&
      typeof o.courseId === 'string' &&
      Number.isInteger(o.capacity) &&
      (o.capacity as number) >= 1 &&
      Array.isArray(o.prerequisites) &&
      o.prerequisites.every((p) => typeof p === 'string');
    if (!ok) throw new Error('offering.json has an invalid shape');
    return o as Offering;
  }

  async loadLearners(): Promise<Learner[]> {
    const value = await this.readJson('learners.json');
    const ok =
      Array.isArray(value) &&
      value.every(
        (l) =>
          l !== null &&
          typeof l === 'object' &&
          typeof l.learnerId === 'string' &&
          Array.isArray(l.completedCourses) &&
          l.completedCourses.every((c: unknown) => typeof c === 'string'),
      );
    if (!ok) throw new Error('learners.json must be an array of { learnerId, completedCourses }');
    return value as Learner[];
  }

  private async readJson(name: string): Promise<unknown> {
    const file = path.join(this.dataDir, name);
    const text = await fs.readFile(file, 'utf8');
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`${name} is not valid JSON`);
    }
  }
}
