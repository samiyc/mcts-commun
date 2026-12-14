import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { BACKUP_EVERY_MS, KEEP_DAYS, backupBacklog, restoreBacklog } from "../../node/queue/backup.js";
import { latestBackup } from "../../node/board/backup.js";
import { RUNNER, backlog, journalOf, quiet, run } from "../fixtures/backlog-cli.js";

/**
 * The queue's copy outside its home (node/queue/backup.js; Sami, 14/12/2026, after the board's of 20/11): what it copies,
 * when, what it refuses, and what `--restore` puts back. Temporary folders only, never `~/.mcts-backlog`.
 */
async function scratch(work) {
  const root = await mkdtemp(path.join(os.tmpdir(), "backlog-backup-"));
  try {
    await work(path.join(root, "home"), path.join(root, "copies"));
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5 });
  }
}

const HOUR = BACKUP_EVERY_MS;
const DAY_MS = 86_400_000;
const NOW = Date.UTC(2026, 11, 14, 12);
const jsonl = (entries) => entries.map((entry) => `${JSON.stringify(entry)}\n`).join("");
const jobOf = (i) => ({ id: `j${i}`, status: "done", doneAt: `2026-12-${String(i + 1).padStart(2, "0")}T10:00:00.000Z` });

/** A home with `jobs` finished jobs, as many job-log and journal lines, a job waiting, and the jobs' output beside. */
async function fill(home, jobs) {
  for (const folder of ["done", "job-log", "journal", "runs", "traces"]) await mkdir(path.join(home, folder), { recursive: true });
  const done = Array.from({ length: jobs }, (_, i) => jobOf(i));
  await writeFile(path.join(home, "done", "2026-12.json"), `${JSON.stringify(done, null, 2)}\n`);
  await writeFile(path.join(home, "done", "2026-12.json.99.1.tmp"), "[");
  await writeFile(path.join(home, "job-log", "2026-12.jsonl"), jsonl(done.map((job) => ({ at: job.doneAt, id: job.id }))));
  await writeFile(path.join(home, "journal", "2026-12.jsonl"), jsonl(done.map((job) => ({ at: job.doneAt, kind: "end", id: job.id }))));
  await writeFile(path.join(home, "queue.json"), JSON.stringify({ jobs: [{ id: "attend" }] }));
  await writeFile(path.join(home, "runs", "j0.txt"), "sortie");
  await writeFile(path.join(home, "traces", "j0.jsonl"), "{}\n");
}

describe("the queue's copy (node/queue/backup.js, docs/backlog.md)", () => {
  it("copies the queue and its history once an hour, not the jobs' output, and never a history that shrank", () =>
    scratch(async (home, copies) => {
      assert.equal((await backupBacklog(home, copies, NOW)).status, "empty");
      await fill(home, 2);
      const first = await backupBacklog(home, copies, NOW);
      assert.equal(first.status, "copied");
      const folder = path.join(copies, first.copy.day);
      assert.deepEqual((await readdir(folder)).sort(), ["backup.json", "done", "job-log", "journal", "queue.json"]);
      assert.deepEqual(await readdir(path.join(folder, "done")), ["2026-12.json"], "un fichier en cours d'écriture n'est pas copié");
      await fill(home, 3);
      assert.equal((await backupBacklog(home, copies, NOW + HOUR / 2)).status, "fresh");
      assert.equal((await backupBacklog(home, copies, NOW + HOUR)).status, "copied");
      await writeFile(path.join(home, "journal", "2026-12.jsonl"), "");
      const shrunk = await backupBacklog(home, copies, NOW + 3 * HOUR);
      assert.equal(shrunk.status, "shrunk");
      assert.ok(shrunk.last.journal > 0 && shrunk.size.journal === 0);
      assert.equal((await latestBackup(copies)).journal, shrunk.last.journal, "la bonne copie reste");
    }));

  it("keeps the last 7 days", () =>
    scratch(async (home, copies) => {
      await fill(home, 1);
      for (let day = 0; day < KEEP_DAYS + 2; day += 1) await backupBacklog(home, copies, NOW + day * DAY_MS);
      const days = (await readdir(copies)).sort();
      assert.equal(days.length, KEEP_DAYS);
      assert.equal(days.at(-1), "2026-12-22");
    }));

  it("restores a wiped home, merges the months it has again, overwrites nothing, adds nothing the second time", () =>
    scratch(async (home, copies) => {
      await fill(home, 3);
      await backupBacklog(home, copies, NOW);
      await rm(home, { recursive: true });
      await mkdir(path.join(home, "done"), { recursive: true });
      await writeFile(path.join(home, "done", "2026-12.json"), JSON.stringify([jobOf(5)]));
      const done = await restoreBacklog(home, copies);
      assert.deepEqual([done.files, done.jobs, done.lines], [3, 3, 0], "queue.json, job-log, journal ; trois jobs finis");
      const archive = JSON.parse(await readFile(path.join(home, "done", "2026-12.json"), "utf8"));
      assert.deepEqual(archive.map((job) => job.id), ["j0", "j1", "j2", "j5"]);
      assert.deepEqual(JSON.parse(await readFile(path.join(home, "queue.json"), "utf8")).jobs, [{ id: "attend" }]);
      await writeFile(path.join(home, "journal", "2026-12.jsonl"), jsonl([{ at: "2026-12-02T10:00:00.000Z", kind: "end", id: "j1" }]));
      assert.deepEqual(Object.values(await restoreBacklog(home, copies)).slice(1), [0, 0, 2]);
      assert.deepEqual(Object.values(await restoreBacklog(home, copies)).slice(1), [0, 0, 0]);
      await assert.rejects(restoreBacklog(home, copies, "2026-01-01"), /pas de copie/);
    }));

  it("restores from the command, says it in the journal, and refuses a home without a copy folder", () =>
    scratch(async (home, copies) => {
      await fill(home, 2);
      await backupBacklog(home, copies, NOW);
      await rm(path.join(home, "queue.json"));
      const env = { ...quiet, MCTS_BACKLOG_BACKUP: copies };
      const { stdout } = await run(process.execPath, [RUNNER, "--home", home, "--restore"], { env });
      assert.match(stdout, /Remis depuis la copie du 2026-12-14 : 1 fichier\(s\), 0 job\(s\) finis, 0 ligne\(s\)/);
      assert.ok((await journalOf(home)).some((entry) => entry.kind === "restored"));
      await assert.rejects(backlog(home, "--restore"), (error) => error.code === 1 && /pas de dossier de copie/.test(error.stderr));
    }));
});

