export const HELP = `Course enrollment for one course offering.

Usage:
  node src/cli.ts enroll <learnerId>   Enroll a learner, or put them on the waitlist if the course is full.
  node src/cli.ts drop <learnerId>     Drop an enrolled learner. The earliest eligible waitlisted learner is promoted.
  node src/cli.ts status               Show seats used and who is enrolled or waiting.
  node src/cli.ts --help               Show this help.

Every command prints one line of JSON. Exit code 0 means success, 1 means the request was not carried out.

Environment:
  ENROLLMENT_DATA_DIR   Folder that holds offering.json, learners.json and state.json (default: the data folder of this project).

Examples:
  node src/cli.ts enroll alice
  node src/cli.ts status
`;
