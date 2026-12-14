# Une machine en plus : serveur loué, GPU à l'heure, portable

Sami (26/10/2026) : avec trois projets `mcts-*`, et d'autres à venir, les 18 fils du PC risquent de ne plus suffire
aux jobs de nuit. Cette page reprend l'analyse de lopin du 03/10 (`lopin/docs/cloud.md`) et l'étend à tous les
projets : `mcts-backlog` peut envoyer une partie de la file à une autre machine, puis en rapatrier les résultats.

**Le 14/12/2026**, Sami a demandé comment décharger le PC : trois agents Opus et un Fable sur CodinGame, et GARC
(Kaggle) qui fait tourner un VLM sur le GPU. Sa décision :
- **les bancs de GARC partent à l'heure sur un GPU loué chez Google Cloud**, une RTX Pro 6000 de 96 Go, celle qui
  note le classement de Kaggle ;
- **CodinGame reste sur le PC.**

La section « Un GPU à l'heure chez Google Cloud » dit comment.

## D'abord, mesurer

On ne loue rien avant d'avoir vu que la machine sature. `npx mcts-backlog --list`, le TUI et la page
(`npm run page`) affichent la charge :
- **ce que demande la file**, en heures de la machine entière, selon les estimations des jobs ;
- **ce qu'elle demande au rythme mesuré**, parce que les estimations sont souvent larges : le soir du 26/10, les jobs
  prenaient 0,19 de leur estimation ;
- **si elle tient avant 8 h**, ou combien de temps elle déborderait ;
- **les nuits passées** (section « Les nuits passées » de la page) : la part de la machine occupée de 20 h à 8 h, et
  ce qui a tourné après 8 h.

**Quand passer à une machine en plus** : quand des nuits occupées à plus de 95 % ou débordant après 8 h se
répètent, au rythme mesuré et pas seulement selon les estimations. Une nuit chargée de temps en temps se résout en
décalant des jobs (`--priority 3`, `--due`).

**L'exception, c'est le GPU** : une machine louée se justifie aussi quand elle fait ce que le PC ne peut pas faire.
La 2080 Ti du PC a 11 Go, et les modèles de 26 à 35 milliards de paramètres que GARC veut essayer en demandent 50 à 90
(`defis-recrutement/kaggle-garc/docs/vlm.md`).

## On déplace les jobs, pas les agents

**Les agents pèsent peu sur le PC.** Claude (les Opus, le Fable) réfléchit chez Anthropic, et les agents
d'Antigravity chez Google : sur le PC, leurs sessions tiennent chacune quelques centaines de Mo.

**Ce qui charge la machine, ce sont leurs calculs** :
- les arènes et les juges de CodinGame, sur le CPU ;
- les bancs de GARC : Chromium sous WSL, le VLM sur le GPU, la mémoire de WSL.

