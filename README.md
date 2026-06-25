# pdfunlock

A small command-line tool that removes passwords from PDF files. Give it a list
of locked PDFs and a password, and it writes decrypted copies you can open
without entering a password.

- When all the files share **one** password, use `--password`.
- When they have **different** passwords, pair each file with its own using
  repeatable `--entry` flags.

Built on [muhammara](https://www.npmjs.com/package/muhammara) (a maintained
HummusJS fork). No external binary like `qpdf` is required — it installs a
prebuilt native module.

> **Tooling: Bun · Runtime: Node.** Dependencies are managed with
> [Bun](https://bun.sh) (`bun install`, `bun run`), but the program itself runs
> under Node. muhammara's native module currently segfaults when loaded by Bun
> (a Bun N-API bug), so `cli.js` keeps a `#!/usr/bin/env node` shebang and the
> npm `start` script invokes `node`.

## Features

- Unlock many PDFs in a single command.
- Shared-password mode for the common case, per-file mode when they differ.
- **Non-destructive**: originals are never modified; decrypted copies are
  written alongside them.
- Each file is processed independently — one wrong password doesn't stop the
  rest — with a final summary and a meaningful exit code.

## Requirements

- [Bun](https://bun.sh) — used to install dependencies and run scripts.
- Node.js 18 or newer — the actual runtime (uses the built-in
  `util.parseArgs`). Tested on Node 23.

The native module is built for Node's ABI during `bun install`, so the Node you
run with should be the one present at install time.

## Install

```sh
bun install
```

`bun install` fetches the prebuilt muhammara binary for your Node ABI (the
bundled `@mapbox/node-pre-gyp` is hoisted so this happens automatically).

Run the CLI with Bun's script runner, or directly with Node, or link it onto
your PATH:

```sh
bun run start -- --password SECRET file.pdf   # bun runs the script, node runs the code
node cli.js --password SECRET file.pdf        # equivalent, straight Node
bun link                                       # then: pdfunlock --password SECRET file.pdf
```

> When passing flags through `bun run start`, put them after `--` so Bun
> forwards them to the program instead of interpreting them itself.

## Usage

### Shared password (common case)

All listed files use the same password:

```sh
pdfunlock --password SECRET report.pdf invoice.pdf statement.pdf
# or, without `bun link`:
node cli.js --password SECRET report.pdf invoice.pdf statement.pdf
```

### Different password per file

Pair each file with its own password using one `--entry` per file:

```sh
pdfunlock --entry "report.pdf=alpha" --entry "invoice.pdf=bravo"
```

Each `--entry` value is split on the **first** `=`, so passwords may themselves
contain `=`. Quote the argument so the shell doesn't split it.

### Options

| Flag | Description |
| --- | --- |
| `-p, --password <pw>` | Shared password applied to all the listed files. |
| `-e, --entry <path=pw>` | Repeatable `path=password` pair. Mutually exclusive with `--password` / positional files. |
| `--suffix <s>` | Output filename suffix (default `-unlocked`). |
| `-f, --force` | Overwrite the output file if it already exists. |
| `-h, --help` | Show help. |

`--password` (with files) and `--entry` are mutually exclusive — use one mode or
the other.

## Output

Output is **non-destructive**: each unlocked PDF is written next to its original
as `<name><suffix>.pdf`, e.g. `report.pdf` → `report-unlocked.pdf`. The original
is never touched.

If an output file already exists it is **skipped** with a warning, unless you
pass `--force` to overwrite it.

Example run:

```
$ pdfunlock --password SECRET report.pdf invoice.pdf
  unlocked  report.pdf -> report-unlocked.pdf
  unlocked  invoice.pdf -> invoice-unlocked.pdf

Done: 2 unlocked, 0 skipped, 0 failed.
```

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | All files unlocked (or skipped because output already existed). |
| `1` | At least one file failed (e.g. wrong password or unreadable file). |
| `2` | Usage error (bad arguments, both modes mixed, malformed `--entry`). |

## How it works

Decryption is a `muhammara.recrypt(input, output, { password })` call with the
source password and **no** target-encryption options, which produces an
unencrypted copy. A failed unlock cleans up any partial output file it created.

## Limitations

- Handles the standard PDF user-password encryption schemes (RC4 / AES). An
  unusual or newer scheme that muhammara can't open will be reported as a
  failure for that file.
- You must already know the password — this tool removes a password you can
  supply, it does not crack or recover unknown passwords.

## License

MIT
