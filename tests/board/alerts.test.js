import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { backlogAlert, boardAlert, gitAlert, stayAlert } from "../../node/board/alerts.js";
import { BOARD } from "../fixtures/board-cli.js";

/**
 * The hook's alerts (node/board/alerts.js; mcts-codingame, 19/11/2026: a `git worktree remove` emptied mcts-commun):
 * the library without its `.git`, the queue's history smaller than its copy, and none when there is no copy folder.
 * Temporary folders only.
 */
async function scratch(work) {
  const root = await mkdtemp(path.join(os.tmpdir(), "alerts-"));
  try {
    await work(root);
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5 });
  }
}

const lineOf = (i) => JSON.stringify({ at: "2026-12-14T10:0" + i + ":00.000Z", kind: "end" });
const jsonl = (count) => Array.from({ length: count }, (_, i) => `${lineOf(i)}\n`).join("");

/** The hook as Claude Code runs it on a test board, the queue `queue` copied under `copies`. */
const hook = (board, queue, copies) =>
  new Promise((resolve, reject) => {
    const env = { ...process.env, MCTS_BACKLOG_HOME: queue, MCTS_BACKLOG_BACKUP: copies, MCTS_BOARD_BACKUP: path.join(copies, "..", "board-copies") };
    const child = execFile(process.execPath, [BOARD, "--board", board, "--hook"], { env }, (error, stdout) => (error ? reject(error) : resolve(stdout)));
    child.stdin.end(JSON.stringify({ cwd: path.join(os.tmpdir(), "mcts-cuisine"), session_id: "s1" }));
  });

describe("the hook's alerts (node/board/alerts.js)", () => {
  it("alerts when the library has no .git, and not when it has one", () =>
    scratch(async (lib) => {
      const git = path.join(lib, ".git");
      assert.match(await gitAlert(git), /Alerte : mcts-commun n'a plus de \.git .*recloner/);
      await mkdir(git);
      assert.equal(await gitAlert(git), null);
    }));

  it("alerts when the permanent runner died, not when it lives or was closed", () =>
    scratch(async (home) => {
      assert.equal(await stayAlert(home, "relancer", () => false), null, "pas de stay.json : fermé normalement");
      await writeFile(path.join(home, "stay.json"), JSON.stringify({ pid: 8912, since: "2026-12-02T08:00:00.000Z" }));
      assert.equal(await stayAlert(home, "relancer", () => true), null);
      assert.match(await stayAlert(home, "Start-Process node …", () => false), /Alerte : le lanceur permanent de la file \(pid 8912, .*\) est mort .*Start-Process node …/);
      await writeFile(path.join(home, "stay.json"), "{");
      assert.equal(await stayAlert(home, "relancer", () => false), null, "illisible : rien");
    }));

  it("says nothing without a copy folder, and nothing when a check fails", async () => {
    assert.equal(await boardAlert(os.tmpdir(), null, "mcts-board"), null);
    assert.equal(await backlogAlert(os.tmpdir(), null, "mcts-backlog"), null);
    assert.equal(await backlogAlert(path.join(os.tmpdir(), "alerts-absent"), "\0", "mcts-backlog"), null);
  });

  it("makes the hook copy the queue, then alert once its history shrank", () =>
    scratch(async (root) => {
      const [board, queue, copies] = ["board", "queue", "copies"].map((name) => path.join(root, name));
      await mkdir(path.join(queue, "journal"), { recursive: true });
      await writeFile(path.join(queue, "journal", "2026-12.jsonl"), jsonl(3));
      assert.doesNotMatch(await hook(board, queue, copies), /Alerte/);
      await writeFile(path.join(queue, "journal", "2026-12.jsonl"), jsonl(1));
      assert.match(await hook(board, queue, copies), /Alerte : l'historique de la file .* sa copie du \d{4}-\d{2}-\d{2} .*--restore/);
    }));
});
