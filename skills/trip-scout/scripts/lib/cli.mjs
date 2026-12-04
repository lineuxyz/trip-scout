// Small shared helpers for the three command-line scripts.

import { lstatSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXIT = Object.freeze({ ok: 0, invalidInput: 1, usage: 2, noBrowser: 3, renderFailed: 4 });
const MAX_INPUT_BYTES = 2_000_000;
const MAX_OUTPUT_CHECK_BYTES = 50_000_000;

export class UsageError extends Error {}

/**
 * Parse argv into { flags, positionals }.
 * @param {string[]} argv arguments after the script name
 * @param {{booleans?: string[], values?: string[]}} spec flag names without the leading dashes
 */
export function parseArgs(argv, { booleans = [], values = [] } = {}) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { positionals.push(arg); continue; }
    const name = arg.slice(2);
    if (booleans.includes(name)) { flags[name] = true; continue; }
    if (!values.includes(name)) throw new UsageError(`unknown option ${arg}`);
    const value = argv[++i];
    if (value === undefined) throw new UsageError(`${arg} needs a value`);
    flags[name] = value;
  }
  return { flags, positionals };
}

/**
 * True when the module at `metaUrl` is the script Node was started with. Both sides are resolved
 * to real paths, so a script reached through a symlinked folder (install.sh --link) or through
 * macOS's /var -> /private/var still runs.
 */
export function isMainModule(metaUrl, entry = process.argv[1]) {
  if (!entry) return false;
  try { return realpathSync(entry) === realpathSync(fileURLToPath(metaUrl)); } catch { return false; }
}

/** Decode file bytes as UTF-8, dropping a byte order mark and refusing bytes that are not UTF-8. */
function decodeUtf8(bytes, path) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch {
    throw new UsageError(`${path} is not valid UTF-8: save the file as UTF-8 and try again`);
  }
}

/** Read and parse a JSON file, with a size cap and errors a person can act on. */
export function readJsonFile(path) {
  let bytes;
  try { bytes = readFileSync(path); } catch (error) { throw new UsageError(`cannot read ${path}: ${error.code ?? error.message}`); }
  if (bytes.length > MAX_INPUT_BYTES) throw new UsageError(`${path} is larger than ${MAX_INPUT_BYTES} bytes`);
  const text = decodeUtf8(bytes, path);
  try { return JSON.parse(text); } catch (error) { throw new UsageError(`${path} is not valid JSON: ${error.message}`); }
}

/** What sits at `path` right now, without following a symbolic link; null when nothing is there. */
function entryAt(path) {
  try { return lstatSync(path); } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new UsageError(`cannot inspect ${path}: ${error.code ?? error.message}`);
  }
}

/**
 * Guard for every file a script writes. The name must carry one of `extensions`. A symbolic link
 * at that path is refused, dangling or not. A file already there is replaced only when
 * `isOwnOutput(bytes)` recognises it as an earlier output of the same kind. Anything else is a
 * usage error and nothing is written.
 * @param {string} path
 * @param {{extensions: string[], isOwnOutput: (bytes: Buffer) => boolean, kind: string}} rule
 */
export function assertWritable(path, { extensions, isOwnOutput, kind }) {
  if (!extensions.includes(extname(path).toLowerCase())) throw new UsageError(`the output file must end in ${extensions.join(' or ')}: ${path}`);
  const entry = entryAt(path);
  if (!entry) return path;
  if (entry.isSymbolicLink()) throw new UsageError(`${path} is a symbolic link and this script does not write through links: choose another name`);
  const replaceable = entry.isFile() && entry.size <= MAX_OUTPUT_CHECK_BYTES && isOwnOutput(readFileSync(path));
  if (!replaceable) throw new UsageError(`${path} already exists and is not ${kind}: choose another name or remove the file yourself`);
  return path;
}

/** Create a file that must not exist yet. The exclusive flag fails on any entry, a link included. */
function writeNew(path, data) {
  try { writeFileSync(path, data, { flag: 'wx' }); } catch (error) {
    const reason = error.code === 'EEXIST' ? 'something appeared at that path while the script ran' : (error.code ?? error.message);
    throw new UsageError(`cannot write ${path}: ${reason}`);
  }
  return path;
}

/**
 * Write one output file under its rule (see assertWritable). A new file is created exclusively.
 * An earlier output is replaced by renaming a temporary file over it: the rename swaps the
 * directory entry, so it never writes through a link put there after the check.
 */
export function writeOutput(path, data, rule) {
  assertWritable(path, rule);
  if (!entryAt(path)) return writeNew(path, data);
  const temp = `${path}.tmp-${process.pid}`;
  writeNew(temp, data);
  try { renameSync(temp, path); } catch (error) {
    rmSync(temp, { force: true });
    throw new UsageError(`cannot replace ${path}: ${error.code ?? error.message}`);
  }
  return path;
}

/** Run a CLI main function and turn thrown errors into a one-line message and an exit code. */
export function runCli(main, name) {
  try {
    const code = main(process.argv.slice(2));
    if (typeof code === 'number') process.exitCode = code;
  } catch (error) {
    const usage = error instanceof UsageError;
    console.error(`${name}: ${error.message}${usage ? ' (see --help)' : ''}`);
    process.exitCode = usage ? EXIT.usage : (error.exitCode ?? EXIT.invalidInput);
  }
}