Ce sont des jobs de la file, et ils partent avec `--machine`. Déplacer les agents eux-mêmes demanderait de porter sous
Linux tout ce qui les relie : le tableau, la file, les jonctions des worktrees, `cmd.exe` et les chemins `E:\`.

## Ce que ça coûte

Ordres de grandeur relevés le 14/12/2026, **à vérifier sur les pages de tarifs** avant de louer :

| Besoin | Offre | Prix approximatif | Exemple |
|---|---|---|---|
| **GPU de 96 Go** (GARC), retenu | Google Cloud G4 (`g4-standard-48`, une RTX Pro 6000, 48 vCPU), **spot** | 1,4 à 1,7 $/h selon la région | une nuit de 6 h ≈ 10 $ |
| | la même, à la demande | ≈ 4,50 $/h | ≈ 27 $ la nuit |
| | Vast.ai, RunPod (RTX Pro 6000) | 1,3 à 2,1 $/h (Vast), ≈ 2,7 $/h (RunPod) | à la seconde, sans quota à demander |
| | carnets Kaggle | gratuit, environ 30 h par semaine sur T4 ou P100 (16 Go) | les essais à blanc seulement |
| **CPU** (CodinGame, les autres projets) | Hetzner, serveur dédié AX102 (16 cœurs, 32 fils, 128 Go) | ≈ 110 à 125 €/mois, prix fixe | 1,5 à 2 fois le PC, jour et nuit |
| | Google Cloud spot, 30 à 32 vCPU | ≈ 0,35 à 0,8 $/h | 3 à 6 $ la nuit ; 250 à 600 $/mois à temps plein |
| | Hetzner Cloud, vCPU dédiés (CCX) | ses prix ont plus que doublé en 2026 (CCX43, 16 vCPU : ≈ 0,44 €/h) | moins intéressant qu'au 03/10 |

- **Des vCPU dédiés.** Sur des vCPU partagés, le voisin ralentit le calcul, et les mesures « à la montre » deviennent
  fausses.
- **Un disque se paie tant qu'il existe, même machine éteinte.** Environ 0,10 $ par Go et par mois chez Google
  Cloud : un disque de 200 à 250 Go gardé entre deux nuits coûte environ 20 à 25 $ par mois.
- **Le PC fixe** (12 cœurs, 24 fils) fait à peu près le travail d'une machine de 32 vCPU dédiés.
- **Le portable** (4 cœurs, 8 fils) en fait environ le tiers : on lui confie des jobs courts.

Sources : [Thunder Compute, RTX Pro 6000](https://www.thundercompute.com/blog/nvidia-rtx-pro-6000-pricing),
[g4-standard-48](https://gcloud-compute.com/g4-standard-48.html),
[prix spot de Google Cloud](https://cloud.google.com/spot-vms/pricing),
[Hetzner AX102](https://hetzner.com/dedicated-rootserver/ax102),
[hausse des prix de Hetzner](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/).

## Ce que Sami fait, et ce qui demande son accord

Claude ne fait pas à sa place :
1. créer le compte chez l'hébergeur, y entrer le moyen de paiement, accepter ses conditions ;
2. connecter l'outil de l'hébergeur en tapant soi-même ce qu'il demande : `gcloud auth login` pour Google Cloud,
   `hcloud context create mcts` pour Hetzner. Claude ne voit ni ne manipule jamais un jeton ;
3. coller la clé publique là où l'hébergeur la demande. Claude peut générer la paire sur le PC
   (`ssh-keygen -t ed25519 -f ~/.ssh/mcts_cloud`) ; la partie privée ne quitte jamais le PC.

**Créer une machine et la supprimer demandent l'accord de Sami à chaque fois** : Claude annonce la machine, le prix
horaire et la durée prévue, puis attend un oui.

## Un GPU à l'heure chez Google Cloud

### Une fois, par Sami, dans la console

1. **Activer Compute Engine** sur le projet.
2. **Demander le quota de GPU**, qui est à 0 sur un compte. Dans « IAM et administration », puis « Quotas », il en
   faut deux :
   - `GPUS_ALL_REGIONS` à 1 ou plus ;
   - les RTX Pro 6000 en spot, dans une région où la G4 existe (la page des régions GPU de Google Cloud le dit ;
     plusieurs régions des États-Unis l'ont, et le prix spot y varie de 1,36 à 1,72 $/h).

   La réponse peut prendre de quelques minutes à quelques jours.
3. **Poser une alerte de budget**, dans « Facturation », puis « Budgets et alertes » : par exemple 100 $ par mois,
   avec des courriels à 50, 90 et 100 %.
4. **Installer `gcloud`** (Google Cloud SDK), puis taper soi-même `gcloud auth login` et
   `gcloud config set project <son projet>`.
5. **Le pare-feu** : le réseau `default` ouvre le port 22 à tous, mais aussi RDP (3389). La règle
   `default-allow-rdp` peut être supprimée : la machine n'a besoin que de SSH.

### Chaque nuit de bancs, par Claude, avec le oui de Sami

Claude annonce la machine, la zone, le prix horaire du jour et la durée prévue, puis attend un oui. Ensuite :

```bash
# La création, en spot : une G4 a sa RTX Pro 6000 d'office, sans --accelerator.
gcloud compute instances create mcts-gpu \
  --zone=us-east5-a --machine-type=g4-standard-48 \
  --provisioning-model=SPOT --instance-termination-action=STOP \
  --image-project=deeplearning-platform-release --image-family=pytorch-2-9-cu129-ubuntu-2404-nvidia-580 \
  --boot-disk-type=hyperdisk-balanced --boot-disk-size=250GB \
  --metadata=install-nvidia-driver=True,ssh-keys="mcts:$(cat ~/.ssh/mcts_cloud.pub)"

