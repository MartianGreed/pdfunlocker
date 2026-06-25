import path from 'node:path';
import fs from 'node:fs';
import muhammara from 'muhammara';

/**
 * Compute the output path for an unlocked PDF: `report.pdf` -> `report-unlocked.pdf`,
 * written next to the original.
 */
export function outputPathFor(input, suffix = '-unlocked') {
  const { dir, name, ext } = path.parse(input);
  return path.join(dir, `${name}${suffix}${ext}`);
}

/**
 * Remove the password from a single PDF.
 *
 * Decryption is a `recrypt` with the source password and no target encryption
 * options, which yields an unencrypted copy.
 *
 * @returns {{ input: string, output: string|null, status: 'unlocked'|'skipped'|'failed', reason?: string }}
 */
export function unlockPdf(input, password, { suffix = '-unlocked', force = false } = {}) {
  if (!fs.existsSync(input)) {
    return { input, output: null, status: 'failed', reason: 'file not found' };
  }

  const output = outputPathFor(input, suffix);

  if (path.resolve(output) === path.resolve(input)) {
    return { input, output, status: 'failed', reason: 'output path equals input path' };
  }

  if (fs.existsSync(output) && !force) {
    return { input, output, status: 'skipped', reason: 'output already exists (use --force to overwrite)' };
  }

  try {
    muhammara.recrypt(input, output, { password });
    return { input, output, status: 'unlocked' };
  } catch (err) {
    // Clean up a partial/garbage output file if recrypt failed midway.
    if (fs.existsSync(output)) {
      try { fs.unlinkSync(output); } catch { /* ignore */ }
    }
    return { input, output: null, status: 'failed', reason: messageFor(err) };
  }
}

function messageFor(err) {
  const msg = (err && err.message) ? err.message : String(err);
  // muhammara surfaces a generic parse failure for a wrong password.
  if (/password|decrypt|encrypt/i.test(msg)) return `${msg} (wrong password?)`;
  return msg;
}
