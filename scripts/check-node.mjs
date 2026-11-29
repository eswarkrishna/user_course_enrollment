// Plain JavaScript on purpose: it must run on a Node too old to load .ts files.
// Usage: node scripts/check-node.mjs [version]   (version is only for tests)
const [REQ_MAJOR, REQ_MINOR] = [22, 18];
const found = (process.argv[2] ?? process.versions.node).replace(/^v/, '');
const [major, minor] = found.split('.').map(Number);

if (major > REQ_MAJOR || (major === REQ_MAJOR && minor >= REQ_MINOR)) process.exit(0);

console.error(`Node ${REQ_MAJOR}.${REQ_MINOR} or newer is required; found ${found}.`);
console.error('Upgrade: install the current Node 22 LTS from https://nodejs.org (or `nvm install 22` / `fnm install 22`),');
console.error('then open a new terminal and check `node --version`.');
process.exit(1);
