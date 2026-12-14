import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createBoard } from "../../node/board/store.js";
import { tellMemoryStop } from "../../node/queue/notify.js";
import { kill } from "../../node/queue/run-job.js";

/**
 * Stopping a job never kills the runner (recrutement, 2/12/2026: short of memory, `spawn` of taskkill threw UNKNOWN in the
 * abort listener and the permanent runner died), and the memory guard's stop is told to the job's project.
 */
const childOf = () => {
  const child = { pid: 4242, killed: 0, kill: () => (child.killed += 1) };
  return child;
};

describe("kill (node/queue/run-job.js)", () => {
  it("falls back to the child alone when taskkill cannot start, and never throws", () => {
    const child = childOf();
    const start = () => {
      throw Object.assign(new Error("spawn UNKNOWN"), { code: "UNKNOWN" });
    };
    assert.doesNotThrow(() => kill(child, { platform: "win32", start }));
    assert.equal(child.killed, 1);
  });

  it("falls back to the child alone when taskkill fails once started", () => {
    const child = childOf();
    const taskkill = new EventEmitter();
    kill(child, { platform: "win32", start: () => taskkill });
    assert.equal(child.killed, 0, "taskkill a la main");
    taskkill.emit("error", new Error("spawn ENOMEM"));
    assert.equal(child.killed, 1);
  });

  it("stops the child alone off Windows, and a child already gone throws nothing", () => {
    const child = childOf();
    kill(child, { platform: "linux" });
    assert.equal(child.killed, 1);
    const gone = { pid: 1, kill: () => { throw new Error("ESRCH"); } };
    assert.doesNotThrow(() => kill(gone, { platform: "linux" }));
  });
});

describe("tellMemoryStop (node/queue/notify.js)", () => {
  it("tells the job's project on a test board, and nothing for a job of no project or a test queue without test board", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "notify-"));
    const saved = process.env.MCTS_BOARD_HOME;
    try {
      const job = { id: "raq-sp-1", cwd: path.join(root, "raquette", "scripts") };
      const fields = { freeGb: 4.4, floorGb: 5 };
      delete process.env.MCTS_BOARD_HOME;
      assert.equal(await tellMemoryStop(path.join(root, "home"), job, fields), null, "une file d'essai n'écrit pas au vrai tableau");
      process.env.MCTS_BOARD_HOME = path.join(root, "board");
      assert.equal(await tellMemoryStop(path.join(root, "home"), { ...job, cwd: root }, fields), null, "pas de projet");
      const message = await tellMemoryStop(path.join(root, "home"), job, fields);
      assert.deepEqual([message.from, message.to], ["commun", ["raquette"]]);
      assert.match(message.body, /raq-sp-1.*4\.4 Go libres.*5 Go[\s\S]*--retry raq-sp-1/);
      const state = await createBoard(path.join(root, "board")).read();
      assert.equal(state.byId.size, 1);
    } finally {
      if (saved === undefined) delete process.env.MCTS_BOARD_HOME;
      else process.env.MCTS_BOARD_HOME = saved;
      await rm(root, { recursive: true, force: true, maxRetries: 5 });
    }
  });
});
