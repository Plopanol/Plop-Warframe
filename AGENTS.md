# Instructions des agents — Plop-Warframe

Ce fichier fait foi pour tout le dépôt ; `CLAUDE.md` l'importe et n'ajoute rien.

<!-- commun: socle v12 ; profil complet ; langages rust slint ; modules livrable stockage -->

<!-- socle:debut v12 -->
## Socle commun Plop (v12)

Bloc recopié à l'identique depuis `../_modele-projet/SOCLE-COMMUN.md` ; ne pas le modifier dans un projet, parce que la synchronisation suivante l'écraserait. Une contradiction entre une règle du projet et le socle se tranche une fois, par l'utilisateur, jamais par l'agent : l'inscrire dans `docs/QUESTIONS.md`.

### Organisation

- Ranger chaque contenu à son étage : `AGENTS.md` pour les invariants et les renvois, les skills (`.agents/skills/`) pour les procédures, `docs/` pour la connaissance, parce qu'une procédure placée dans `AGENTS.md` est relue à chaque session sans servir.
- Tenir `AGENTS.md` sous 100 lignes hors blocs communs. Écrire une règle « faire X, parce que Y », sans historique ni mesure (datés, ils vont dans l'ADR ou le coffre) ; renvoyer à l'ADR plutôt que la recopier ; ne pas écrire en prose ce qu'un outil vérifie ; réserver l'emphase aux vrais interdits ; avant d'ajouter une règle, chercher laquelle retirer (relecture trimestrielle, skill `maintenir-docs`), parce que les règles s'accumulent sans se périmer seules.
- Une section dont le titre finit par « (Codex uniquement) » ou « (Claude uniquement) » ne s'applique qu'à cet outil, parce que le même `AGENTS.md` sert aux deux.
- La ligne sous le titre d'`AGENTS.md`, par exemple `<!-- commun: socle v12 ; profil complet ; langages rust slint ; modules livrable stockage -->`, déclare les blocs communs ; `Sync-Commun.ps1` les recopie avec `CLAUDE.md`, les skills, la configuration et les outils communs (`tools/commun/`). Ne modifier à la main ni un bloc balisé ni un fichier recopié, parce que la copie suivante l'écraserait. Le profil, `léger` ou `complet`, s'y déclare ; son module fixe ce qui distingue les deux.
- `## Projet` contient `Version : <fichier>`, source unique de la version, chemin relatif en code span, ou `Version : aucune` suivi de la raison pour un projet sans version de dépôt, parce que les outils de suivi lisent la version dans ce fichier (contrôlé par `check_docs.mjs`) ; et `Agent principal : Claude` ou `Codex`, parce qu'un projet suivi par un seul agent garde une mémoire et des habitudes cohérentes ; l'autre agent n'intervient qu'en relecture ou en secours, jamais en écriture sur la même tâche.

### Lecture et autorités

- Partir de `docs/PROJECT-MEMORY.md`, carte non normative qui porte les routes de lecture, puis lire seulement les index et fiches liés au travail, parce que charger toute la documentation coûte sans éclairer.
- Chaque information a une seule autorité : la modifier là, avec ce qui l'affiche, dans le même changement que le code, et y renvoyer ailleurs, parce que deux copies divergent. Si la mémoire contredit une autorité, l'autorité prévaut.
- Une ADR acceptée fait foi. Le cadrage initial est historique ; ses solutions ne sont pas des décisions. `docs/archive/` ne se lit que sur renvoi explicite.
- La section `## Autorités propres` d'`AGENTS.md` n'ajoute que ses lignes à celles-ci :

| Sujet | Autorité |
|---|---|
| Orientation, état courant, routes de lecture | `docs/PROJECT-MEMORY.md`, non normatif |
| Statuts et critères des tâches | `docs/tasks/INDEX.md` puis la fiche TASK |
| Anomalies | `docs/bugs/INDEX.md`, `docs/bugs/WORKFLOW.md` puis la fiche BUG |
| Décisions acceptées | `docs/adr/INDEX.md` puis la fiche ADR |
| Arbitrages ouverts | `docs/QUESTIONS.md` |
| Écarts assumés | `docs/DETTE.md` |
| Idées hors périmètre | `docs/BACKLOG.md` |
| Version | fichier du champ `Version :` de `## Projet` |
| Leçons transverses | `../_memoire/INDEX.md` |
| Documents historiques | `docs/archive/INDEX.md`, sur renvoi uniquement |

### Décisions, questions et dette

- Ne jamais transformer une hypothèse en décision : ouvrir une question dans `docs/QUESTIONS.md`, attendre l'arbitrage de l'utilisateur pour l'implémentation qui en dépend et poursuivre les travaux indépendants, parce qu'une décision implicite se découvre trop tard.
- Ne pas rediscuter une ADR acceptée sans information nouvelle ou blocage démontré. Réserver une nouvelle ADR aux choix durables et structurants, titre de 8 mots au plus, parce qu'un registre de micro-décisions ne se lit plus.
- Inscrire un défaut conservé volontairement dans `docs/DETTE.md` et une idée hors périmètre dans `docs/BACKLOG.md`, sans l'implémenter d'office ; une étape refaite à la main au moins deux fois y entre comme idée d'outil (`outil :`), parce qu'un script la fera mieux et moins cher.
- Garder `docs/QUESTIONS.md`, `docs/DETTE.md`, `docs/BACKLOG.md` et `docs/bugs/WORKFLOW.md` présents, même vides, parce que l'agent doit toujours savoir où écrire.

### Tâches et anomalies

- Trier chaque demande avant d'agir, parce que la procédure doit coûter moins que le travail. L'utilisateur peut imposer le niveau ; une demande qui nomme une TASK ou un BUG suit sa fiche ; une demande qui franchit en cours de route un critère du niveau supérieur s'arrête et propose le passage.

| Niveau | Exemples | Critères | Procédure |
|---|---|---|---|
| Micro | Libellé, bouton, petit correctif | 1 à 3 fichiers, une couche, rien de durable | `commitologie-legere`, sans plan |
| Standard | Petite fonctionnalité, écran simple | Jusqu'à 8 fichiers environ, approche évidente | `commitologie-legere`, plan validé d'abord |
| Lourd | Refonte d'interface, changement de framework, migration | Plusieurs couches, schéma, décision durable ou irréversible | `creer-tache`, `demarrer-tache`, `orchestrer-tache`, `cloturer-tache` |

- La commitologie légère dispense de fiche, de branche dédiée et d'incrément de version ; un défaut à confirmer, à suivre ou grave passe par `signaler-bug`.
- Un travail : `docs/tasks/TASK-XXX-description.md` ; une anomalie : `docs/bugs/BUG-XXX-description.md` ; une décision : `docs/adr/ADR-XXX-description.md` ; chacune avec sa ligne dans l'`INDEX.md` de son dossier. Identifiants à trois chiffres, séquentiels, jamais réutilisés ; ne renommer ni déplacer aucune fiche, parce que liens et historique Git en dépendent.
- La fiche fait foi pour le statut ; l'index l'affiche et liste en tête les statuts autorisés, que `check_docs.mjs` contrôle.
- `À valider` signifie implémenté, en attente de la validation décrite dans la fiche. `Terminée` et `Clos` exigent tous les critères satisfaits et une preuve datée dans la fiche ; `Corrigé à vérifier` n'est jamais `Clos`. Un défaut conservé passe à `Clos` avec un lien vers son entrée de `docs/DETTE.md`.
- Priorité d'une TASK : Haute, Normale, Basse. Modèle d'une TASK (ligne facultative) : Fort, Standard, Léger, niveaux de `orchestrer-tache`. Gravité d'un BUG : Bloquante, Majeure, Normale, Mineure.
- Créer, démarrer, orchestrer et clôturer une tâche par les skills `creer-tache`, `demarrer-tache`, `orchestrer-tache` et `cloturer-tache`, qui confient identifiant, index, statuts, `Prochaine tâche`, version et `CHANGELOG.md` à `tools/commun/tache.mjs`, parce qu'une mise à jour à la main oublie un document dérivé. Aucun `JOURNAL.md` : la fiche et Git portent l'historique. À la clôture, consigner la consommation de la tâche par `node tools/commun/tache.mjs tokens <id> --ecrire` (total, session principale, lots et modèles si disponibles ; Claude et Codex selon les métadonnées disponibles, « non mesurée » sinon), parce qu'on ne règle pas le dimensionnement des lots sans connaître ce qu'ils coûtent.
- Laisser `tache.mjs` écrire les marqueurs de suivi (`Niveau`, `Démarrée le`, `Clôturée le`, `Réouvertures`, `Passages à valider` des fiches, trailers `Niveau` et `Tokens-hors-tache` des commits légers, `.verif/historique.jsonl`), sans les écrire ni les compléter à la main : `start --niveau` selon le tri, `start --reouvrir` pour reprendre une tâche À valider ou Terminée, `leger --niveau Micro|Standard`, parce que les statistiques de suivi les lisent et qu'une valeur devinée les fausse. Formats : section « Marqueurs de suivi » du README de `_modele-projet`.

### Session de travail

- Ouvrir la session par `node tools/commun/tache.mjs status` (Claude : déjà injecté par le hook de démarrage, ne pas le relancer) et préserver les changements qui ne viennent pas de l'agent, parce qu'ils appartiennent à l'utilisateur.
- Se limiter à la tâche autorisée et à une tranche vérifiable, sans étendre le périmètre ; faire valider une approche non triviale par le mode plan, parce qu'un plan validé évite de défaire du travail.
- Ne toucher `docs/PROJECT-MEMORY.md` que si une route de lecture change, parce que c'est une carte, pas un journal.
- Séparer contrôles réussis, échoués et non exécutés ; ne jamais déclarer terminé ce qui reste à valider.
- Valider manuellement ce qui touche un écran ou un comportement visible : construire, puis demander le test à l'utilisateur en listant écrans, actions et résultats attendus, parce que les tests d'UI automatisés sont fragiles.
- Déléguer à des sous-agents uniquement selon le skill `orchestrer-tache`, donc jamais en Micro ou Standard, parce qu'un sous-agent repart à froid et que son brief et son exploration coûtent plus qu'un petit travail.
- Lancer une tâche dont la fiche porte `XERJ : oui` par `tools/commun/Xerj-Agent.ps1`, le tag étant posé par le skill `xerj`, parce qu'un MCP ne se charge pas en cours de session et que XERJ alourdit chaque tour s'il n'aide pas la tâche ; dans une tâche orchestrée, seuls l'orchestrateur et l'agent `explorateur-xerj` appellent XERJ, avant les lots marqués `oui`.
- Une demande ou une tâche par session, puis `/clear` (Claude) ou une nouvelle session (Codex), parce que chaque appel relit tout le contexte accumulé.
- Lancer les contrôles par `node tools/commun/tache.mjs verif [--complet]`, qui journalise dans `.verif/` et n'affiche qu'un résumé ou la fin d'un échec, plutôt que la commande brute, parce qu'une sortie de build reste dans le contexte et se relit à chaque appel.

### Mémoire commune (coffre)

- Le coffre est le dépôt frère `../_memoire/`, consulté par ce chemin relatif depuis la racine du projet ; c'est la seule exception au principe « recopié, jamais importé ».
- Avant un travail de toolchain, de build, de langage, de livrable ou d'outillage agent, chercher les fiches utiles (`node ../_memoire/outils/index.mjs --cherche <mots>`, sinon `../_memoire/INDEX.md`) et ne lire qu'elles, parce que leurs pièges y sont déjà résolus.
- Consigner dans le coffre, par le skill `capitaliser-lecon`, un blocage qui empêche de poursuivre ou de valider, même non résolu, et toute leçon utile à un autre projet ; une leçon propre au projet reste dans le projet (ADR, DETTE, BUG, PROJECT-MEMORY).
- Le coffre fait foi ; la mémoire automatique de Claude ne garde que des pointeurs, parce qu'elle échappe aux autres outils et aux autres projets.

### Git et version

- Hors commitologie légère, travailler sur une branche `task/XXX-description` ou `bug/XXX-description`, fusionnée localement dans la branche principale après les contrôles, parce que la branche principale doit rester saine.
- Un commit par tâche ou correction (un par lot pour une tâche découpée), sans changement non lié, parce qu'un commit ciblé se relit et se défait seul.
- Conventional Commits : `type(portée): sujet` en français, à l'impératif, sans point final ; le corps référence la TASK ou le BUG.
- Ni push ni réécriture d'historique publié sans demande explicite.
- SemVer : la clôture de toute tâche ou correction qui touche le code incrémente le correctif et complète `CHANGELOG.md` dans le même commit, en y rattachant les lignes `Non publié` des commits légers, parce que chaque état doit rester identifiable.

### Code

- Identifiants et commentaires de code en anglais ; documentation, interface et commits en français.
- Commenter le pourquoi, jamais le quoi ; une doc-comment courte est admise sur une API publique.
- Textes visibles en français, issus d'un catalogue ou des données, jamais concaténés, parce qu'une phrase assemblée casse la grammaire.
- Formatage et lint officiels du langage, zéro avertissement, appliqués par le hook pre-commit commun.
- Ne pas arrêter le programme sur une erreur récupérable ; erreurs typées avec contexte, jamais avalées, journalisées par un logger, parce qu'une erreur muette se diagnostique trop tard.
- Injecter temps, hasard, identifiants et I/O dans le code métier et le garder indépendant de l'UI et des API externes, parce qu'il doit se tester seul et de façon déterministe.
- Tout correctif reçoit un test de non-régression, parce qu'un défaut corrigé sans test revient.
- Justifier toute nouvelle dépendance (besoin, licence, maintenance) dans le commit ou l'ADR ; versionner le verrou ; épingler la version exacte des frameworks UI ; aucune dépendance pour une étape future, parce que chaque dépendance est une dette.

### Environnement et contrôles

- Fournir `tools/lancer-dev.ps1` adapté au projet pour construire et lancer son environnement de développement, parce qu’un point d’entrée commun permet son lancement depuis les outils.

- Tous les projets sont sous Windows : scripts en PowerShell 7 (`pwsh`), outils documentaires communs en Node (`.mjs`), prérequis.
- N'écrire aucun fichier dans `%TEMP%`, `%APPDATA%` ou `%LOCALAPPDATA%` (tests, fixtures, profils de navigateur, journaux, scripts et sorties ponctuels des agents, au lieu du scratchpad ou de `/tmp`) : utiliser `.tmp/` à la racine du dépôt, ignoré par le `.gitignore` commun, un sous-dossier par test supprimé en fin de test, parce que ce qui est écrit hors du dépôt n'est jamais nettoyé et s'accumule.
- Ranger les outils du projet dans `tools/` ; les outils communs sont dans `tools/commun/`, appelés par ce chemin relatif, jamais par chemin absolu, parce que le hook pre-commit et le bac à sable de Codex doivent pouvoir les lancer.
- `## Commandes et contrôles` d'`AGENTS.md` est la seule autorité de la vérification rapide (moins de 2 minutes, avant chaque commit) et du contrôle complet (une fois par tâche, avant fusion) ; `docs/06-CONVENTIONS.md` ne garde que les autres commandes. Un commit purement documentaire est dispensé de la vérification rapide ; le hook contrôle tout de même la documentation.

### Communication

- Répondre de façon concise, sans politesse ni préambule ; après une modification, rendre compte du résultat, des fichiers touchés et des contrôles passés, échoués et non exécutés, en signalant hypothèses et blocages, parce que l'utilisateur décide sur ce compte rendu.
<!-- socle:fin -->

<!-- profil-complet:debut v8 -->
## Profil complet (commun)

Pour un projet à plusieurs phases, couches ou domaines.

- Documents numérotés : `docs/01-PRODUIT.md` pour une application ou `docs/01-GDD.md` pour un jeu, `02-ARCHITECTURE.md`, `03-ROADMAP.md`, `06-CONVENTIONS.md` ; au besoin `04-REGLES-<domaine>.md` et un document `05` pour les schémas de données ; `04-BALANCE.md` est réservé aux jeux. Un nom fixe permet à l'agent et aux outils de trouver le document sans le chercher.
- Lignes d'autorités ajoutées à celles du socle :

| Sujet | Autorité |
|---|---|
| But, utilisateurs, périmètre, critères de succès | `docs/01-PRODUIT.md` ou `docs/01-GDD.md` |
| Composants, données, contraintes techniques | `docs/02-ARCHITECTURE.md` |
| Ordre des phases et prochaine tâche | `docs/03-ROADMAP.md` |
| Style, tests, autres commandes, définition de « terminé » | `docs/06-CONVENTIONS.md` |

- La roadmap porte l'ordre, jamais les statuts ; sa section `Prochaine tâche` contient un seul lien vers la prochaine tâche exécutable, ou uniquement « Aucune tâche planifiée. », parce qu'un seul point d'entrée évite d'hésiter.
- Découper en lots (gabarit étendu) une tâche qui touche plusieurs couches, de nombreux fichiers, une règle métier complexe, un schéma ou une migration, ou un parcours d'interface ; chaque lot est indépendant, réversible, compilable et vérifiable, et les arbitrages requis précèdent les lots. Pas de lot artificiel pour une petite tâche, parce qu'il coûte une session sans rien isoler.
<!-- profil-complet:fin -->

<!-- langage-rust:debut v8 -->
## Rust (commun)

- Épingler la toolchain par `rust-toolchain.toml`, parce que formateur et lints changent d'une version à l'autre.
- Contrôles : `cargo fmt --check` ; `cargo clippy --all-targets -- -D warnings` ; `cargo test`.
- Formatage : `rustfmt.toml` de la configuration commune. Lints : `[workspace.lints]` de `Cargo.toml` (extrait `config/langages/rust/_workspace-lints.toml` de `_modele-projet`, collé à la création du projet et contrôlé par `Sync-Commun.ps1`) et `clippy.toml` recopié font foi (`unsafe_code = "deny"` ; `unwrap`, `expect`, `panic`, `todo`, `dbg` et conversions numériques non vérifiées refusés hors tests) ; ne pas les assouplir localement sans ADR, parce que la configuration est la règle.
- Retourner des `Result` avec des types d'erreur dédiés, parce que l'appelant doit pouvoir distinguer les cas.
- Contrôler les licences des dépendances par `cargo deny check licenses` (`deny.toml`).
- Nommage Rust standard, vérifié par les lints du compilateur.
<!-- langage-rust:fin -->

<!-- langage-slint:debut v8 -->
## Slint (commun)

- Épingler la même version exacte (`=x.y.z`) pour `slint` et `slint-build`, parce qu'un écart casse la compilation des `.slint`.
- Formater les `.slint` avec `slint-lsp format` de la même version.
- Aucune logique métier ni I/O dans un `.slint` : l'interface expose des propriétés et des callbacks traités en Rust, parce que le métier doit se tester sans interface.
- Donner un `accessible-id` à chaque contrôle interactif, parce que la validation manuelle et l'accessibilité le désignent par ce nom.
- Réserver le thread UI à la boucle Slint : le travail long s'exécute ailleurs et revient par `slint::invoke_from_event_loop`, parce qu'un appel bloquant fige la fenêtre.
<!-- langage-slint:fin -->

<!-- livrable:debut v8 -->
## Livrable (commun)

- Produire un livrable uniquement sur demande explicite de l'utilisateur, jamais à la clôture d'une tâche (skill `generer-livrable`). La demande atteste la stabilité : ne pas relancer les contrôles applicatifs, sauf mention contraire du projet.
- Point d'entrée unique `tools/livrable.ps1` : construction release, conditionnement, empreinte, vérification et copie ; il délègue à l'outil propre du projet, parce qu'une seule commande se documente et se rejoue.
- Dossier `livrable/` à la racine, ignoré par Git, jamais purgé automatiquement ; `livrable/data/` est conservé, parce qu'il peut contenir des données de l'utilisateur.
- Nom `<projet>-<version>-<cible>.<ext>`, accompagné de son empreinte `<projet>-<version>-<cible>.<ext>.sha256`.
- Contenu minimal : binaire ou archive, `.sha256`, `CHANGELOG.md`, et les notices de licences si des dépendances tierces sont embarquées. Jamais de données utilisateur dans le paquet.
- Lire la version depuis la source unique (`Version :` de `## Projet`) ; le livrable ne la modifie jamais, parce que la version change à la clôture d'une tâche ou d'une correction, pas à l'emballage.
- Projet sans exécutable : zip des sources, ou « Aucun livrable » dans `## Livrable`.
<!-- livrable:fin -->

<!-- stockage:debut v8 -->
## Stockage de l'application (commun)

- Ancrer tous les chemins d'écriture fixés par l'application, y compris ses valeurs par défaut et celles de ses bibliothèques, dans son dossier d'installation ou ses sous-dossiers : configuration, journaux, données, caches, sauvegardes et fichiers temporaires, parce qu'un livrable doit pouvoir être déplacé, sauvegardé ou supprimé avec son état.
- Aucun chemin fixé ou utilisé par défaut ne pointe vers `%APPDATA%`, `%LOCALAPPDATA%`, `%USER%`, `%USERPROFILE%` ou ailleurs hors du dossier de l'application ; un emplacement externe n'est admis que s'il est choisi explicitement par l'utilisateur (configuration, interface, arguments de lancement).
- Les raccourcis `.lnk` créés dans le dossier Démarrage de Windows à la demande de l'utilisateur sont admis, parce qu'ils utilisent le mécanisme de lancement prévu par Windows.
<!-- stockage:fin -->

## Projet

- Stack et cibles : Rust (édition 2024, crate binaire unique), Slint, rusqlite (`bundled`), mlua (Lua 5.4 embarqué), reqwest ; Windows et Linux ; voir docs/02-ARCHITECTURE.md.
- Version : `Cargo.toml`.
- Agent principal : Claude ; l'autre agent seulement en relecture ou en secours ([ADR-031](../_modele-projet/docs/adr/ADR-031-un-agent-principal-par-projet.md)).
- État : développement ; détail dans docs/PROJECT-MEMORY.md.

## Autorités propres

| Sujet | Autorité |
|---|---|
| Sources du wiki, mapping, rotations, rareté | docs/04-REGLES-DROPS.md |
| Base SQLite, migrations, dossier de données | docs/05-DATA-SCHEMAS.md |
| Historique des versions | `CHANGELOG.md` (racine) |
| Cadrage initial (historique) | docs/archive/INDEX.md, sur renvoi uniquement |

## Commandes et contrôles

Seule autorité de ces deux commandes ; le hook pre-commit commun lance en plus Test-Docs.

- Vérification rapide (moins de 2 minutes à cache Cargo chaud, avant chaque commit) : `pwsh -NoProfile -File tools/Test-Projet.ps1` (fmt, Clippy, tests verrouillés).
- Contrôle complet (une fois par tâche, avant fusion) : `pwsh -NoProfile -File tools/Test-Projet.ps1 -Complet` (vérification rapide, construction release, licences, NOTICES.md à jour, Test-Docs), puis, si l'écran est touché, la validation manuelle du socle.

Autres commandes (lancement, construction, outils) : docs/06-CONVENTIONS.md.

## Livrable

Windows x64, archive zip de l'exécutable ; commande `pwsh -File tools/livrable.ps1`. Préalables et contenu : docs/RELEASE.md.

## Règles propres au projet

<!-- commun-ecart: .agents/skills/nettoyer-repo/SKILL.md — nettoyage adapté aux outils de compilation du projet -->

- Nettoyage local : `tools/Nettoyer-Repo.ps1` inventorie `target/` et ne le supprime qu'avec `-Execute` ; `-ConserverCacheRust` le préserve. Procédure : skill `nettoyer-repo`.

- Lire les données du wiki en exécutant ses modules Lua dans un interpréteur embarqué, jamais par analyse du HTML rendu, parce que la page `Drop_Tables` ne contient pas les tables ([ADR-001](docs/adr/ADR-001-modules-lua-wiki-source-donnees.md)) ; seul le contenu des reliques vient des tables officielles de DE ([ADR-002](docs/adr/ADR-002-tables-de-pour-reliques.md)) et leur statut vaulted de `@wfcd/items` ([ADR-003](docs/adr/ADR-003-statut-vaulted-wfcd.md)).
- Faire passer toute source de données par le trait `DropSource`, parce que la source peut changer (tables officielles de DE).
- Réserver le réseau à une action explicite de l'utilisateur et tester sur `tests/fixtures/`, parce que les tests doivent rester hors ligne et déterministes.
- En développement, importer par `--import-cache` depuis `data/` du dépôt et ne lancer `--import` (téléchargement) que sur demande de l'utilisateur, parce qu'il faut ménager le wiki ([TASK-009](docs/tasks/TASK-009-donnees-de-developpement.md)).
