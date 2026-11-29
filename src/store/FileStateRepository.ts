import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { StateRepository } from '../core/ports.ts';
import type { EnrollmentState } from '../core/types.ts';
import { FileConfigSource } from './FileConfigSource.ts';

const ID_FORMAT = /^[A-Za-z0-9_-]+$/;

const isObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const isPositiveInt = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v > 0;
const isNonEmptyString = (v: unknown): boolean => typeof v === 'string' && v.length > 0;
const isLearnerId = (v: unknown): boolean => typeof v === 'string' && ID_FORMAT.test(v);

export class FileStateRepository implements StateRepository {
  private readonly dataDir: string;
  private readonly config: FileConfigSource;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    this.config = new FileConfigSource(dataDir);
  }

  private get statePath(): string {
    return path.join(this.dataDir, 'state.json');
  }

  async loadState(): Promise<EnrollmentState> {
    let text: string;
    try {
      text = await fs.readFile(this.statePath, 'utf8');
    } catch (err: any) {
      if (err?.code === 'ENOENT') return { enrolled: [], waitlist: [], nextSeq: 1 };
      throw err;
    }
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      throw this.corrupt('state file is not valid JSON');
    }
    const reason = await this.firstBrokenRule(value);
    if (reason) throw this.corrupt(reason);
    return value as EnrollmentState;
  }

  async saveState(state: EnrollmentState): Promise<void> {
    const tmp = path.join(this.dataDir, `state.json.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
    try {
      await fs.writeFile(tmp, JSON.stringify(state, null, 2));
      await fs.rename(tmp, this.statePath);
    } catch (err) {
      await fs.rm(tmp, { force: true });
      throw err;
    }
  }

  private corrupt(reason: string): Error {
    const err = new Error(`State file is corrupt: ${reason} (${this.statePath})`) as Error & {
      code: string;
      path: string;
      reason: string;
    };
    err.code = 'STATE_CORRUPT';
    err.path = this.statePath;
    err.reason = reason;
    return err;
  }

  // Returns the first broken rule (spec 03 rules 1-9) or null when the state is valid.
  private async firstBrokenRule(value: unknown): Promise<string | null> {
    if (!isObject(value)) return 'state must be a JSON object';
    const { enrolled, waitlist, nextSeq } = value;
    if (!Array.isArray(enrolled)) return 'enrolled must be an array';
    if (!Array.isArray(waitlist)) return 'waitlist must be an array';
    for (const [i, entry] of enrolled.entries()) {
      if (!isObject(entry)) return `enrolled[${i}] must be an object`;
      if (!isLearnerId(entry.learnerId)) return `enrolled[${i}].learnerId must be a valid learner ID`;
      if (!isNonEmptyString(entry.enrolledAt)) return `enrolled[${i}].enrolledAt must be a non-empty string`;
    }
    for (const [i, entry] of waitlist.entries()) {
      if (!isObject(entry)) return `waitlist[${i}] must be an object`;
      if (!isLearnerId(entry.learnerId)) return `waitlist[${i}].learnerId must be a valid learner ID`;
      if (!isNonEmptyString(entry.joinedAt)) return `waitlist[${i}].joinedAt must be a non-empty string`;
      if (!isPositiveInt(entry.seq)) return `waitlist[${i}].seq must be a positive integer`;
    }
    if (!isPositiveInt(nextSeq)) return 'nextSeq must be a positive integer';
    const seen = new Set<string>();
    for (const [list, entries] of [['enrolled', enrolled], ['waitlist', waitlist]] as const) {
      const inList = new Set<string>();
      for (const entry of entries) {
        const id = (entry as { learnerId: string }).learnerId;
        if (inList.has(id)) return `${id} appears twice in ${list}`;
        if (seen.has(id) && !inList.has(id)) return `${id} appears in both enrolled and waitlist`;
        inList.add(id);
      }
      inList.forEach((id) => seen.add(id));
    }
    for (let i = 1; i < waitlist.length; i++) {
      if ((waitlist[i] as any).seq <= (waitlist[i - 1] as any).seq) {
        return `waitlist[${i}].seq must be greater than waitlist[${i - 1}].seq`;
      }
    }
    for (const [i, entry] of waitlist.entries()) {
      if ((entry as any).seq >= (nextSeq as number)) return `waitlist[${i}].seq must be less than nextSeq`;
    }
    const offering = await this.config.loadOffering();
    if (enrolled.length > offering.capacity) {
      return `enrolled count ${enrolled.length} exceeds capacity ${offering.capacity}`;
    }
    return null;
  }
}
