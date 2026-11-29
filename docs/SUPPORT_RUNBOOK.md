# Support runbook

For the person who runs this tool. No developer knowledge needed. All example outputs below were copied from real runs (folder names and times will differ on your machine).

## 1. What this tool does

- It manages **one course** (`CS201`, 2 seats): enroll a learner, drop a learner, show who is in.
- When the course is full, an eligible learner joins a waitlist. When an enrolled learner drops, the earliest eligible waitlisted learner is promoted.
- A learner must have completed the required course (`CS101`) to enroll or be waitlisted.

## 2. What you need

- Node 22.18 or newer. Check with `node --version` (it should print `v22.18.0` or higher).
- Nothing else: no `npm install`, no internet. Open a terminal (PowerShell on Windows) in the project folder.

## 3. First check: `npm run smoke`

Run this first. It changes nothing in your data (it tests on a temporary copy).

```
$ npm run smoke
PASS Node version v22.23.5 (22.18 or newer needed)
PASS offering.json and learners.json are valid (CS201, 6 learners) in <project>/data
PASS data folder is writable: <project>/data
PASS CLI status works on a temporary copy
PASS enroll then drop of alice works on a temporary copy
PASS state.json: no state yet (it is created by the first enrollment)
PASS no stale lock or guard files
All checks passed.
```

A `FAIL` line comes with a `Fix:` hint. A `WARN` line is not fatal: read it, and see section 10.

## 4. See it work: `npm run demo`

Runs a 12-step story on a temporary copy of the data. It never touches your real data. If any step behaves differently from expected it stops and says which one.

```
$ npm run demo
Step 1: status (nothing enrolled yet)
  -> STATUS: CS201: 0 of 2 seats taken, 0 on the waitlist.
Step 2: enroll alice
  -> ENROLLED: alice is enrolled.
Step 3: enroll bob (the last seat)
  -> ENROLLED: bob is enrolled.
Step 4: enroll carol (course is full)
  -> WAITLISTED: The course is full. carol is on the waitlist at position 1.
Step 5: enroll dave (course is full)
  -> WAITLISTED: The course is full. dave is on the waitlist at position 2.
Step 6: enroll erin (missing the prerequisite)
  -> PREREQUISITE_NOT_MET: erin has not completed the required course(s): CS101. Not enrolled and not waitlisted.
Step 7: enroll alice again (duplicate request)
  -> ALREADY_ENROLLED: alice is already enrolled. Nothing changed.
Step 8: drop alice (carol should be promoted)
  -> DROPPED: alice has dropped. carol was promoted from the waitlist.
Step 9: drop alice again (repeated drop)
  -> NOT_ENROLLED: alice is not currently enrolled, so there is nothing to drop. Nothing changed.
Step 10: simulating a records change: dave's completed courses are cleared
Step 11: drop bob (dave is first in line but no longer eligible)
  -> DROPPED: bob has dropped. Removed from the waitlist because prerequisites are no longer met: dave.
Step 12: status (only carol enrolled, waitlist empty)
  -> STATUS: CS201: 1 of 2 seats taken, 0 on the waitlist.
Demo finished: all 12 steps behaved as expected.
```

## 5. Every command

Each command prints exactly one line of JSON. Exit code `0` = success, `1` = the request was not carried out (nothing changed). Learner IDs use letters, digits, `-` or `_`.

**Help**: `npm start -- --help` (or `-h`) prints the usage text (plain text, not JSON).

**Status**: `npm start -- status`
```
{"ok":true,"code":"STATUS","courseId":"CS201","capacity":2,"seatsUsed":0,"enrolled":[],"waitlist":[],"message":"CS201: 0 of 2 seats taken, 0 on the waitlist."}
```

**Enroll**: `npm start -- enroll alice`
```
{"ok":true,"code":"ENROLLED","learnerId":"alice","message":"alice is enrolled."}
```
When the course is full the same command gives:
```
{"ok":true,"code":"WAITLISTED","learnerId":"carol","position":1,"message":"The course is full. carol is on the waitlist at position 1."}
```

**Drop**: `npm start -- drop alice` (only for enrolled learners)
```
{"ok":true,"code":"DROPPED","learnerId":"alice","promoted":"carol","removedIneligible":[],"message":"alice has dropped. carol was promoted from the waitlist."}
```

To use a different data folder, set `ENROLLMENT_DATA_DIR` (for example in PowerShell: `$env:ENROLLMENT_DATA_DIR="C:\my data"`).

## 6. Result codes

