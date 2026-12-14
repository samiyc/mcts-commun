# mcts-commun

La bibliothèque commune des projets `mcts-*` : la recherche (MCTS, ISMCTS), la simulation à événements
discrets, l'ordonnancement, la grille et la mesure. Elle ne connaît aucun des thèmes ; chaque projet lui
décrit son problème.

Statut (22/10/2026) : le tirage reproductible (`src/random.js`) et un premier jet de la recherche
(`src/mcts.js`, testé sur Nim et sur deux portes) sont là. Le module `schedule` arrive de Lopin
(`src/schedule/`, l'ordonnanceur de sa file de nuit) au début des urgences ; `mcts` servira d'abord au
planificateur de cette même file, puis aux urgences.

## Les projets

| Dépôt | Ce qu'il fait | Les modules qu'il prend |
|---|---|---|
| [`lopin`](https://github.com/samiyc/lopin) | le jeu de cartes où l'ISMCTS a été construit, et l'ordonnanceur de ses calculs de nuit | `schedule`, peut-être `mcts` un jour |
| `mcts-urgences` | l'organisation des urgences d'un hôpital en crise | `random`, `events`, `schedule`, `mcts`, `measure`, puis `grid` |
| `mcts-entrepot` | des robots d'entrepôt et un cariste | `random`, `events`, `mcts`, `grid`, `measure` |
| `mcts-cuisine` | une cuisine à la *Overcooked*, un cuisinier et des robots | les mêmes que l'entrepôt |
| `mcts-codingame` (venu de `E:\Dev\Algo code in game` le 27/10/2026) | les bots CodinGame de Sami, un dossier par jeu, leur build en un seul fichier et une arène locale | `mcts`, `grid`, `random`, `beam`, `climb`, `pool` |

Les essais demandés à chacun le 27/10 au soir, après les réglages pour un temps court : [`docs/essais-projets.md`](docs/essais-projets.md).

La feuille de route : [`docs/ismcts-ailleurs/feuille-de-route.md`](https://github.com/samiyc/lopin/blob/main/docs/ismcts-ailleurs/feuille-de-route.md)
dans Lopin ; le bilan de la semaine du 26/10 et la semaine du 2/11 (la revue qualité, les pratiques communes, quatre
nouveaux projets) : [`docs/feuille-de-route.md`](docs/feuille-de-route.md).

## Les modules

| Module | Ce qu'il contient | État |
|---|---|---|
| `random` | le tirage reproductible, à partir d'une graine (mulberry32, celui de Lopin) | fait |
| `events` | la simulation à événements discrets : une file d'événements datés | fait |
| `schedule` | l'ordre d'une file de jobs : les prérequis, les échéances, les priorités, la règle de Smith (celui de Lopin, validé le 23/10) | fait |
| `machine` (`node/`, Node seulement) | les fils que la machine prête, la garde thermique, la garde mémoire, les créneaux partagés entre lanceurs | fait |
| `mcts` | la recherche : le tirage d'un scénario, la liste courte, la descente, la simulation, le coup le plus visité | premier jet |
| `grid` | les plans en texte, A* dans l'espace et le temps (qui renonce tôt à une cible hors d'atteinte), la table de réservations (`src/grid/reservations.js`, réexportée) | fait |
| `measure` | les intervalles de Wilson, la comparaison par paires sur les mêmes scénarios, le SPRT, le test du signe (`signTest`, 14/12/2026) | fait |
| `race` | la course aux configurations : N variantes sur les mêmes graines, la battue écartée dès qu'elle l'est (13/11) ; son pilote `mcts-race` envoie les lots à la file ([`docs/course.md`](docs/course.md)) | fait |
| `beam` | le faisceau des tours courts, sans allocation (celui d'Hypersonic, 29/10) | fait |
| `climb` | l'escalade d'un plan de nombres, sans allocation (celle de Mad Pod Racing, 29/10) | fait |
| `cmaes` | CMA-ES, l'escalade qui apprend quels gènes bouger ensemble ; `run` ou `ask`/`tell`, et un état en JSON pour régler par la file (13/11) | fait |
| `descent` | la descente sur une grille de réglages, avec des cartes de jugement gardées à part, jamais vues au réglage ; un budget en nombre de mesures (14/12) | fait |
| `qp` | un programme quadratique convexe (et les LP) : égalités, inégalités, bornes ; la méthode duale de Goldfarb et Idnani, les multiplicateurs, le départ à chaud (14/11) | fait |
| `pool` | des états réservés une fois, vues d'un seul tampon typé | fait |
| `replay-keys` | les touches d'un lecteur de replay dans une page, comme sur une vidéo, dans l'unité du projet (29/10) | fait |
| `trace` | ce qui passe par la bibliothèque : compteurs, erreurs, appels lents (voir « Les traces ») | fait |

Chaque module est un fichier de `src/` (`src/grid.js`), que les projets importent par `mcts-commun/grid.js` ; ses
morceaux sont dans le dossier du même nom (`src/grid/`), qu'aucun projet n'importe. Ce qu'il y a dans chaque dossier :
[`docs/outillage.md`](docs/outillage.md), « L'arborescence ». Quel algorithme pour quel problème, ceux de la lib et
les autres (DFS, BFS, A*, minimax, MCTS, ISMCTS, faisceau, escalade…) : [`docs/algorithmes.md`](docs/algorithmes.md).

## Les signatures de `mcts`

Un problème décrit ce que la recherche doit savoir faire ; la recherche ne connaît rien d'autre.

```js
/**
 * What a problem gives the search.
 * @typedef {object} Problem
 * @property {(state, rng) => World} sample        a scenario consistent with what is known
 * @property {(world) => string} actor             who decides now: a robot, the human, an opponent
 * @property {(world) => Move[]} moves             the legal decisions at this event
 * @property {(world, moves, where) => Move[]} [shortlist] the fast rule's best few (all by default); where.root at the root
 * @property {(move) => string} key                a move's name, shared by every scenario
 * @property {(world, move) => World} play         applies the move, runs to the next decision
 * @property {(world) => boolean} over
 * @property {(world, rng) => World} rollout       the fast rule to the end
 * @property {(world, actor) => number} score      the reward of a finished world, 0 to 1
 * @property {(world) => World} [copy]           a faithful copy: on common worlds, each is drawn once, then copied
 */

/** @returns {{ move: Move | null, value: number, visits: Map<string, number>, stats: object[], size: number, iterations: number, depth: number, levels: number[], ms: number, stopped: string, margin: object | null, rank: { played, of } | null }} */
export function search(state, problem, { budget, deadline, now, rng, depth = 5, explore = 0.7, common = false, widening = 0, earlyStop = false }) {}

/** What a result says of the problem searched: [{ code, message }], codes fewIterations, flatScore, closeCall (+ settled), shallow. */
export function diagnose(result, { depth = 5 }) {}
```

**Plus de coups à la racine qu'en dessous** (Sami, 28/10/2026, pour essayer de chercher plus large, comme lopin : 8 à
la racine, 7 plus bas) : `shortlist(world, moves, { root })` reçoit `root: true` à la racine. Un `shortlist` qui
l'ignore fait comme avant. Le résultat dit le **rang** du coup joué dans le `shortlist` de la racine (`rank: { played,
of }`, 1 pour le premier) : si les derniers rangs ne sont presque jamais joués, plus de coups à la racine n'y gagnera
rien.

**`closeCall` après `earlyStop`** (28/10/2026, la question de cuisine) : quand la recherche s'est arrêtée parce que le
coup en tête ne pouvait plus être rattrapé (`stopped: "settled"`), deux coups qui se valent sont presque
équivalents : le message le dit, au lieu de conseiller plus d'itérations, et `settled: true` permet de les compter à
part.

**Le temps plutôt que les itérations** (Sami, 27/10/2026, pour les bots CodinGame : 50 ms par tour) : avec
`deadline` (un instant de `now()`, `performance.now` par défaut), la recherche itère jusqu'à cette heure ; `budget`
devient facultatif et sert de plafond. Elle fait toujours au moins une itération, pour rendre un coup même en
retard. Sans `deadline`, rien ne change.

**Les réglages du 27/10** (Sami : « limiter les cycles, les cases parcourues »), éteints par défaut, si bien
que les coups et les visites ne changent pas :
- `widening: k`, l'élargissement progressif de Lopin (la seule variante qu'il a gardée, +2 à 4 points) : sous la
  racine, un nœud n'offre que les `⌊k + √visites⌋` premiers coups de sa liste courte ; l'arbre descend au lieu
  de s'étaler ;
- `earlyStop: true` : avec un `budget`, la recherche s'arrête dès que le coup le plus visité mène de plus
  d'itérations qu'il n'en reste. Le même coup, plus tôt.

Le résultat dit aussi ce que la recherche a vu, lu une fois l'arbre fini (rien ne coûte par itération) :
`iterations`, `depth` (le niveau le plus profond atteint), `levels` (les nœuds de chaque niveau), `ms`, `stopped`
(pourquoi elle s'est arrêtée : `budget`, `deadline`, `settled` par `earlyStop`, `empty`) et `margin` (l'écart du coup
joué sur le suivant, avec son intervalle à 95 %, par paires sur les mondes communs).
`diagnose(result, { depth })` en tire des pistes, en français, à écrire dans le journal du bot : trop peu
d'itérations par coup, un score qui ne départage rien, deux coups à égalité au bruit près, un arbre qui n'atteint
pas sa profondeur. Le mode d'emploi et ce que dit la recherche récente : [`docs/recherche.md`](docs/recherche.md).

Ce que fait une itération : elle tire un monde compatible avec ce qu'on sait (`sample`), descend l'arbre sur
les coups que ce monde permet (UCB1, compté sur les itérations où le coup était possible), ajoute le premier
coup pas encore essayé, joue la règle rapide jusqu'au bout (`rollout`), puis crédite chaque coup du score
de celui qui l'a choisi. La racine joue son coup le plus visité. `stats` donne, pour chaque coup de la racine,
ses visites et son score moyen ; `size`, le nombre de nœuds de l'arbre.

**Les mondes communs** (`common: true`) : la k-ième visite de chaque coup de la racine joue le k-ième monde
tiré, avec le k-ième flux de hasard. Les coups de la racine se comparent alors par paires, sur les mêmes
mondes : c'est indispensable quand le bruit des mondes (toute une garde, toute une journée à venir) écrase
l'écart entre deux coups. Les coups de la racine doivent être connus dans chaque monde.

Les autres modules (`schedule` est encore dans Lopin) :

```js
export function createEvents(start) {}              // { schedule(at, event), next(), peek(), clone(keep), now, size }
export function readyTasks(tasks, done, free) {}    // prerequisites finished, resources free
export function smithOrder(tasks) {}                // most weight per minute first
export function parsePlan(text) {}                  // { width, height, lines, at(x, y), inside(x, y), find(char) }
export function astar(plan, from, to, options) {}   // options: { passable(char, x, y), reservations, unit, start, horizon, park, maxNodes, partial, direct } → [{ x, y, t }] | null
export function createDistances(plan, passable) {}  // { plan, to({ x, y }) → Int32Array } : les distances au sol, pour astar({ direct })
export function dangerTimeline(plan, sources, o) {} // sources [{ x, y, delay, range, sides }], o { blocks, absorbs, chain } → { at, until, delays }
export function escapeRoutes(plan, from, o) {}      // o { danger, passable, burn } → [{ dx, dy, steps }] : rester, puis les 4 côtés ; −1 sans issue
export function createReservations() {}             // ({ shared, capacity, single }) → { reserve(unit, path, { stay }), release(unit), isFree, freeFrom, swaps, stayAt(x, y), clone }
export function wilson(wins, games) {}              // { rate, low, high }
export function paired(scoresA, scoresB) {}         // { n, mean, low, high, wins, ties, losses }
export function sprt(samples, hypotheses) {}         // { h0, h1, alpha = 0.05, beta = 0.05, minSamples = 20 } → { n, mean, llr, lower, upper, verdict }
export function eloScore(elo) {}                     // le score attendu d'un joueur plus fort de elo points : 0,5 à 0
```

**Arrêter une série dès qu'elle est tranchée** (SPRT, 30/10/2026, la piste de codingame acceptée par Sami : les
18 fils sont la limite). Après chaque partie ou chaque scénario, `sprt` dit si les échantillons départagent déjà h0
(pas de gain qui vaille) et h1 (le gain voulu) : `verdict` vaut `"h1"`, `"h0"` ou `"continue"`. Un échantillon
est le score d'une partie (1, 0,5 ou 0 : `h0: 0.5, h1: eloScore(10)`) ou l'écart A − B d'un scénario apparié
(`h0: 0`, `h1` le plus petit gain qui vaille). Sur 1 000 séries tirées, 60 % contre 50 %, il se trompe 4,5 et
5,2 % du temps pour 5 % demandés, en 120 à 141 parties là où une série fixe en joue environ 270. Il ne remplace pas
l'intervalle : une série arrêtée sur h1 se rapporte toujours avec `wilson` ou `paired`, et un écrémage rapide
rejette, il ne promeut jamais.

**A* borné** (27/10/2026, pour un bot pressé) : `horizon` est la distance la plus longue permise, en pas ; une
cible plus loin rend null sans rien chercher, et A* ne fait jamais un pas d'où la cible n'est plus joignable à
temps (les mêmes chemins, plus vite). `maxNodes` plafonne les cases-instants explorées (null au-delà, compté
`capped`) ; avec `partial: true`, A* rend plutôt le chemin vers la case explorée la plus proche de la cible
(compté `partial`), pour avancer quand même. Une cible murée, avec ou sans réservations, rend null tôt.

**Plus vite, les mêmes chemins** (28/10/2026, les profils des projets) : la cible hors d'atteinte est vue dès que
A* a exploré deux fois ce qu'un chemin libre demande, et A* comme les réservations n'allouent presque plus (des clés
numériques) ; une case réservée a des coordonnées entières de −4096 à 4095. `npm run bench` le mesure, et
`docs/recherche.md` (§ 6) dit les chiffres.

**Plusieurs unités par case** (28/10/2026, cuisine) : `createReservations({ capacity: 2, single: [cases] })`. Une case
tient deux unités à la fois, une case `single` (celle d'où l'on travaille une station) n'en tient qu'une, et deux
unités se croisent de face entre deux cases d'au moins 2. Se garer veut toujours la case pour soi. Sans `capacity`,
rien ne change.

**Le trajet direct** (28/10/2026, celui de cuisine) : `astar(plan, from, to, { …, direct: createDistances(plan,
passable) })` suit les distances au sol quand chacun de ses pas est libre, et permis par le `passable` de l'appel ; A*
sinon. Les distances peuvent venir d'un sol plus permissif que celui de l'appel (une allée fermée pour un trajet, l'entrepôt
le 28/10) : chaque pas relit le `passable` de l'appel. Un plus court chemin, mais pas toujours celui d'A* entre deux aussi
courts : les empreintes d'un projet changent s'il l'adopte.

**Le danger dans le temps** (28/10/2026, en option : deux astuces du bot Légende de Sami à Hypersonic, relues par
mcts-codingame, `docs/anciens-bots.md`) : `dangerTimeline` donne, pour chaque case, le premier et le dernier tour où
elle est mortelle. Les sources partent après un délai, en ligne droite jusqu'à leur portée. Un mur (`blocks`) arrête
le souffle avant lui, une caisse (`absorbs`) est touchée puis l'arrête, et une bombe touchée part avec celle qui la
touche, par point fixe. `escapeRoutes` dit, pour chaque premier pas, combien de tours il faut pour atteindre une case
qu'aucun souffle ne touchera plus, en attendant au besoin. « Ne poser une bombe que si une fuite existe ensuite »,
c'est `escapeRoutes` avec la bombe ajoutée aux sources : au moins un `steps` à 0 ou plus.

**Ce que chaque projet prend de la lib**, et vérifie avant la file : [`docs/projets.md`](docs/projets.md).

**Chaque monde commun tiré une fois** (28/10/2026, urgences) : avec un `problem.copy(world)` fidèle, la recherche en
mondes communs garde le k-ième monde tiré, et l'état de son flux, puis en donne une copie à chaque coup de la racine.
Les mêmes coups et les mêmes visites, sans les tirages répétés, contre autant de mondes en mémoire que le coup le plus
visité a eu de visites.

## Le faisceau et l'escalade, pour les tours de 50 ms (`beam`, `climb`, `pool`)

Codingame en a eu besoin le 28/10/2026, et Sami a demandé de les mettre dans la lib le 29/10. MCTS ne sert pas ses deux
meilleurs bots :
- **Hypersonic v2** cherche par un faisceau : 14 tours sur 120 états ;
- **Mad Pod Racing v4** cherche par une escalade sur le plan de ses deux pods. Il est 60e à 64e sur 1841 en Légende.

Les deux recherches de la lib reprennent leur code dans le même ordre : un bot qui passe dessus joue les mêmes
ordres.

**Rien d'alloué pendant un tour.** Sur CodinGame, le ramasse-miettes poussait un tour d'objets à 45–72 ms sur 75.
- **Les tampons sont réservés à la création** : les états, les tables, et un objet résultat réécrit à chaque appel.
  Copiez ce que vous gardez.
- **Les rappels du problème reçoivent des nombres et des vues typées.** Créez-les une fois, et qu'ils n'allouent rien
  non plus.
- **Ni trace ni chronométrage dans ces modules.**

```js
import { createBeam } from "mcts-commun/beam.js";
import { createClimb } from "mcts-commun/climb.js";
import { createStatePool, copyState } from "mcts-commun/pool.js";

createStatePool(size, capacity, Type = Uint8Array)   // { buffer, states, size, capacity, count, take(), clear() }
createBeam({ size, width, actions, Type = Uint8Array, table, groups })
  .run(root, problem, { depth, deadline, fade = 1, now, perGroup }) → { first, score, depth, states }
createClimb({ genes, Type = Float64Array })
  .run(problem, { deadline, budget, rng, freshEvery = 10, clockEvery = 1, now }) → { plan, score, evaluations }
```

**Le faisceau** :
- **Le problème** fournit trois fonctions :
  - `play(parent, child, action, depth)` joue l'action sur `child`, une copie de `parent`. Elle rend le gain, ou `NaN`
    pour écarter l'enfant (l'action ne se joue pas, ou il meurt) ;
  - `value(state, depth)` dit ce que vaut l'état au-delà de ses gains ;
  - `hash(state)`, facultative, rend une clé de 32 bits. Deux états de même clé n'en font qu'un, et le meilleur score
    reste.
- **Le score d'un enfant** : celui du parent, plus le gain atténué de `fade^depth`, plus `value`.
- **Les `width` meilleurs enfants** forment la couche suivante, choisis par quickselect.
- **L'échéance** est lue avant chaque parent. Une couche coupée est jetée : c'est la dernière complète qui décide.
- **Les faisceaux locaux** (Hypersonic v4, 29/10 : de la 241e place à environ la 20e en Légende) : avec `group(state)`,
  un entier de 0 à `groups` − 1 (la case de notre joueur), le faisceau trie ses enfants, le meilleur d'abord, et n'en
  garde que `perGroup` par groupe. Il s'étale ainsi sur le plateau au lieu de s'entasser sur quelques cases.
  `createBeam` réserve alors ses compteurs (`groups`). Sans `group`, rien ne change.
- **Le résultat** : `first`, la première action du meilleur plan, ou −1 si rien ne vit. Ce qu'un bot garde par nœud
  va dans des octets de son état.
- **Une couche, une même durée** (voyage, 21/11/2026) : les états d'une couche se comparent entre eux. Si une action
  dure une nuit et une autre une semaine, la couche mêle des voyages qui n'en sont pas au même jour. Faites d'une
  couche une unité de temps, et d'une étape longue plusieurs couches.
- **Sans `deadline`**, le faisceau fait toujours le même travail, `width` parents sur `depth` couches : c'est son
  budget fixe, pour juger un bot sans l'horloge, comme le `budget` de l'escalade et de `search`.

**L'escalade** :
- **Le problème** fournit ces fonctions :
  - `start(plan)` écrit le premier plan ;
  - `score(plan)` note un plan ;
  - `shift(next, last, rng)`, facultative, écrit le meilleur plan du dernier appel décalé d'un tour, que la lib garde
    dans son propre tampon ;
  - `mutate(child, best, amplitude, rng)` et `fresh(plan, rng)`.
- **Le déroulé** : un plan neuf tous les `freshEvery` plans, sinon le meilleur légèrement modifié. L'amplitude
  descend de 1 à 0,1 à mesure que le temps, ou le budget, s'épuise. Un plan meilleur prend la place du meilleur.
- **`budget`** fixe le nombre de plans notés, pour des tests et une équivalence déterministes. Le premier plan
  compte pour un, et le plan décalé pour un autre, s'il y en a un.
- **`forget()`** oublie le dernier plan, au début d'une nouvelle partie.
- **Une recherche par instance** : prédire l'adversaire en demande une seconde.

**L'horloge** : `performance.now()` alloue le nombre qu'il rend. C'est un passage du ramasse-miettes pour environ
65 000 appels.
- **Le faisceau** la lit une fois par parent.
- **L'escalade** la lit à chaque plan, comme Mad Pod Racing. Avec `clockEvery: 8`, elle la lit un plan sur 8.
  Cela ne paie que si noter un plan ne coûte presque rien : au banc, où la note est une somme de 24 carrés, elle note
  2 fois plus de plans. Mad Pod Racing simule ses plans, et il note 7 500 plans par tour avec ou sans (codingame,
  29/10/2026).

**Le hasard** n'allouait rien non plus après coup : `createRng` garde son état dans un `Uint32Array` depuis le
29/10/2026. Les tirages sont les mêmes, et les empreintes n'ont pas bougé.
- **Avant**, 4,5 millions de tirages appelaient le ramasse-miettes 104 à 139 fois.
- **Maintenant**, ces tirages ne l'appellent plus, et ils vont 5 fois plus vite.

**Le banc** : `node bench/beam-climb.js`, sous `--slot 1` à côté de la file, sur 1 000 tours d'un jeu de pièces.

| Recherche | Temps d'un tour | Passages du ramasse-miettes |
|---|---|---|
| le faisceau de la lib (120 états, 10 actions, 14 tours) | 5,2 ms | 0 |
| le même faisceau écrit avec des objets et un tri | 8,5 ms | 281 |
| un faisceau local de la lib (500 états, au plus 12 par case, 14 tours) | 14,8 ms | 0 (300 tours) |
| l'escalade (24 gènes), budget de 1 500 plans | 0,13 ms | 1 |

Quand les prendre plutôt que MCTS : [`docs/recherche.md`](docs/recherche.md), « Faisceau et escalade ».

## CMA-ES, pour régler des nombres (`cmaes`)

Sami (12/11/2026) : « tout ce qui peut aider » raquette et tryangle-catch. CMA-ES (Hansen) tire à chaque génération une
population de plans autour d'une moyenne, garde la meilleure moitié, et en apprend **dans quelle direction aller, de
combien, et quels gènes bouger ensemble**. Là où `climb` bouge un gène au hasard, elle suit une vallée en biais.

```js
import { createCmaes } from "mcts-commun/cmaes.js";

const es = createCmaes({ genes: 12, mean: weights, sigma: 0.3, seed: 1 });
const best = es.run((plan) => scoreOf(plan), { budget: 2000 }); // { plan, score }, le plus grand le meilleur

// Ou un essai par lot de parties dans la file : ask, les scores ailleurs, tell, et l'état gardé en JSON entre deux.
const plans = es.ask();                 // population plans, des tampons de la stratégie : copiez ce que vous gardez
es.tell(scores);                        // un score par plan, dans l'ordre ; NaN compte pour le pire
writeFileSync("cmaes.json", JSON.stringify(es.snapshot()));
const again = createCmaes({ genes: 12, from: JSON.parse(readFileSync("cmaes.json", "utf8")) });

// IPOP : une descente qui n'a plus rien à donner repart de la moyenne et du pas du départ, la population doublée.
const wide = es.run(scoreOf, { budget: 200_000, restarts: 9 });
if (es.stopped) es.restart();           // la même chose avec ask/tell : stopped lu après chaque tell
```

- **Ses réglages sont ceux de Hansen** : rien à régler sauf `sigma` (le premier pas, environ un tiers de l'étendue de
  chaque gène : ramenez les gènes à une même échelle) et, sur un paysage plein de bosses, une `population` plus grande.
- **Ce qu'elle apporte** (`tests/lib/cmaes.test.js`) : sur une vallée en biais à 10 gènes, un million de fois plus
  longue que large, elle descend à 10⁻²⁵ en 8 260 plans ; l'escalade, un gène à la fois, reste à 675 en 20 000.
- **Ce qu'elle coûte** en plus du score : 1 µs par plan à 6 gènes, 6 µs à 20, 25 µs à 50 (la matrice de covariance
  est en n²). Dans un tour de 50 ms, c'est le score qui décide du nombre de plans, comme pour l'escalade.
- **Son meilleur usage** : régler hors du jeu, dans la file, les poids d'une note ou les paramètres d'une règle, où
  chaque essai coûte une série. Dans le tour, l'escalade suffit souvent quand les gènes sont peu liés.
- **Un cas où elle gagne** (raquette, 16/11, `raquette/docs/recherche/autojeu.md`) : 25 nombres d'une règle de jeu,
  une note bruitée (la part des points sur des graines communes), 1 à 1,56 million de graines par recherche. En
  finale sur 4 000 graines neuves, CMA-ES fait 63 à 66 % contre l'adversaire de l'objectif, l'escalade 56 % ; contre
  un adversaire tenu à part, 53 à 54 % contre 49 %, et 54,8 % en face à face. Presque tout le gain vient dans les
  10 premiers % du budget, puis le pas cale ; la population double (26) descend moins vite et va plus loin. **Le gain
  se transfère mal** hors des adversaires de l'objectif (14 à 16 points contre eux, 3 à 4 contre l'autre) : gardez
  un contrôle hors objectif.
- **Trois contre-exemples mesurés** (13, 14 et 16/11). Sur Mars Lander, le recuit de codingame la bat : des gènes
  entiers, une note en marches d'escalier. Sur la ligne de course de circuit, l'escalade par blocs de gènes voisins la
  bat de 0,1 à 0,5 s au tour, sur 25 pistes (`circuit/docs/ligne-cmaes.md`) : 70 à 175 gènes d'une B-spline, chacun
  lié à ses seuls voisins, et 220 µs par plan à 145 gènes. Sur la règle R3 d'economie (7 gènes bornés, 1 600 plans,
  5 relances), les deux trouvent la même règle, mais l'escalade y arrive 2 à 4 fois plus vite
  (`economie/docs/regle-r3.md` § 2) : l'optimum est sur les bornes (5 gènes sur 7 pour un des jeux de poids), et la
  pénalité qui y ramène CMA-ES déforme ce qu'il apprend près des bords. Son seul avantage : des relances plus
  régulières. **Sa zone est celle des réglages** (6 à 50 gènes liés entre eux) **dont l'optimum est à l'intérieur**,
  dans une vallée en biais : ni les trajectoires finement échantillonnées, où les gènes ne sont liés qu'à leurs
  voisins, ni les réglages en butée. Une gestion des bornes dans `createCmaes` (par réflexion, ou par un repère
  transformé) pourrait changer le troisième cas ; elle n'est pas mesurée, et attend qu'un projet en ait besoin.
- **La relance IPOP** (Auger et Hansen, 2005 ; proposée par codingame le 13/11, demandée par raquette le 16/11, oui
  de Sami le 16/11). `run(score, { restarts })` : quand une descente n'a plus rien à donner, elle repart de la
  moyenne et du pas du départ avec une population double, jusqu'à `restarts` fois (9 dans l'article : jusqu'à 512
  fois la population). Le meilleur plan est gardé d'une descente à l'autre, et le budget compte toutes les descentes.
  `stopped` dit pourquoi une descente est finie, selon les critères du tutoriel de Hansen (`src/cmaes/stop.js`) :
  `"tolFun"` (les scores ne bougent plus), `"tolX"` (le pas est nul), `"condition"` (la covariance dégénère) ou
  `"stagnation"` (ni le meilleur ni le médian d'une génération ne progressent sur l'histoire récente : sur une note
  bruitée comme celle de raquette, c'est lui qui vient). Avec `ask`/`tell`, lisez `stopped` après chaque `tell` et
  appelez `restart()` ; l'instantané garde l'histoire et les relances. **Sans `restarts`, rien ne change** : les
  mêmes plans qu'avant. Sur Rastrigin à 5 gènes (des milliers d'optima locaux), une descente cale entre −5 et −11 ;
  IPOP trouve le fond (`tests/lib/cmaes.test.js`).

## La descente à cartes gardées, pour régler un bot (`descent`)

Codingame et Sami, 14/12/2026. Neuf jeux de mcts-codingame avaient chacun leur `oracle/tune.js`, réglés et jugés sur les
mêmes cartes. **Un réglage apprend alors ses cartes** et paraît meilleur qu'il n'est. Ici, les cartes viennent en deux
jeux qui ne se croisent jamais :
- `tune` : la descente y compare les réglages ;
- `judge` : on n'y mesure que le départ et l'arrivée, une fois chacun, après la descente. Le verdict se lit là.

```js
import { descend, splitCards } from "mcts-commun/descent.js";

const { tune, judge } = splitCards(maps, { judge: 0.25, seed: 1 }); // un quart des cartes gardé, toujours le même
const found = await descend({
  grid: { EGG: [0.5, 1, 2, 3], REACH: [3, 4, 6, 9] },
  start: SHIPPED, // le réglage en ligne
  measure: (setting, cards) => cards.map((map) => duel(map, setting, rival)), // une note par carte : 1, 0,5 ou 0
  tune, judge, budget: 60,
});
found.best; // le réglage trouvé
found.judging; // { n, mean, low, high, wins, ties, losses, p } : le trouvé contre le départ, sur les cartes gardées
```

- **`descend({ grid, measure, tune, judge, start = {}, budget = 100, margin = 0, maximize = true, cardKey, onStep })`**,
  asynchrone. Clé après clé, dans l'ordre de la grille, chaque valeur est essayée sur le meilleur réglage du moment.
  Celle qui le bat de plus de `margin` est gardée. Une passe sur toutes les clés qui ne change rien arrête la descente.
- **La mesure reste au jeu** : `measure(setting, cards)` rend une note par carte, dans l'ordre des cartes. Elle peut être
  asynchrone, et les valeurs d'une même clé sont alors mesurées ensemble. `maximize: false` pour un coût.
- **Le budget** compte les mesures : un réglage joué sur toutes les cartes de réglage, le départ compris. Un réglage
  déjà rencontré ne coûte rien. Le budget fixé d'avance permet de comparer deux descentes.
- **Le retour** : `{ best, start, tuning, judging }`.
  - `tuning` donne `{ start, best, measures, passes, stopped, steps }`, avec `stopped` à `"converged"` ou `"budget"`.
  - `judging` est `paired(trouvé, départ)` sur les cartes gardées (un gain est positif même pour un coût), avec le `p`
    du test du signe.
- **Elle refuse** une carte des deux côtés (`cardKey` dit l'identité d'une carte, son JSON par défaut), un côté vide, et
  une mesure qui ne note pas chaque carte.
- **`splitCards(cards, { judge = 0.25, seed = 1 })`** → `{ tune, judge }` : les cartes mélangées par la graine, puis
  partagées.

**Ce que gardent les cartes** (`tests/lib/descent.test.js`) : sur un bruit pur, où aucun réglage ne vaut mieux qu'un
autre, la descente croit gagner 20 points sur ses cartes de réglage (0,47 → 0,67). Sur les cartes gardées, le trouvé
fait 7 contre 7, p = 0,60.

## Un programme quadratique, ou linéaire (`qp`)

Sami (13/11/2026) : « ok pour le solveur dans la lib ». reseau en a besoin pour la répartition (le DC-OPF : son coût,
le bilan, les limites des lignes, et leurs prix), circuit pour la ligne à courbure minimale (P4). Le même solveur sert
aux deux :

```js
import { createQp } from "mcts-commun/qp.js";

const qp = createQp(n);                                 // les tampons, gardés d'un appel à l'autre
const r = qp.solve({
  Q, c,                                                 // ½ xᵀQx + cᵀx ; Q (n × n, en ligne) omise : un LP
  eq: { A: Aeq, b: beq },                               // Aeq x = beq (A en ligne, b.length × n)
  le: { A: Ale, b: ble },                               // Ale x ≤ ble
  lower, upper,                                         // les bornes (±Infinity : aucune)
});
// r.status : "optimal", "infeasible" (r.culprit : la contrainte qui ne peut tenir), "unbounded", "unconverged"
// r.x, r.value, r.multipliers.{eq, le, lower, upper}, r.active.{le, lower, upper}, r.iterations, r.rounds
const next = qp.solve(voisin, { warm: r.active });      // un problème voisin repart des contraintes actives
```

- **La méthode** : l'ensemble actif dual de Goldfarb et Idnani (1983), dense, comme QuadProg++. Elle part du minimum
  sans contraintes et ajoute la contrainte la plus violée, une à la fois. Elle est exacte et rend les multiplicateurs.
  Elle va vite quand peu de contraintes lient parmi beaucoup, comme les limites N-1 d'un réseau.
- **Les multiplicateurs** sont ceux de Karush-Kuhn-Tucker : Qx + c + Aeqᵀ·eq + Aleᵀ·le − lower + upper = 0, avec le,
  lower et upper positifs. La valeur optimale bouge de −eq[i] par unité de beq[i] : **le prix nodal**, pour la ligne
  du bilan d'un nœud.
- **Q seulement semi-définie (un LP)** : des rounds proximaux, x ← argmin f(x) + ½ε|x − x_k|², chacun repartant à chaud
  du précédent, jusqu'à ce que x ne bouge plus. La limite est l'optimum exact, pas un optimum perturbé par ε. Quand
  deux rounds finissent sur les mêmes contraintes, le suivant saute au bout de l'arête suivie, comme un pas de simplexe
  (`src/qp/proximal.js`) : sans ce saut, un LP de 160 variables rampait 200 rounds sur une arête presque plate.
  ε vaut par défaut 10⁻⁴ fois l'échelle de Q et de c. À 10⁻⁵ ou moins, le pas sans contraintes devient si grand que
  la méthode duale croit à tort le problème infaisable (3 à 272 cas sur 900).
- **Le départ à chaud** pose d'abord les contraintes de `warm` comme des égalités, puis retire, par l'inverse exact
  de son ajout, celle dont le multiplicateur est le plus négatif, jusqu'à ce qu'il n'en reste aucune.
- **Ce qui est vérifié** (`tests/lib/qp.test.js`) : des cas d'école avec leurs multiplicateurs, un LP au sommet
  connu, une arête presque plate, un LP non borné, des problèmes infaisables. Sur des QP tirés par graine (stricts,
  singuliers, linéaires), les conditions de Karush-Kuhn-Tucker tiennent : elles prouvent l'optimum d'un problème
  convexe. Un essai à part en a vérifié 900, dont des dégénérés (lignes doublées, contraintes au bord, coûts entiers) :
  900 optimaux, au pire à 2·10⁻⁷ près.
- **Contre HiGHS** (`tests/lib/qp-highs.test.js`) : le solveur de référence (Huangfu et Hall), dans sa version
  WebAssembly (`highs`, MIT), en dépendance de développement seulement (Sami, 14/11). Les mêmes problèmes, écrits
  au format LP, donnent la même valeur optimale, le même x quand il est unique, les mêmes duaux (au signe près) et le
  même verdict d'infaisabilité. Un essai à part en a comparé 600, dont 100 répartitions à la forme du banc : 599
  identiques à 1,5·10⁻¹⁰ près. Sur le dernier, un QP singulier aux lignes doublées, HiGHS renonce (erreur −1) ; le
  nôtre est optimal, à 5·10⁻¹¹ près des conditions de Karush-Kuhn-Tucker.
- **Ce qu'il coûte** (`node bench/qp.js`, sous `--slot 1`, machine pleine, 14/11) :

  | Cas | Variables, lignes | À froid | À chaud |
  |---|---|---|---|
  | une répartition à la forme de l'IEEE 118 (LP) | 54, 372 | 31 ms | **2,4 ms** |
  | à la forme de RTS-GMLC (LP) | 160, 240 | 133 ms | 63 ms |
  | l'IEEE 118 avec le N-1 préventif (LP) | 54, 68 820 | 1,75 s | **34 ms** |
  | une ligne de circuit, 175 gènes en boîte | 175, 0 | 83 ms | 82 ms |
  | la même, 486 gènes | 486, 0 | 1,7 s | 2,7 s |

  Il n'alloue rien dans sa boucle, et aucun passage du ramasse-miettes n'a eu lieu pendant les solves à chaud. Une
  borne qui lie coûte O(n²) comme une autre contrainte : au-delà de quelques centaines de variables presque toutes en
  butée, une descente projetée (celle de circuit) va plus vite. Pour circuit, le QP vise les gènes de la spline de P2
  (58 à 175).
- **Ce qui manque** : une méthode propre aux LP, si les rounds proximaux pèsent trop chez reseau (6 à 10 rounds sur
  RTS) ; l'exploitation des matrices creuses ou en bande.

## Comment les projets s'en servent

Sans paquet publié ni étape de build :
- **en développement**, les dépôts sont côte à côte dans le même dossier ; un projet déclare
  `"mcts-commun": "file:../mcts-commun"` dans son `package.json`, et `npm install` en fait un lien ;
- **dans la page**, une *import map* fait pointer `mcts-commun/` vers le même code, servi par le serveur
  local du projet, ou par un CDN depuis une étiquette git pour une page publiée (GitHub Pages) ;
- **une version stable** est une étiquette git (`v0.1.0`), qu'un projet peut viser à la place du dossier.

## Voir une page

`mcts-serve [port]` (`bin/serve.js`) sert le dossier courant sur 127.0.0.1 : chaque projet a un script
`npm run page`, et sa page trouve la bibliothèque par `node_modules/mcts-commun` grâce à une *import map*.
Un *worker* ne lit pas l'import map : le serveur réécrit donc, dans le JavaScript qu'il sert, les imports
`mcts-commun/…` en `/node_modules/mcts-commun/src/…` (23/10/2026, pour les gardes des urgences jouées en parallèle).

**L'allure commune** (Sami, 23/10) : `web/theme.css`, lié en premier par chaque page (`../node_modules/mcts-commun/web/theme.css`), donne le bandeau en haut, les réglages en carte, les sections pliables bien visibles (une barre, un chevron, « Ouvrir / Fermer »), les boutons, les tableaux, le thème sombre. Chaque page n'y met que sa couleur dominante (`--accent`, `--masthead`…) et ce qui est à elle : rouge et blanc pour les urgences, bleu-gris métal pour l'entrepôt, orange pour la cuisine.

**La page de `mcts-commun`** (26/10) : `npm run page` ici montre la backlog de la machine (`GET /api/backlog`, `GET /api/backlog/tail`, servis par le même serveur, donc aussi dans chaque projet). Une requête qui échoue est écrite dans `logs/serve-AAAA-MM.jsonl` du dossier servi.

**Les touches d'un lecteur** (Sami, 29/10) : les trois copies d'urgences, de l'entrepôt et de la cuisine n'en font
qu'une, `mcts-commun/replay-keys.js`. Espace lit ou met en pause. ← → reculent ou avancent d'un pas, d'un grand pas
avec Maj. ↑ ↓ changent la vitesse. 0 à 9 vont à 0 %, 10 % … 90 %, sur la rangée d'un clavier AZERTY comme sur le pavé.

```js
import { replayKeys, replayHint, nextSpeed, within } from "mcts-commun/replay-keys.js";

replayKeys({ step, bigStep, whole = false }) → (player, event) => boolean   // player : { t(), end(), seek(t), toggle(), faster(way) }
replayHint({ step, bigStep, of = "" }) → la ligne d'aide                      // les pas en texte : "10 min", "1 h"
```

- **Le module ne connaît pas l'unité** : chaque projet donne ses pas dans celle de son lecteur. `whole` arrondit au tour
  entier. Le temps demandé reste entre 0 et la fin.
- **Une touche n'est pas prise** avec Ctrl, Alt ou Méta, ni dans un champ. Sur un bouton, Espace appuie sur le bouton,
  et les autres touches vont au lecteur.
- **En mode jeu, la page n'appelle pas le module** : quand un personnage est joué au clavier (ZQSD et E), toutes les
  touches sont au jeu.

**Les replays** (Sami, 23/10) : `POST /api/replays` écrit le replay reçu dans le dossier `replays/` du projet (exclu de git, comme `replays/` dans Lopin) ; `GET /api/replays` les liste. Les pages y envoient chaque partie jouée.

## Les longs jobs de la machine (`mcts-backlog`)

Sami (23/10/2026) : l'ordonnanceur de Lopin, en commun, pour que les urgences, l'entrepôt et la cuisine lancent aussi leurs mesures de nuit. **Une seule file pour la machine**, `~/.mcts-backlog/queue.json` (`MCTS_BACKLOG_HOME` pour une autre) ; chaque job dit dans quel dossier il tourne.

```bash
npx mcts-backlog --add ent-sami --cwd ../mcts-entrepot --estimate "40 min" -- npm run compare -- --plan sami --days 200 --search
npx mcts-backlog --list      # la machine, les jobs en cours, la nuit à venir, les bloqués, les derniers finis
npx mcts-backlog --tui       # la même chose en direct, façon k9s
npx mcts-backlog             # joue la file jusqu'au bout
npx mcts-race races/x.json   # une course aux configurations, lot après lot dans la file (docs/course.md)
npx mcts-backlog --stay      # la joue et reste, à attendre les jobs suivants (un lanceur permanent, démarré avec le PC)
npx mcts-backlog --add-file ../mcts-entrepot/night.json   # les mesures de nuit d'un projet
npx mcts-backlog --status ent-sami --json   # où en est un job ; --wait l'attend, --cancel l'annule, --retry le relance, --set-priority "motif-*" N change sa priorité
```

Chaque projet décrit ses mesures de nuit dans un `night.json` (`{ jobs: [{ id, command, estimate }] }`) : `--add-file` les ajoute, lancées dans le dossier du fichier, chaque id suivi de la date (`--tag` pour une autre), pour qu'on puisse remettre la même série la nuit suivante.

- **L'ordre** est celui de Lopin (`schedule`) : les prérequis (`--after`), une échéance (`--due`) qu'il raterait, puis la règle de Smith sur `--priority` et la durée : celle qu'apprend l'archive (les derniers passages de la même commande, sinon le rythme du projet), `--estimate` faute de mieux (27/10/2026 ; voir [`docs/backlog.md`](docs/backlog.md)).
- **Le classement des projets** (Sami, 21/11/2026) passe avant tout cela. Il est strict : avec 1 voyage, 2 recrutement, 3 codingame, les jobs de voyage partent avant ceux des autres projets, quelles que soient leurs priorités, et les projets non classés viennent ensuite. Une échéance menacée passe toujours devant. On le saisit par `npx mcts-backlog --rank voyage,recrutement,codingame`, par la touche P de la TUI ou par la carte « Priorités des projets » de la page ([`docs/backlog.md`](docs/backlog.md), « Un job »).
- **Côte à côte** : les mesures des projets n'ont qu'un fil ; les jobs tournent ensemble tant que leurs fils (`--threads`, 1 par défaut) tiennent dans ce que prête la machine (tous les cœurs moins 3, 18 au plus ; `--budget`) ; un job qui accepte moins de fils (`--min-threads N`) part sur les fils libres plutôt que d'attendre les siens (31/10/2026). Le banc de Lopin du 22/10 l'avait montré : deux jobs côte à côte battent un job sur 18 fils.
- **Les créneaux** (`slots.json`) disent ce qui tourne sur la machine, quel que soit le lanceur : celui de Lopin prend les siens dans le même fichier, si bien que deux lanceurs ne demandent jamais plus de fils que la machine n'en prête. Un job qui en demande plus que tout le budget tourne seul.
- **Les gardes**, comme dans Lopin : sous 5 Go de RAM libre deux fois de suite, le job le plus récent s'arrête et finit `failed` ; à 90 °C (le serveur web de LibreHardwareMonitor), tous les jobs s'arrêtent, retournent dans la file, et elle repart sous 75 °C. Un job dure au plus `--limit` minutes (120).
- Ce qui reste : `runs/` (la sortie de chaque job), `traces/` (sa trace), `done/AAAA-MM.json` (les jobs finis), `job-log/AAAA-MM.jsonl` (une ligne par job : fils, minutes, mémoire), `journal/AAAA-MM.jsonl` (ce que fait le lanceur : démarrage, jobs lancés et finis, créneaux attendus, gardes, orphelins, réécritures de la file, plantage).

**Voir la backlog** (Sami, 26/10/2026 : c'était une boîte noire), toujours en lecture seule, le lanceur peut tourner :
- `npx mcts-backlog --list` : la machine en une ligne (lanceur, fils, CPU, mémoire), les jobs en cours avec leur avancement, la nuit à venir telle que le lanceur la jouerait (côte à côte dans le budget), les bloqués et pourquoi, les derniers finis ; `--json` donne la même vue ;
- `npx mcts-backlog --slot N -- commande` : un test court hors file, **4 fils et 15 min au plus** (refusé au-delà de 4
  fils, arrêté à 15 min : une mesure plus longue va dans la file) ; il passe avant les jobs suivants de la file, et au besoin un job commencé depuis moins de 5 min lui rend ses fils et repart
  plus tard ([`docs/backlog.md`](docs/backlog.md), recommandation 9) ;
- `npx mcts-backlog --tui` : la même chose en direct au terminal, façon k9s : huit onglets (en cours, à venir, bloqués, finis, journal, traces, messages, tests : les `--slot` qui attendent, tournent ou ont fini), la ligne choisie détaillée avec la fin de sa sortie, `Entrée` pour la sortie entière, `/` pour filtrer, `?` pour l'aide ; un tic (toutes les 2 s) relit la file en 6 ms depuis le 31/10 (106 avant : l'archive et les traces ne sont relues que si elles ont bougé) ;
- `npm run page` dans `mcts-commun` (http://127.0.0.1:4800/web/) : la page, avec la frise de la nuit, la sortie de chaque job d'un clic et les tests courts des créneaux.

**Après une nuit**, le bilan se fait en lecture seule, avant que la journée ne remplisse la file : la marche à suivre, et celui de la nuit du 26 au 27/10 (trois défauts trouvés et corrigés, des estimations apprises de l'archive), sont dans [`docs/backlog.md`](docs/backlog.md#après-une-nuit--le-bilan).

**Se brancher depuis un autre outil** (Sami, 26/10/2026) : tout passe par la commande, jamais par `queue.json` à la main, parce que la commande tient le verrou de la file (`queue.lock`). `--status`, `--wait` (son code de sortie dit comment le job a fini), `--cancel`, `--retry`, `--set-priority`, `--measured` pour une estimation refaite sur le code du jour, et `skipIf` sur un job, une commande du projet qui peut l'annuler juste avant son départ. Le contrat complet est dans [`docs/backlog.md`](docs/backlog.md).

**Retirer un worktree ou un dossier de sous-agents** (20/11/2026) : utiliser `npx mcts-worktree --remove DIR`
(`--folder` pour un dossier ordinaire), jamais `git worktree remove` à la main. Le 19/11, un `git worktree remove` a
traversé une jonction `node_modules` et vidé toute la lib. L'outil défait d'abord les jonctions, vérifie qu'il n'en
reste aucune, et seulement ensuite il supprime. Les détails sont dans [`docs/outillage.md`](docs/outillage.md).

**La charge, et une machine en plus** (Sami, 26/10/2026 : les 18 fils du PC suffiront-ils ?) : `--list`, le TUI et la page disent ce que la file demande à la machine, d'après les jobs déjà passés et à ses estimations, et comment se sont passées les dernières nuits. Quand elles saturent, `--push` envoie des jobs à un serveur loué ou au portable, `--pull` en rapatrie les résultats. Les coûts, ce que Sami fait lui-même et la marche à suivre sont dans [`docs/distant.md`](docs/distant.md).

## Le tableau des sessions (`mcts-board`)

Les sessions Claude des projets se parlent par un tableau, au lieu du copier-coller (Sami, 27/10/2026) :
- les messages sont des fichiers Markdown datés dans `board/`, ignoré de git, et un journal dit qui a lu quoi ;
- `npx mcts-board` poste, lit, répond et ferme un fil ;
- un hook montre à chaque session ses non-lus à chaque prompt ;
- le TUI (onglet 7) et la page (« Messages des sessions ») montrent les fils à Sami.

Un message est une information, pas un ordre. Le mode d'emploi : [`docs/board.md`](docs/board.md).

## Les traces

Sami (26/10/2026) : le tronc commun était une boîte noire quand un calcul se bloquait. `src/trace.js` (pur, chargé aussi par les pages) compte et chronomètre ce qui passe par la bibliothèque, et garde les 200 derniers événements :
- `search` et `astar` : appels, itérations, millisecondes, le plus long, les chemins introuvables (`notFound`, dont `givenUp` : ceux qu'A* a abandonnés tôt, la cible hors d'atteinte avant l'horizon, 27/10/2026), les cases explorées (`expanded` ; `expanded / calls`, ce que coûte un appel), les recherches plafonnées (`capped`) et les chemins partiels (`partial`) ; une erreur (`Problem incomplet`, un coup manquant en `common`) ou un appel lent est gardé avec ses réglages, puis l'erreur repart comme avant. **Lent**, c'est plus de 2 s **et** plus de 10 fois la moyenne des appels d'avant du même scope (27/10/2026 : à 2 s seules, les recherches ordinaires d'une cuisine faisaient 3 391 alertes en une matinée, 13 par cette règle). A* est appelé dans la recherche : son temps est compté aussi dans celui de `search` ;
- `grid` : une case réservée par-dessus une autre unité (les deux robots du 23/10), en disant si c'est dans un clone de la recherche (`clone`, compté à part dans `overbookedInClone`) ; `events` : un événement dans le passé ;
- `progress(scope, done, of, details)` : un projet dit où en est son calcul (`progress("compare", 12, 30, { unit: "service" })`), au plus une fois toutes les 5 s, la première et la dernière toujours. Le TUI, `--list`, la page et `--status --json` en tirent « service 12/30, fin vers 10:20 ».

Le niveau se lit par `traceLevel()` et se change en cours de route par `setTraceLevel("off" | "on" | "debug")` : `debug` ajoute chaque appel à l'anneau et aux puits déjà branchés (`traceTo`) ; il n'ouvre pas le fichier, qui ne s'ouvre qu'au chargement, sous `MCTS_TRACE`.

**Où passe une itération** (30/10/2026) : la recherche compte et chronomètre les rappels du problème, `sample`, `copy`, `play` et `rollout`, chacun un scope de la trace à côté d'`astar` et de `search` ; les réservations comptent leurs `reserve` (`reservations`, chronométré) et leurs clones, la file d'événements ses clones. Dans la trace d'un job, `rollout.ms / search.ms` dit la part de la règle rapide, `copy.ms / search.ms` celle de la copie des mondes. Un chronométrage coûte 0,16 µs (`timing(scope, fn, self)`, une fonction enveloppée une fois, rien d'alloué à l'appel), soit moins de 0,5 % d'une itération d'urgences (0,33 ms), moins de 0,05 % ailleurs. Pour voir plus fin, `node bench/profile.js -- node script.js args…` imprime les fonctions au plus de temps propre, sous `mcts-backlog --slot 1`.

Sous Node, `MCTS_TRACE=1` (ou `debug`, chaque appel en plus) écrit tout cela dans `logs/trace-AAAA-MM-JJ-<pid>.jsonl` du dossier courant, exclu de git : le départ du processus, les événements, **un battement toutes les 30 s** (les compteurs, la mémoire), le plantage s'il y en a un, la fin. Un calcul coincé dans une boucle ne bat plus : c'est ce que la page et le terminal signalent (« trace muette »). Les jobs de `mcts-backlog` sont tracés d'office dans `~/.mcts-backlog/traces/`. L'empreinte de la recherche ne bouge pas.

Un calcul qui ne rend jamais la main ne laisse tourner aucun minuteur : ce sont les appels à la bibliothèque qui battent (`onPulse`). Et la trace ne s'ouvre d'elle-même qu'au premier moment où le script rend la main (27/10/2026 : les jobs de la nuit n'étaient tracés qu'à leur fin). Le lanceur l'ouvre donc avant tout le reste (`--import`, `node/trace-preload.js`) ; à la main, pour un script qui calcule d'un trait, on fait de même. Une trace sans aucun appel à la bibliothèque est « lancée », jamais « muette » : son silence ne dit rien.

```bash
MCTS_TRACE=1 npm run compare -- --plan sami --days 5 --search   # logs/trace-….jsonl
NODE_OPTIONS=--import=mcts-commun/trace-preload.js MCTS_TRACE=1 npm run compare -- …   # ouverte dès le départ
```

## Les règles

- Node 24 LTS (depuis le 28/10/2026 ; le code tourne encore sous 20.9), des modules ES, pas de build : le même code tourne sous Node et dans le navigateur.
- Tout est pur et testé (`npm test`) ; aucun module de `src/` n'importe `node:*` (le lanceur et `node/`, qui ne servent que sous Node, sont à part ; `src/trace.js` ne charge `node/trace-file.js` que sous Node, par un import dynamique).
- Tout tirage passe par `random` : un scénario et une recherche se rejouent depuis leur graine.
- **Le contrat est testé** (`tests/lib/api.test.js`) : ce que chaque module exporte, la forme du résultat de
  `search`, les signatures de ce README (le `Problem` et `search` doivent y être les mêmes que dans le code),
  et **l'empreinte** de la recherche : un hash de ses visites sur des problèmes jouets à graine fixe
  (`tests/fixtures/problems.js`). Une optimisation doit la garder ; un changement voulu la change, avec le
  test et ce README, dans le même commit, comme les empreintes de Lopin.
