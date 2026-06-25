#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { unlockPdf } from './unlock.js';

const USAGE = `pdfunlock — remove passwords from PDF files

Usage:
  Shared password (all files use the same password):
    pdfunlock --password SECRET file1.pdf file2.pdf ...

  Per-file passwords (when they differ):
    pdfunlock --entry "file1.pdf=pw1" --entry "file2.pdf=pw2" ...

Options:
  -p, --password <pw>   Shared password applied to all positional files.
  -e, --entry <p=pw>    Repeatable. A "path=password" pair. Mutually exclusive
                        with --password / positional files. Split on the first
                        "=", so passwords may contain "=".
      --suffix <s>      Output filename suffix (default: "-unlocked").
  -f, --force           Overwrite the output file if it already exists.
  -h, --help            Show this help.

Output is written next to each original as <name><suffix>.pdf (non-destructive).
`;

function fail(message) {
  console.error(`Error: ${message}\n`);
  console.error(USAGE);
  process.exit(2);
}

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      password: { type: 'string', short: 'p' },
      entry: { type: 'string', short: 'e', multiple: true },
      suffix: { type: 'string', default: '-unlocked' },
      force: { type: 'boolean', short: 'f', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
} catch (err) {
  fail(err.message);
}

const { values, positionals } = parsed;

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const entries = values.entry ?? [];
const usingEntries = entries.length > 0;
const usingShared = values.password !== undefined || positionals.length > 0;

if (usingEntries && usingShared) {
  fail('Use either --entry flags OR --password with files, not both.');
}
if (!usingEntries && !usingShared) {
  fail('No input. Provide files with --password, or use --entry flags.');
}

// Build the work list of { input, password }.
let jobs;
if (usingEntries) {
  jobs = entries.map((entry) => {
    const eq = entry.indexOf('=');
    if (eq <= 0) {
      fail(`Malformed --entry "${entry}". Expected format: path=password`);
    }
    return { input: entry.slice(0, eq), password: entry.slice(eq + 1) };
  });
} else {
  if (values.password === undefined) {
    fail('--password is required when passing files.');
  }
  if (positionals.length === 0) {
    fail('No PDF files given.');
  }
  jobs = positionals.map((input) => ({ input, password: values.password }));
}

const opts = { suffix: values.suffix, force: values.force };
const counts = { unlocked: 0, skipped: 0, failed: 0 };

for (const job of jobs) {
  const result = unlockPdf(job.input, job.password, opts);
  counts[result.status] += 1;

  if (result.status === 'unlocked') {
    console.log(`  unlocked  ${result.input} -> ${result.output}`);
  } else if (result.status === 'skipped') {
    console.warn(`  skipped   ${result.input} (${result.reason})`);
  } else {
    console.error(`  failed    ${result.input} (${result.reason})`);
  }
}

console.log(
  `\nDone: ${counts.unlocked} unlocked, ${counts.skipped} skipped, ${counts.failed} failed.`,
);

process.exit(counts.failed > 0 ? 1 : 0);
