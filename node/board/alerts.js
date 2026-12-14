import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { alive } from "../machine.js";
import { backupBacklog } from "../queue/backup.js";
import { backupBoard } from "./backup.js";

/**
 * What the board's hook checks before the unread (bin/board.js `--hook`; mcts-codingame, 19/11/2026: a `git worktree
 * remove` emptied mcts-commun, and the hook recreated `sessions.json` in silence). Each check copies what it guards when
 * its last copy is an hour old, and says an alert, one line, or null. None ever throws: a check that fails says nothing.
 */
const exists = (file) => access(file).then(() => true, () => false);
const quiet = (check) => check.catch(() => null);

/** The alert when the library's `.git` (`libGit`) is gone: the repository was emptied. */
export const gitAlert = (libGit) =>
  quiet(exists(libGit).then((there) => (there ? null : `── Alerte : mcts-commun n'a plus de .git (${path.dirname(libGit)}) : le dépôt a été vidé ? Le recloner depuis GitHub avant d'y écrire. ──`)));

/** The board in `home` copied under `root` (node/board/backup.js); the alert when it is smaller than its copy. */
export const boardAlert = (home, root, command, now = Date.now()) =>
  quiet(
    (root ? backupBoard(home, root, now) : Promise.resolve(null)).then((copy) => {
      if (copy?.status !== "shrunk") return null;
      const { size, last } = copy;
      return `── Alerte : le tableau a ${size.messages} messages et ${size.journal} lignes de journal, sa copie du ${last.day} en a ${last.messages} et ${last.journal} : il a été vidé ? ${command} --restore remet ce qui manque, sans rien écraser. ──`;
    }),
  );

/**
 * The alert when the permanent runner of `home` died (recrutement, 2/12/2026: it died stopping a job, and no job left for
 * half an hour while nothing said so): its `stay.json` is there, its pid no longer a node at work. A runner closed or
 * stopped gives `stay.json` back (node/queue/stay.js), so only a death leaves it. `restart` says how to start one.
 */
export const stayAlert = (home, restart, isAlive = alive) =>
  quiet(
    readFile(path.join(home, "stay.json"), "utf8").then(
      (text) => {
        const stay = JSON.parse(text);
        return isAlive(stay.pid) ? null : `── Alerte : le lanceur permanent de la file (pid ${stay.pid}, démarré le ${stay.since}) est mort : plus aucun job ne part. Le relancer : ${restart} ──`;
      },
      () => null,
    ),
  );

const megabytes = (size) => `${((size.done + size["job-log"] + size.journal) / 1e6).toFixed(1)} Mo`;

/** The queue in `home` copied under `root` (node/queue/backup.js); the alert when its history is smaller than its copy. */
export const backlogAlert = (home, root, command, now = Date.now()) =>
  quiet(
    (root ? backupBacklog(home, root, now) : Promise.resolve(null)).then((copy) => {
      if (copy?.status !== "shrunk") return null;
      return `── Alerte : l'historique de la file (${home}) fait ${megabytes(copy.size)}, sa copie du ${copy.last.day} ${megabytes(copy.last)} : elle a été vidée ? ${command} --restore remet ce qui manque, sans rien écraser. ──`;
    }),
  );
