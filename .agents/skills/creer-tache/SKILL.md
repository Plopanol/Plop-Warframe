---
name: creer-tache
description: Transforme un besoin discuté avec l'utilisateur en fiche TASK-XXX cadrée - doublons, gabarit simple ou étendu, critères observables, lots avec fichiers et modèle, questions ouvertes, index, roadmap et Prochaine tâche par tools/commun/tache.mjs. À utiliser pour créer, ouvrir, rédiger ou cadrer une tâche, ou quand l'utilisateur dit « fais-en une tâche ».
---

# Créer une tâche

L'utilisateur cadre et décide ; l'agent rédige et ne tranche rien à sa place. Les particularités sont dans `AGENTS.md`, qui prévaut sur ce skill. Les commandes `tache.mjs` se lancent depuis la racine du projet.

1. Lire `docs/tasks/INDEX.md`, `docs/BACKLOG.md` et `docs/QUESTIONS.md` : si une fiche ou une idée couvre déjà le besoin, proposer de la compléter plutôt que d'en créer une, parce qu'un doublon disperse le suivi.
2. Lire seulement les autorités que le besoin touche (route de `docs/PROJECT-MEMORY.md`), pour écrire des critères vrais et citer les bons documents.
3. Reformuler à l'utilisateur, en quelques lignes : résultat observable, limites (ce qui est hors périmètre), critères d'acceptation, dépendances. Chaque critère se vérifie par une commande ou un parcours nommé, jamais par « fonctionne bien ». Toute décision manquante devient une question, pas une hypothèse.
4. Choisir le gabarit : simple pour une session ; étendu (profil complet) pour une tâche qui touche plusieurs couches, de nombreux fichiers, une règle métier complexe, un schéma, une migration ou un parcours d'interface. En profil léger, un besoin qui exige des lots se signale : proposer le passage au profil complet.
5. Créer la fiche : `node tools/commun/tache.mjs new "<titre orienté résultat>" [--etendue] [--a-cadrer] [--priorite Haute|Normale|Basse] [--modele Fort|Standard|Léger] [--xerj oui|non] [--dependances 3,5] [--phase "<phase>"]`. `--a-cadrer` dès qu'une question bloque le travail. `--modele` fixe la ligne `Modèle` de la fiche (Standard par défaut), niveau de traitement de l'ensemble de la tâche : Fort pour architecture, bug complexe ou refonte ; Standard pour fonctionnalité, tests ou revue ; Léger pour travail mécanique. Les équivalents par agent (Opus/Sol, Sonnet/Terra, Haiku/Luna) sont dans la table de `orchestrer-tache`, seule source. `--xerj` fixe la ligne `XERJ` (défaut `non`) selon le tri du skill `xerj` : `oui` seulement pour un flux multi-fichiers ou un symbole homonyme, parce que XERJ n'est chargé que pour ces tâches ; dans une fiche découpée en lots, trier chaque lot dans la colonne `XERJ` du tableau des lots, la ligne `XERJ` valant `oui` dès qu'un lot l'est (« ou » des lots, contrôlé par `check_docs.mjs`). Ne jamais attribuer d'identifiant à la main, parce que l'outil tient index et prochain identifiant.
6. Remplir la fiche créée : objectif, travail à réaliser, critères, risques, tests prévus. Pour une fiche étendue, remplir le tableau des lots :
   - un lot est indépendant, réversible, compilable et vérifiable, et finit par un commit ;
   - `Fichiers` liste ce que le lot touche : deux lots aux fichiers disjoints peuvent tourner en parallèle, les autres non ;
   - `Modèle/effort` dimensionne le sous-agent selon le skill `orchestrer-tache` ;
   - les arbitrages requis précèdent les lots ; pas de lot artificiel.
7. Inscrire chaque décision manquante dans `docs/QUESTIONS.md` avec un lien vers la fiche.
8. Profil complet : placer la tâche dans l'ordre de `docs/03-ROADMAP.md` (la roadmap porte l'ordre, jamais les statuts). Si l'ordre est ambigu, demander, parce qu'une priorité inventée égare la session suivante.
9. `node tools/commun/tache.mjs next --write`, puis `pwsh -File tools/commun/Test-Docs.ps1 -Path .` jusqu'à zéro erreur.
10. Commit documentaire `docs(tasks): crée TASK-XXX` sur la branche principale, sans changement étranger.

Rapport : identifiant et lien de la fiche, statut, lots prévus, questions ouvertes, place dans la roadmap, Prochaine tâche.

## Points de variation

Le projet les déclare dans `AGENTS.md`, sans modifier ce skill :

- des critères de découpage plus précis ;
- des champs de fiche propres au projet ;
- un outil de workflow propre qui remplace les étapes 5 et 9.
