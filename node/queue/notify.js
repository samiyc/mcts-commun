import os from "node:os";
import path from "node:path";
import { jobProjectOf } from "../board/board.js";
import { boardHome, createBoard } from "../board/store.js";

/**
 * What the runner tells a job's project on the sessions' board (codingame, 25/11/2026: the memory guard stopped jobs of
 * 0.5 to 1.5 GB, and their sessions learnt it only from `--status`). Only the machine's own queue tells the board, or a
 * test's queue when MCTS_BOARD_HOME names a test board: a `--home` of a temporary folder never writes to the real one.
 */
const tells = (home) => Boolean(process.env.MCTS_BOARD_HOME) || path.resolve(home) === path.resolve(os.homedir(), ".mcts-backlog");

/**
 * Posts, from commun to the project of `job` (its `cwd`, node/board/board.js `jobProjectOf`), that the memory guard
 * stopped it. Never throws: the message, or null (no project, not the machine's queue, a board that refused).
 */
export async function tellMemoryStop(home, job, { freeGb, floorGb }) {
  const project = jobProjectOf(job.cwd);
  if (!project || !tells(home)) return null;
  const body = [
    `commun : la garde mémoire de la file a arrêté \`${job.id}\` : ${freeGb} Go libres sur la machine, sous le plancher de ${floorGb} Go. Il finit en échec.`,
    "",
    "- La mémoire manquait sur toute la machine : ce job n'en est pas forcément la cause (navigateurs, WSL, sous-agents).",
    `- Pour le relancer : \`npx mcts-backlog --retry ${job.id}\`, une fois la mémoire revenue (la première ligne de \`--list\`).`,
  ].join("\n");
  const subject = `File : ${job.id} arrêté par la garde mémoire`;
  return createBoard(boardHome())
    .post({ from: "commun", to: [project], subject, body })
    .catch(() => null);
}