| Code | Meaning | What to do |
|------|---------|------------|
| `ENROLLED` | Learner has a seat. | Nothing. |
| `WAITLISTED` | Course full; learner is in the queue at `position`. | Nothing. |
| `ALREADY_ENROLLED` | Learner already has a seat. Nothing changed. | Nothing. |
| `ALREADY_WAITLISTED` | Learner is already in the queue. Nothing changed. | Nothing. |
| `PREREQUISITE_NOT_MET` | Learner lacks required courses (`missing` lists them). Not enrolled, not waitlisted. | Check `learners.json` if the record looks wrong (section 9). |
| `UNKNOWN_LEARNER` | ID not found in `learners.json`. | Check the spelling. |
| `DROPPED` | Seat freed. `promoted` is who got it (if anyone); `removedIneligible` lists waitlisted learners removed because they no longer qualify. | Nothing. |
| `NOT_ENROLLED` | Learner has no seat (never enrolled, already dropped, or only waitlisted). Nothing changed. | Nothing. |
| `STATUS` | Current seats, enrolled list and waitlist. | Nothing. |
| `INVALID_REQUEST` | Missing or badly formed command or ID. | Run `npm start -- --help`. |
| `LOCK_TIMEOUT` | Another command held the data for too long. | See section 10. |
| `STATE_CORRUPT` | The state file is damaged. It was not changed. | See section 10. |
| `INTERNAL_ERROR` | Something unexpected. | Send the output to the developer (section 11). |

## 7. Reset: erases all enrollments and the waitlist

```
$ npm run reset
Would delete these files in <data folder>:
  state.json
Nothing was deleted. This erases all enrollments and the waitlist. To go ahead, run: npm run reset -- --yes
```
```
$ npm run reset -- --yes
Resetting these files in <data folder>:
  state.json
Reset done. All enrollments and the waitlist are erased; the course and learner files are unchanged.
```
**Warning:** this cannot be undone. Copy `state.json` first if unsure. Reset refuses (exit 1) if a lock file is recent, because another command may be running; wait a minute and retry.

## 8. Reading the state file

`data/state.json` is created by the first enrollment. **Never edit it by hand.**

```
{
  "enrolled": [
    { "learnerId": "alice", "enrolledAt": "2026-11-29T19:50:40.758Z" },
    { "learnerId": "bob", "enrolledAt": "2026-11-29T19:50:40.839Z" }
  ],
  "waitlist": [
    { "learnerId": "carol", "joinedAt": "2026-11-29T19:50:40.915Z", "seq": 1 }
  ],
  "nextSeq": 2
}
```
- `enrolled`: learners who hold a seat.
- `waitlist`: learners waiting, in order. `seq` is their place in line (smaller = earlier). Gaps in `seq` are normal.
- `nextSeq`: the `seq` the next waitlisted learner will get.

## 9. Simulating a changed learner record

Edit `data/learners.json` (the tool re-reads it on every command). Example: remove `CS101` from `dave`'s `completedCourses`. Next time a seat opens and `dave` is first in line, `dave` is removed from the waitlist instead of promoted (the demo's steps 10 and 11 show this).

## 10. Troubleshooting

- **`LOCK_TIMEOUT`**: another command may still be running (check for another open terminal). Wait 30 seconds and try again. On Windows a command may wait a fraction of a second while the previous command's lock file is deleted; this is automatic and needs no action. Lock files `state.json.lock` and `state.json.lock.guard` are short-lived and clear themselves (after 30 and 5 seconds). If it keeps happening and no other command is running, run `npm run smoke` (a stale lock shows as `WARN`), then `npm run reset` only if the lock file is old.
  ```
  {"ok":false,"code":"LOCK_TIMEOUT","message":"Another operation is using the data and did not finish in time. Try again in a few seconds. If it keeps happening, see the runbook section on LOCK_TIMEOUT (lock file: <data folder>/state.json.lock)."}
  ```
- **`STATE_CORRUPT`**: **do not delete the file.** Copy `state.json` somewhere safe, then send it to the developer. The `reason` field says what is wrong. Reset only with the developer's approval.
  ```
  {"ok":false,"code":"STATE_CORRUPT","message":"The state file <data folder>/state.json could not be read. It has not been changed. See the runbook section on STATE_CORRUPT.","reason":"state file is not valid JSON"}
  ```
- **`UNKNOWN_LEARNER`**: spelling, or the learner is missing from `learners.json`.
- **Wrong Node version**: `npm test`, `npm start`, `npm run smoke`, `demo` and `reset` stop with `Node 22.18 or newer is required; found X` (X is your version). Install Node 22.18 or newer (current 22 LTS from nodejs.org), open a new terminal, check `node --version`.
  Without this guard, an old Node fails with `Unknown file extension ".ts"` or a test run that finds 0 tests.
- **Permission denied / folder not writable**: `npm run smoke` shows it; use a folder you can write to via `ENROLLMENT_DATA_DIR`.
- **Windows**: use PowerShell; put paths with spaces in quotes.

## 11. When to escalate, and what to send

Send the developer: the exact command you ran, its full output, the output of `node --version`, and a copy of `data/state.json`.
