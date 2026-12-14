import { constants } from "node:fs";
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { latestBackup, linesOf, localDay, mergedJournal } from "../board/backup.js";
import { withLock } from "../machine.js";

/**
 * A copy of the queue's state outside its home (Sami, 14/12/2026, after the board's of 20/11/2026: a `git worktree
 * remove` had emptied mcts-commun on 19/11). `<root>/<YYYY-MM-DD>/` holds `queue.json`, `ranking.json`, `wanted.json`,
 * the months of `done/`, `job-log/` and `journal/`, and `backup.json` (when, and the bytes of those three folders); not
 * `runs/` nor `traces/`, the jobs' own output (850 MB on 14/12). The board's hook refreshes the day's copy when the last
 * is an hour old and keeps 7 days. Those three folders only grow: a home where one is smaller than in its last copy was
 * emptied, and is never copied over it (docs/backlog.md, « La copie de la file »).
 */
export const BACKUP_EVERY_MS = 3_600_000;
export const KEEP_DAYS = 7;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const FILES = ["queue.json", "ranking.json", "wanted.json"];
const FOLDERS = { done: ".json", "job-log": ".jsonl", journal: ".jsonl" };
const NAMES = Object.keys(FOLDERS);

/** Where the queue in `home` is copied: MCTS_BACKLOG_BACKUP, else `~/.mcts-backlog-backup` for `~/.mcts-backlog`, else nowhere. */
export function backupRoot(home) {
  if (process.env.MCTS_BACKLOG_BACKUP) return path.resolve(process.env.MCTS_BACKLOG_BACKUP);
  return path.resolve(home) === path.resolve(os.homedir(), ".mcts-backlog") ? path.join(os.homedir(), ".mcts-backlog-backup") : null;
}

/** The months of `folder` in `home` (a file being written, `*.tmp`, is not one). */
const monthsOf = async (home, folder) => (await readdir(path.join(home, folder)).catch(() => [])).filter((name) => name.endsWith(FOLDERS[folder])).sort();

const bytesOf = async (home, folder) => {
  const sizes = await Promise.all((await monthsOf(home, folder)).map((name) => stat(path.join(home, folder, name)).then((file) => file.size, () => 0)));
  return sizes.reduce((sum, size) => sum + size, 0);
};

/** How big the queue's history in `home` is: the bytes of `done/`, `job-log/` and `journal/`. */
export async function sizeOf(home) {
  const bytes = await Promise.all(NAMES.map((folder) => bytesOf(home, folder)));
  return Object.fromEntries(NAMES.map((folder, i) => [folder, bytes[i]]));
}

/** True when a folder of the history is smaller than in the last copy: emptied, never to be copied over it. */
export const shrunk = (size, last) => Boolean(last) && NAMES.some((folder) => size[folder] < (last[folder] ?? 0));

const isEmpty = (size) => NAMES.every((folder) => size[folder] === 0);

/** Writes the day's copy of `home` under `root` through `<day>.tmp`, then keeps the last KEEP_DAYS days. */
async function copyHome(home, root, now) {
  const day = localDay(now);
  const tmp = path.join(root, `${day}.tmp`);
  await rm(tmp, { recursive: true, force: true });
  for (const folder of NAMES) {
    await mkdir(path.join(tmp, folder), { recursive: true });
    for (const name of await monthsOf(home, folder)) await copyFile(path.join(home, folder, name), path.join(tmp, folder, name));
  }
  for (const file of FILES) await copyFile(path.join(home, file), path.join(tmp, file)).catch(() => {});
  const size = await sizeOf(tmp);
  await writeFile(path.join(tmp, "backup.json"), JSON.stringify({ at: now, ...size }));
  await rm(path.join(root, day), { recursive: true, force: true });
  await rename(tmp, path.join(root, day));
  const days = (await readdir(root)).filter((name) => DAY.test(name)).sort();
  await Promise.all(days.slice(0, -KEEP_DAYS).map((old) => rm(path.join(root, old), { recursive: true, force: true })));
  return { day, ...size };
}

/**
 * Copies the queue in `home` under `root` when its last copy is BACKUP_EVERY_MS old, holding the queue's lock: `{ status }`,
 * "copied" (with the copy), "fresh", "empty" (no history yet) or "shrunk" (left alone, `size` and `last` given).
 */
export async function backupBacklog(home, root, now = Date.now()) {
  const decide = async () => {
    const last = await latestBackup(root);
    const size = await sizeOf(home);
    if (shrunk(size, last)) return { status: "shrunk", size, last };
    if (last && now - last.at < BACKUP_EVERY_MS) return { status: "fresh", size, last };
    return isEmpty(size) ? { status: "empty", size, last } : null;
  };
  const first = await decide();
  if (first) return first;
  return withLock(home, async () => (await decide()) ?? { status: "copied", copy: await copyHome(home, root, now) }, "queue");
}

const copied = (from, to) => copyFile(from, to, constants.COPYFILE_EXCL).then(() => true, () => false);
const readText = (file) => readFile(file, "utf8").catch(() => "");
const keyOf = (job) => `${job.id}|${job.doneAt}`;

/** The jobs of the copy's month `theirs` missing from ours put back, in the order they ended. */
async function mergeArchive(ours, theirs, count) {
  const have = JSON.parse((await readText(ours)) || "[]");
  const keys = new Set(have.map(keyOf));
  const missing = JSON.parse((await readText(theirs)) || "[]").filter((job) => !keys.has(keyOf(job)));
  if (missing.length === 0) return;
  const jobs = [...have, ...missing].sort((a, b) => String(a.doneAt).localeCompare(String(b.doneAt)));
  await writeFile(ours, `${JSON.stringify(jobs, null, 2)}\n`);
  count.jobs += missing.length;
}

/** The lines of the copy's month `theirs` missing from ours put back, in the order of their `at`. */
async function mergeLines(ours, theirs, count) {
  const have = await readText(ours);
  const lines = mergedJournal(have, await readText(theirs));
  const added = lines.length - linesOf(have).length;
  if (added === 0) return;
  await writeFile(ours, lines.map((line) => `${line}\n`).join(""));
  count.lines += added;
}

async function restoreFolder(home, backup, folder, count) {
  await mkdir(path.join(home, folder), { recursive: true });
  for (const name of await monthsOf(backup, folder)) {
    const [ours, theirs] = [path.join(home, folder, name), path.join(backup, folder, name)];
    if (await copied(theirs, ours)) count.files += 1;
    else await (folder === "done" ? mergeArchive : mergeLines)(ours, theirs, count);
  }
}

/**
 * Puts back into `home` what its copy `day` (the latest by default) has and it lacks, holding the queue's lock: the
 * missing files (`queue.json` only when there is none: one that exists is newer), the archive's missing jobs, the
 * missing lines of the job log and the journal. Overwrites nothing; run twice, it adds nothing more.
 */
export async function restoreBacklog(home, root, day = null) {
  const backup = day ? path.join(root, day) : (await latestBackup(root))?.folder;
  const meta = backup ? await readText(path.join(backup, "backup.json")) : "";
  if (!meta) throw new Error(`pas de copie ${day ?? ""} sous ${root}`);
  return withLock(home, async () => {
    const count = { files: 0, jobs: 0, lines: 0 };
    for (const file of FILES) if (await copied(path.join(backup, file), path.join(home, file))) count.files += 1;
    for (const folder of NAMES) await restoreFolder(home, backup, folder, count);
    return { from: path.basename(backup), ...count };
  }, "queue");
}
