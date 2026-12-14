import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PUSH_IGNORE, pushIgnored, tarExcludes, transportOf } from "../../node/remote/transport.js";

/**
 * A folder's `.mcts-push-ignore` keeps paths home on `--push` (Sami, 14/12/2026: GARC's 23 GB of replays,
 * docs/distant.md), through the folder transport and through the system's tar, the one the ssh transport uses.
 */
const run = promisify(execFile);
const TAR = process.platform === "win32" ? path.join(process.env.SystemRoot ?? "C:/Windows", "System32", "tar.exe") : "/usr/bin/tar";
const exists = (file) => stat(file).then(() => true, () => false);

/** A project with replays, browsers and a data folder to keep, its ignore file naming the first two. */
async function project(root) {
  const local = path.join(root, "kaggle-garc");
  for (const folder of ["replays/a", "data/kit/browsers", "data/kit/wheels", "garc"]) await mkdir(path.join(local, folder), { recursive: true });
  for (const file of ["replays/a/r.json", "data/kit/browsers/chrome", "data/kit/wheels/w.whl", "garc/bench.py", "replays-notes.md"]) await writeFile(path.join(local, file), "x");
  await writeFile(path.join(local, PUSH_IGNORE), "# gros, sur le PC seulement\nreplays/\n./data/kit/browsers   # Chromium natif là-bas\n\n../hors\n");
  return local;
}

describe("the paths a folder keeps home on --push (.mcts-push-ignore)", () => {
  it("reads plain paths, comments and slashes aside, and never a path out of the folder", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "push-ignore-"));
    try {
      assert.deepEqual(await pushIgnored(await project(root)), ["replays", "data/kit/browsers"]);
      assert.deepEqual(await pushIgnored(root), [], "no file, nothing kept home");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("leaves them out through a folder, and keeps their neighbours", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "push-ignore-"));
    try {
      const server = path.join(root, "serveur");
      await transportOf({ folder: server }, "essai").send(await project(root), "kaggle-garc");
      const there = path.join(server, "kaggle-garc");
      assert.equal(await exists(path.join(there, "replays")), false);
      assert.equal(await exists(path.join(there, "data", "kit", "browsers")), false);
      for (const kept of ["data/kit/wheels/w.whl", "garc/bench.py", "replays-notes.md", PUSH_IGNORE]) assert.ok(await exists(path.join(there, kept)), kept);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("leaves them out through the system's tar, as the ssh transport calls it", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "push-ignore-"));
    try {
      const local = await project(root);
      const archive = path.join(root, "envoi.tgz");
      await run(TAR, ["-czf", archive, ...tarExcludes(local, await pushIgnored(local)), "-C", root, "kaggle-garc"]);
      const out = path.join(root, "la-bas");
      await mkdir(out);
      await run(TAR, ["-xzf", archive, "-C", out]);
      const there = path.join(out, "kaggle-garc");
      assert.deepEqual((await readdir(there)).sort(), [PUSH_IGNORE, "data", "garc", "replays-notes.md"].sort());
      assert.deepEqual(await readdir(path.join(there, "data", "kit")), ["wheels"]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
