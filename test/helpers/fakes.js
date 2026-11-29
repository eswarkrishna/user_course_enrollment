'use strict';

const fs = require('node:fs');
const path = require('node:path');

const dataDir = path.join(__dirname, '..', '..', 'data');
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));

const emptyState = () => ({ enrolled: [], waitlist: [], nextSeq: 1 });

// In-memory store that counts saveState calls and keeps its own copies.
function createFakeStore({ offering, learners, state } = {}) {
  const store = {
    offering: offering || readJson('offering.json'),
    learners: learners || readJson('learners.json'),
    state: state || emptyState(),
    saveCount: 0,
    failWith: null,
    async loadOffering() { if (store.failWith) throw store.failWith; return structuredClone(store.offering); },
    async loadLearners() { if (store.failWith) throw store.failWith; return structuredClone(store.learners); },
    async loadState() { if (store.failWith) throw store.failWith; return structuredClone(store.state); },
    async saveState(next) { store.saveCount += 1; store.state = structuredClone(next); },
  };
  return store;
}

const fakeLock = { async withLock(fn) { return fn(); } };
const fakeClock = { now: () => '2026-01-01T00:00:00.000Z' };

module.exports = { createFakeStore, fakeLock, fakeClock, emptyState };
