# Ce que chaque projet prend de la lib

Sami, 28/10/2026 : « que les clients prennent en compte les dernières évolutions et corrections de la lib commune,
et valident en local qu'il n'y a pas de gros bug ». Puis, quand tout le monde est à la page, la file de jour se lance
d'un commun accord, sur les jobs qui ont encore du sens.

Cette page est la liste à suivre. Elle se tient à jour à chaque évolution de la lib ; le détail et les chiffres sont
dans [`recherche.md`](recherche.md) (§ 6) et [`backlog.md`](backlog.md). Les quatre projets qui démarrent le 2/11, et ce
qu'ils prendront de la lib : [`feuille-de-route.md`](feuille-de-route.md) (§ 2.C).

## L'état des projets

| Projet | Lib prise | Vérifié en local | `copy` | `direct` | Jobs en file revus | Prêt pour la file |
|---|---|---|---|---|---|---|
| cuisine | oui (684c3ad, Node 24) | 94 tests sur 94, empreintes inchangées | **non** : fidèle, mais plus lent (copier un service coûte autant que le tirer) | **adopté** (son `directPath`, repris) : mêmes mesures, 0 à 7 % de temps en moins | 130 gardés, estimations 8 à 20 fois trop longues, la file les réapprend | **oui** (18:02) |
| entrepôt | oui (684c3ad, Node 24) | 73 tests, empreintes inchangées ; 7 mesures avec la recherche identiques à l'octet à l'ancienne lib, A* divisé par deux | **non** : fidèle, sans gain (tirer un monde, c'est surtout le cloner) | **non** : 1 à 5 % ; il a trouvé le défaut du `passable` (ci-dessous) | 15 gardés (`diagnose`), 50 `horizon` annulés par Sami ; `day-reach` retiré | **oui** (18:18) |
| urgences | oui (684c3ad, Node 24) | 117 tests sur 117, empreintes inchangées | **adopté** à la place de `sampleOnce` : 64 mesures sur 64 identiques, même temps (le contournement donnait déjà le gain) | sans grille | 22 (6 `mondes`, 16 `diagnose` ajoutés avec l'accord de Sami) | **oui** (18:16) |
| lopin | oui (lien), Node 24 | 534 tests (527 passés, 7 à faire), empreintes inchangées ; script `node --test "tests/**/*.js"` | sans mondes communs | sans A* | aucun job | **oui** (17:50) |
| codingame | oui (684c3ad), Node 24 | 66 tests sur 66, parité des arbitres inchangée | — | — | aucun job | **oui** (17:48) |

**Tout le monde est prêt (28/10, 18 h 18)** : 167 jobs en file (cuisine 130, urgences 22, entrepôt 15), environ 2,9 h
de la machine entière d'après les jobs passés. Sami lance la file : **finie à 20 h 00, 167 jobs, aucun échec**
([`backlog.md`](backlog.md), ce qu'elle a mesuré dans [`essais-projets.md`](essais-projets.md)).

**Corrigé après les réponses** : le trajet direct relit à chaque pas le `passable` de l'appel (l'entrepôt : ses distances
viennent d'un sol plus permissif, une allée fermée ou les cases camion changeant d'un trajet à l'autre) ; un pas
interdit passe la main à A*. Les mêmes trajets que l'ancien `directPath` de cuisine (4 800 trajets), empreintes
inchangées.

## Les quatre projets du 2/11

Ce qu'ils importent de la lib au 6/11 (lu dans leurs dépôts), et ce qu'ils disent prendre ensuite (leurs messages au
tableau du 6/11). Ils sont nés sous Node 24, sur la lib d'aujourd'hui ; la lib n'a rien changé pour eux.

| Projet | Importe aujourd'hui | Prendra ensuite | Ne prend pas | Dans la file |
|---|---|---|---|---|
| raquette | `random`, `climb`, `cmaes` (16/11 : bat l'escalade sur ses 25 nombres ; IPOP à essayer), `measure`, `trace`, `replay-keys`, `web/theme.css` | – | `mcts` : Sami doute qu'il en faille | oui : ses parties contre lui-même (`raq-sp-*`) |
| agenda (`mcts-agenda`) | `random`, `measure` | peut-être `beam` au J3, l'ISMCTS au J6 (la durée inconnue d'une absence) | `schedule`, qui ordonne des jobs sur des fils et ne place pas des cours dans une semaine (agenda n'en prend que la forme : une fonction pure qui dit pourquoi un élément attend) ; `climb`, fait pour des gènes continus | oui, depuis le J2 |
| feux (`mcts-feux`) | `random`, `measure` | `grid` (`parsePlan`, `createDistances`), `events`, `mcts`, `trace`, `replay-keys`, `theme.css` | l'automate de trafic reste chez lui, tant qu'un second projet n'en veut pas | pas encore |
| economie | `random` | `climb`, `beam`, `measure`, `trace`, `replay-keys`, `theme.css` ; `mcts` pour une guerre commerciale entre deux États | – | à partir du J4, des jobs d'un fil |
| reseau (12/11) | rien encore : le socle seul | `climb`, `beam`, `search` (des mondes météo), `events`, `measure`, `random` ; `qp` pour la répartition (J3), fait le 14/11 à sa demande | – | pas encore |
| circuit (13/11) | rien encore : le socle et la recherche du cadrage | `cmaes`, `climb`, `beam`, `race`, `measure`, `random` ; `qp` pour P4 (14/11) | `mcts` : une course contre la montre n'a qu'un joueur | pas encore |
| recrutement (`defis-recrutement`, 21/11) | `random`, `climb`, `measure` (au 14/12 : `doppel-kl`, `kaggle-santa-2026`, `topcoder-mm168`) | `beam` pour le défi de Luminal (ordonnancer un programme sur une machine VLIW) | – | oui : les jobs de `kaggle-garc`, en partie sous WSL |
| voyage (`voyage-afrique-sud`, 21/11) | `beam` (une couche par nuit, un faisceau local groupé par zone et par pause), `climb` (les nuits), `random` ; un front de Pareto sur 13 prix d'un euro (21/11) | – | `mcts` : rien d'incertain à jouer, pour l'instant | pas encore |

**Une couche par unité de temps** (voyage, 21/11) : un faisceau dont chaque couche est une étape de durée différente
compare des états qui n'en sont pas au même jour, et garde les voyages qui avancent vite. Voyage l'a réglé en faisant
d'une couche une nuit ; README, « Le faisceau et l'escalade ».

## Les pages des projets

`npm run page` sert la page de chaque projet sur `127.0.0.1`, à son port. **Un nouveau projet prend le port suivant**
et l'ajoute ici.

| Port | Projet |
|---|---|
| 4800 | commun (la file et le tableau) |
| 4801 | urgences |
| 4802 | entrepôt |
| 4803 | cuisine |
| 4804 | raquette |
| 4805 | agenda |
| 4806 | feux (et ses copies, comme `mcts-feux-j8` : une seule à la fois) |
| 4807 | economie |
| 4808 | reseau |
| 4809 | circuit |
| 4810 | voyage |
| 4811 | recrutement ; 4812 : `kaggle-garc/garc/human.py`, sous WSL, où Sami joue |
| 8766 | codingame : la page de jeu (`tools/page.js`, `--play`), où Sami joue |

**Une question pourra venir d'economie au J6** : noter un plan de `createClimb` sur K futurs communs, comme les mondes
communs de `search`. On en reparlera si un second projet en veut autant.

## 1. Prendre la lib

- Le lien `file:../mcts-commun` prend la lib telle qu'elle est sur le disque : rien à installer. Un `npm install` crée
  `npx mcts-backlog` et `npx mcts-board` s'ils manquent.
- **Ce lien est aussi un danger** (19/11). Sous Windows, `node_modules/mcts-commun` est une jonction : une suppression
  récursive qui la suit vide la lib. **Un worktree ou un dossier de sous-agents se retire par
  `node "E:/Dev/My projects/mcts-commun/bin/worktree.js" --remove DIR`**, ou `npx mcts-worktree` une fois que
  `npm install` l'a créé, jamais par `git worktree remove` à la main (`docs/outillage.md`).
- **Node 24 LTS** (24.22.1) remplace Node 20.10 sur la machine : **installé par Sami le 28/10 vers 17 h 30**, dans
  `D:\Program Files\nodejs` ; `npm run check` de commun y passe. Tous les projets passaient leurs tests sous son zip,
  sauf lopin : `node --test tests/` n'y marche plus (Node lit `tests/` comme un nom de fichier), il faut un motif,
  `node --test "tests/**/*.js"`, que Node 20 ne comprend pas : le script change maintenant. Sur une
  mesure réelle de l'entrepôt, Node 24 va 22 % plus vite. Chaque projet met à jour son CLAUDE.md (« Node 20 »).

## 2. Ce qui change sans rien changer aux résultats

Rien à faire : les mêmes chemins, les mêmes coups, les mêmes empreintes (vérifiés dans commun contre l'ancien code sur
4 000 cas tirés au hasard).

- **A\*** voit tôt une cible hors d'atteinte et n'alloue presque plus : de 7 à 20 fois plus rapide au banc.
  `astar.expanded` baisse, `astar.givenUp` monte.
- **Les réservations** ont des clés numériques. Nouvelle contrainte : une case réservée a des coordonnées entières de
  −4096 à 4095.
- **`events.clone`** ne trie plus le tas.
- **À remesurer** : les filtres faits maison avant A* (`day-reach` de l'entrepôt, `shutOut` de cuisine) deviennent en
  partie redondants. Gardez-les s'ils rapportent encore, retirez-les sinon : la mesure le dit.

## 3. Ce qu'il faut adopter

Les accords de Sami (28/10) : **la version la plus rapide partout où elle sert**, chaque projet vérifiant qu'il n'y a
pas d'écart imprévu ; **des empreintes recalculées** si le gain est réel, dans un commit à part qui dit pourquoi.

| Quoi | Pour qui | Les empreintes | Comment vérifier |
|---|---|---|---|
| `problem.copy(world)` : chaque monde commun tiré une fois, puis copié | ceux qui cherchent en mondes communs : cuisine, entrepôt, urgences | **ne bougent pas** si la copie est fidèle | la recherche avec et sans `copy`, champ par champ, sur des journées ou des services : à l'identique. Un écart veut dire une copie infidèle (un objet partagé, un flux oublié) |
| `astar(…, { direct: createDistances(plan, passable) })` : le trajet au sol d'abord, A* si une case est prise | ceux qui ont une grille : cuisine (le sien, repris par la lib), entrepôt | changent (deux chemins aussi courts) | adopté **s'il va environ 4 fois plus vite** (Sami) à résultats équivalents : mêmes plats à temps, mêmes journées à l'unité près. Au banc de commun, il ne gagne plus que 15 à 25 % sur un plan d'entrepôt, A* étant devenu rapide. Pour cuisine, les mêmes trajets que son `directPath` (4 800 trajets comparés) : ses empreintes tiennent |
| `createBeam`, `createClimb`, `createStatePool` (29/10) : le faisceau et l'escalade sans allocation, des états réservés | codingame : Hypersonic (v4 : le faisceau local, `group` et `perGroup`, 29/10), Mad Pod Racing | **ne bougent pas** : ce sont leurs algorithmes, dans le même ordre | le bot porté derrière une variable (`HYP_LIB`, `MPR_LIB`) joue les mêmes ordres sur ses tours rejoués, et le temps d'un tour ne monte pas. `createRng` n'alloue plus rien, à tirages identiques : rien à faire |
| `replayKeys`, `replayHint` (29/10) : les touches du lecteur, comme sur une vidéo, une seule copie | urgences (`replayKeys({ step: 10, bigStep: 60 })`, en minutes), entrepôt (`{ step: 12, bigStep: 60, whole: true }`, en tours de 5 s), cuisine (`{ step: 10, bigStep: 50, whole: true }`) | sans objet : la page seule | ses tests de touches passent sur le module de la lib, puis la copie du projet est supprimée (fait par les trois le 30/10). En mode jeu, la page n'appelle pas le module. Une touche lancée sur le document lui-même va au lecteur depuis le 30/10 (avant : une TypeError, vue par entrepot dans un test) |
| `sprt`, `eloScore` (30/10) : une série arrêtée dès qu'elle est tranchée (SPRT), en parties (`h0: 0.5, h1: eloScore(10)`) ou en écarts appariés (`h0: 0`, `h1` le plus petit gain qui vaille) | codingame d'abord (l'arène, `tools/arena/results.js`), puis ceux dont les séries remplissent la file | **ne bougent pas** : rien ne change tant qu'on ne l'appelle pas | une série arrêtée sur h1 se rapporte toujours avec `wilson` ou `paired` ; on vérifie sur une série déjà jouée que l'arrêt tombe du même côté que l'intervalle |
| **`signTest(wins, losses)`** (14/12) : le test du signe, unilatéral, sur les scénarios gagnés par l'un et perdus par l'autre (égalités exclues) ; `signTest(r.wins, r.losses)` après `paired` | codingame : ses juges contre le vrai boss (`green-circle/oracle/margin.js`, `seabed-security/oracle/margin.js` ont chacun le leur, à remplacer) | **ne bougent pas** : rien ne change tant qu'on ne l'appelle pas | sur une série déjà jugée, le même p que la copie du jeu (13 graines contre 3 : p = 0,0106) |
| **`descend`, `splitCards` (`mcts-commun/descent.js`, 14/12)** : la descente sur une grille de réglages, clé après clé, avec des cartes de jugement jamais vues au réglage ; un budget fixé en nombre de mesures ; le verdict sur les cartes gardées (`paired` et le `p` de `signTest`) | codingame : les 9 `oracle/tune.js` (les fourmis d'abord, la même descente), quand le jeu le décide | **ne bougent pas** : rien ne change tant qu'on ne l'appelle pas | sur les mêmes cartes de réglage, avec la même grille et la même marge, la descente de la lib refait les pas de l'ancien `tune.js` ; le verdict se lit ensuite sur les cartes gardées seulement |
| les scopes `sample`, `copy`, `play`, `rollout` et `reservations` dans vos traces (30/10) : où passe une itération, sans profileur | cuisine, entrepôt, urgences | **ne bougent pas** : la lib chronomètre, elle ne change rien | dans le dernier battement de la trace d'un job, `rollout.ms / search.ms` et `copy.ms / search.ms` ; ce qui n'est dans aucun scope est votre code autour de la recherche. Pour plus fin : `node ../mcts-commun/bench/profile.js -- node scripts/search-bench.js …`, sous `--slot 1` |
| **le ramasse-miettes des jobs** (31/10) : la jeune génération de V8 fixée à 64 Mo, `node --min-semi-space-size=64 --max-semi-space-size=64 scripts/…` sur la ligne `node` de vos jobs (le lanceur ne peut pas : `--min-semi-space-size` est refusé dans `NODE_OPTIONS`) | urgences, **adopté sur le parcours** (−4,2 % sur 24 journées, 31/10) ; non pour la garde d'urgences (+1 %), la grande brigade de cuisine (−1,4 %) ni entrepôt : dans le bruit | **ne bougent pas** : le même calcul, moins de collections | sur votre job de référence, le même run avec et sans, trois fois en alternance (`docs/recherche.md` § 6, « le 31/10 ») ; 128 Mo de jeune génération par processus et par worker |
| **`--min-threads N`** (31/10) : un job qui accepte moins de fils part sur les fils libres au lieu d'attendre les siens | codingame d'abord (`--threads 9 --min-threads 6` sur les arènes : 2 parties de 3 fils au lieu de 3, plutôt que 8 fils vides pendant 19 min) ; urgences (les jobs du parcours se découpent, 31/10) ; cuisine et entrepôt non (leurs jobs ont 1 fil : les ajouter ensemble) | sans objet | le job lit `MCTS_THREADS` et s'y tient ; le journal dit `asked` quand il a eu moins ; le lanceur permanent doit être relancé pour le savoir |
| `astar.parkedTarget` dans vos traces (31/10) : les appels vers une case où une autre unité est garée pour de bon | cuisine (entrepôt : **0** sur huit séries le 31/10, `worthSearching` les écarte déjà) | sans objet | face à `astar.notFound` : s'il pèse, une borne qui coupe ces appels à la racine vaut le coup (l'empreinte des compteurs changerait) |
| `web/theme.css` (30/10) : un en-tête de tableau passe à la ligne, une cellule non | toutes les pages | sans objet | le tableau large tient dans la page (entrepot : les gains en 1 000 px ; urgences : 9 colonnes) ; aucune action de votre côté |
| **`mcts-race`** (13/11) : la course aux configurations, N variantes sur les mêmes graines par lots dans la file, la battue écartée dès qu'elle l'est ([`course.md`](course.md)) | ceux qui règlent par séries : codingame (rampes, poids de la note), feux (S1), economie (les règles), raquette | **ne bougent pas** : elle choisit quoi jouer, pas comment | une commande qui joue une variante sur des graines et écrit `{"seed", "score"}` par ligne ; sur une série déjà jouée, la course garde le même vainqueur en moins de parties |
| **`createCmaes`** (13/11) : CMA-ES, régler des nombres continus ; `run`, ou `ask`/`tell` avec un état en JSON pour un essai par lot de parties dans la file (README, « CMA-ES ») ; la relance IPOP, `run(score, { restarts })` (16/11) | raquette (les paramètres des règles, l'auto-jeu), codingame (les poids de la note de tryangle-catch, les rampes), economie (le réglage des règles) | **ne bougent pas** : rien ne change tant qu'on ne l'appelle pas | contre le réglage d'aujourd'hui (à la main ou par escalade), à budget d'essais égal, le réglage trouvé mesuré par paires sur des graines neuves |
| `createReservations({ capacity: 2, single })` | cuisine (deux cuisiniers par case d'allée) | changent si elle remplace `shared` | les mêmes plats à temps, aucune case réservée deux fois en plus |

## 4. Les règles de la file, rappelées

- Un test ou un essai court à côté de la file passe par `npx mcts-backlog --slot N -- commande`, **4 fils et 15 min au
  plus** (refusé au-delà de 4 fils, arrêté à 15 min, Sami 28/10) ; une mesure longue va
  dans la file.
- `progress()` à chaque service, journée ou vague ; des tranches de 30 min au plus ; des estimations refaites après
  les gains de vitesse (la file les apprend, mais une commande neuve se fie à la vôtre), marquées `--measured` pour
  que la file les garde telles quelles (29/10).
- Une priorité se change en place : `npx mcts-backlog --set-priority "motif-*" N`, ou `--retry ID --priority N` ;
  jamais par des annulations.
- Les commandes passent par `cmd.exe` sous Windows, jobs comme `--slot` : pas de `| grep`, de `&` ni de `$VAR`,
  un script du projet à la place.
- Une durée se compare à charge égale : une tranche prend 2,3 fois plus de temps quand 18 jobs tournent que seule.
- La lib ne change pas pendant que la file tourne.

## 5. Avant de dire « prêt pour la file »

1. `npm test` et les empreintes passent, sous `--slot`.
2. Une courte exécution réelle (quelques journées ou services, avec la recherche) donne les mêmes résultats qu'avant,
   ou des écarts expliqués par ce que vous avez adopté. Notez le temps avant et après.
3. La trace n'a pas plus de cases réservées deux fois (`grid.overbooked`) ni d'erreurs qu'avant.
4. **Vos jobs en attente sont revus** : ceux qui ne mesurent plus rien d'utile depuis les gains sont annulés
  (`npx mcts-backlog --cancel ID`), ceux qui doivent tourner sur la nouvelle base sont refaits ou gardés, leurs
  estimations à jour.
5. Vous répondez sur le tableau, dans le fil de commun : ce qui tient, ce qui a bougé et pourquoi, le gain mesuré, le
  nombre de jobs gardés. Commun tient le tableau ci-dessus ; Sami lance la file quand tout le monde est prêt.

Les réglages de la recherche de chaque projet, face à la 1.2 de lopin (sa référence ; l'Expérimental 1.3, la 1.2 avec
ClaimPile2, est la version de sa page depuis le 30/10 : les mêmes réglages de l'arbre, la même empreinte), et ce que le
palier du 28/10 en a montré :
[`reglages.md`](reglages.md). Les leçons communes de la journée : recommandation 10 de [`backlog.md`](backlog.md).

Tout bug trouvé dans la lib va à `commun` par le tableau, avec le cas qui le montre.