gcloud compute instances describe mcts-gpu --zone=<zone> --format="value(networkInterfaces[0].accessConfigs[0].natIP)"
```

**Le premier essai** (recrutement, avec le oui de Sami, 14/12 de 21 h 59 à 22 h 43) a appris ceci :
- **La zone** : les G4 spot étaient épuisées (`STOCKOUT`) à us-central1, us-east1, us-west1 et us-south1. us-east5-a en
  avait une, avec le pilote 580.196.07.
- **Le disque** : une G4 refuse `pd-balanced`, il faut `--boot-disk-type=hyperdisk-balanced`. 250 Go sont nécessaires,
  pour absorber le pic des extractions de GARC : son runtime SGLang pèse 25 Go décompressé, son modèle 47 Go en
  archive puis 57 Go décompressé, et il reste environ 110 Go occupés une fois les archives effacées.
- **Python** : Python 3.12 et torch 2.9.1 (CUDA 12.9) sont déjà sur l'image. Un venv qui les reprend évite de
  retélécharger torch : `python3 -m venv --system-site-packages ~/garc-venv`, après
  `sudo apt-get install -y python3-venv g++` (g++ sert à la compilation à la volée pour la Blackwell).
- **L'envoi** : 129 Mo pour `kaggle-garc`, avec son `.mcts-push-ignore`.

- **L'image** est une « Deep Learning VM » de Google : les pilotes NVIDIA et CUDA y sont déjà. La Blackwell demande
  CUDA 12.8 ou plus. La famille à jour se lit par
  `gcloud compute images list --project=deeplearning-platform-release --filter="family~nvidia" --format="value(family)"`.
  GARC prend `pytorch-2-9-cu129-ubuntu-2404-nvidia-580` (recrutement, 14/12) : son SGLang est compilé pour CUDA 13.0,
  qui demande le pilote 580 ou plus.
- **Ce qui vient de Kaggle** (runtimes, modèles) demande un jeton de l'API Kaggle sur la machine. Sami le pose
  lui-même, de préférence un jeton créé pour l'occasion et révoqué après ; Claude ne le touche jamais.
- **Node 24**, une fois sur la machine :
  `curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash - && sudo apt-get install -y nodejs`.
- **Si le projet a OS Login**, la clé de `ssh-keys` est ignorée : elle passe alors par
  `gcloud compute os-login ssh-keys add --key-file=~/.ssh/mcts_cloud.pub`.
- **Arrêter la machine** entre deux nuits garde le disque, les modèles téléchargés et l'installation. 250 Go en
  hyperdisk-balanced coûtent environ 20 $/mois au tarif de base, à vérifier sur la page des prix : `gcloud compute instances stop mcts-gpu --zone=<zone>`. Seul le disque se paie alors.
- **La supprimer** quand la série de nuits est finie, toujours avec le oui de Sami :
  `gcloud compute instances delete mcts-gpu --zone=<zone>`. Puis `gcloud compute instances list` doit être vide.

**Une machine spot peut être reprise à tout moment** par Google : elle s'arrête alors (`STOP`), sans prévenir le
lanceur de là-bas.
- Ce qui était fini y reste, sur le disque : `--pull` le rapatrie une fois la machine relancée.
- Le job interrompu est à renvoyer.
- Mieux vaut des jobs courts (30 min au plus) et un `--pull` après chaque lot.

**Ce que le projet installe là-bas** (le venv Python, les modèles) est l'affaire de sa session. Chaque modèle se
télécharge avec l'accord de Sami : son nom, sa source et sa taille.

## Déclarer la machine

`~/.mcts-backlog/machines.json`, sur ce PC seulement, sans secret (un chemin de clé, pas la clé) :

```json
{
  "gpu": { "ssh": "mcts@203.0.113.7", "key": "~/.ssh/mcts_cloud", "dir": "mcts", "budget": 44 },
  "cloud": { "ssh": "root@203.0.113.8", "key": "~/.ssh/mcts_cloud", "dir": "mcts", "budget": 46 },
  "portable": { "ssh": "sami@portable.local", "dir": "mcts", "budget": 5 }
}
```

`budget` donne les fils que le lanceur de là-bas peut prêter. Sans lui, la règle du PC s'applique : tous les cœurs
moins 3, 18 au plus. C'est trop peu pour un serveur de 48 vCPU. Une machine peut aussi être un dossier
(`{ "folder": "D:/partage" }`) : c'est ce que font les tests.

**L'adresse change** à chaque démarrage d'une machine arrêtée, sauf si on lui réserve une adresse fixe (payante).
On met à jour `ssh` avant chaque `--push`.

## Un lot, pas à pas

```bash
npx mcts-backlog --add-file ../mcts-cuisine/night.json --machine cloud   # ou --add … --machine cloud
npx mcts-backlog --push cloud            # envoie mcts-commun, les dossiers des projets, les jobs, et lance le lanceur là-bas
npx mcts-backlog --list --machine cloud  # la file de là-bas (--json aussi)
npx mcts-backlog --pull cloud            # rapatrie sorties, traces, journal ; les jobs finis le sont ici aussi
```

- **Ici**, les jobs `--machine cloud` ne sont pas lancés par le lanceur local. La vue les montre en attente, « pour
  cloud » puis « sur cloud, envoyé à 21:30 ».
- **Un job pour une machine Linux écrit sa commande Linux** : `--machine gpu -- bash scripts/bench.sh`, et non
  `wsl -e bash /mnt/c/…`, qui n'existe que sur le PC.
- **`--push`** envoie le dossier de chaque job sans `node_modules`, `.git`, `logs`, `tmp` ni `coverage`, et refait le
  lien `node_modules/mcts-commun`. Les dossiers hors git dont un job a besoin partent avec, comme `duels/` de lopin.
  Là-bas, la file est dans `<dir>/home`.
- **Ce qui reste sur le PC** : un fichier `.mcts-push-ignore` à la racine du dossier du job, écrit par son projet.
  Il donne un chemin par ligne, relatif à ce dossier, sans joker ; `#` commence un commentaire. Celui de GARC
  (recrutement, 14/12) :

  ```text
  replays/            # 23 Go
  data/kit/browsers/  # Chromium s'installe sur la machine
  versions/
  ```

  **Mesurer la taille avant le premier envoi**, avec ce fichier en place.
- **`--pull`** range ce qui revient dans `~/.mcts-backlog/machines/cloud/`. Il marque les jobs finis avec ce qu'ils
  ont fait, et il recopie dans le projet les fichiers qu'un job nomme dans `returns` (des chemins de son projet, comme
  `"returns": ["data/mesures.json"]`). **Relire ces fichiers avec `git diff` avant tout commit.**
- On relance `--pull` tant que la vue de là-bas montre des jobs. Ensuite, la machine est arrêtée ou supprimée, avec
  le oui de Sami.

## Ce que ça ne fait pas

- **Un job ne se partage pas entre deux machines.** Un job qui garde un état sur la machine qui calcule (l'oracle de
  lopin) ne doit pas tourner des deux côtés.
- **Le transport ssh n'a pas encore tourné contre un vrai serveur** (au 14/12/2026). Les tests jouent la machine
  distante dans un dossier, avec les mêmes commandes. Le premier essai réel se fera sur une petite machine (`e2-small`,
  quelques centimes l'heure) avant la G4.
