# TASK-024 - Migrer vers une installation portable commune

- **Statut :** Terminée
- **Phase :** Hors séquence
- **Priorité :** Normale
- **Dépendances :** synchronisation du socle commun et vérification de son applicabilité.
- **Modèle :** Fort
- **XERJ :** oui
- **Dernière mise à jour :** 2026-12-18
- **Fichiers concernés :** stockage, livrable, installation, tests et documentation de distribution.
- **Objectif :** rendre installation et mises à jour Windows compatibles avec la convention commune et migrer l'installation existante sans perte d'état ni rupture des raccourcis.
- **Travail à réaliser :** inventorier les chemins et données, définir migration et retour arrière, adapter le code et l'emballage, tester sur une copie puis migrer l'installation existante. Préserver data/ et la base SQLite.
- **Critères d'acceptation :**
  - [x] Inventaire des données, paramètres, caches, raccourcis et chemins configurés documenté ; les emplacements explicitement choisis restent utilisables.
  - [x] Livrable et empreinte SHA-256 compatibles avec la convention et l'outil commun ; simulation sans modification de l'installation.
  - [x] Installation neuve et mise à jour sur copie représentative préservent données, réglages et raccourcis ; restauration vérifiée après échec provoqué.
  - [x] Installation existante migrée après sauvegarde vérifiée ; lancement et parcours essentiels vérifiés, résultats consignés.
  - [x] Documentation, index et roadmap à jour ; contrôles prescrits par AGENTS.md exécutés et résultats consignés.
- **Risques :** écrasement de données, chemins codés en dur, application ouverte, paquet incompatible ou raccourci cassé ; sauvegarde, simulation et vérification sur copie avant migration réelle.
- **Tests prévus :** tests de stockage et migration, SHA-256, simulation, installation neuve et mise à jour sur copie, restauration et lancement Windows ; préciser les commandes pendant le cadrage.

## Référence au socle commun

La [TASK-007 du socle](../../../_modele-projet/docs/tasks/TASK-007-stabiliser-l-installation-portable-commune.md) est terminée. Le contrat de référence est le [skill installer-application](../../../_modele-projet/skills/installer-application/SKILL.md), avec [Install-Application.ps1](../../../_modele-projet/outils/Install-Application.ps1). Depuis ../_modele-projet, contrôler la synchronisation avec `pwsh -File outils/Sync-Commun.ps1 -Name Plop-Warframe` ; appliquer avec -Apply après examen des écarts. Vérifier ensuite tools/commun/Install-Application.ps1 et .agents/skills/installer-application/SKILL.md dans ce projet. Une synchronisation peut concerner d’autres éléments communs : examiner ses effets et préserver les modifications existantes.

Pour une cible Windows compatible, utiliser le skill et l’outil synchronisés avec PowerShell 7, un ZIP portable ou EXE autonome et son empreinte SHA-256 ; examiner -WhatIf avant toute installation. Le script ne migre pas automatiquement les données ni les structures incompatibles : inventorier les chemins, prévoir sauvegarde et retour arrière, et tester sur copie. Conserver les procédures propres aux autres plateformes ou formats. La génération d’un livrable et une installation réelle nécessitent chacune une demande explicite ; ne pas les déduire de la présente fiche.

## Exécution

| Lot | Contenu | Fichiers | Préconditions | Contrôles | Modèle/effort | État |
|---|---|---|---|---|---|---|
| 1 | Inventorier chemins, données et installation ; consigner applicabilité, retour arrière (sauvegarde de data/ dans .tmp/) | docs/tasks/TASK-024-migrer-vers-une-installation-portable-commune.md, docs/RELEASE.md | Socle synchronisé | Inventaire et plan relus ; `node tools/commun/Test-Docs.ps1` via le hook | Fort / élevé | Fait |
| 2 | Remplacer %TEMP% par .tmp/ dans tools/livrable.ps1 et tools/Test-Nettoyer-Repo.ps1 ; test de non-régression ; essais de Install-Application.ps1 sur copie dans .tmp/ (-WhatIf, neuve, mise à jour avec data/ préservée, échec provoqué et restauration) avec le zip 0.1.20 existant, sans générer de livrable | tools/livrable.ps1, tools/Test-Nettoyer-Repo.ps1, tests/ ou tools/ (test de non-régression), docs/RELEASE.md | Lot 1 | `node tools/commun/tache.mjs verif` ; essais isolés consignés | Fort / élevé | Fait |
| 3 | Vérification seule de D:/Logiciels/Plop-Warframe : sauvegarde vérifiée de data/, -WhatIf, lancement et parcours essentiels validés par l'utilisateur ; aucune réinstallation ni génération de livrable | fiche TASK-024 (preuves) | Lot 2 ; demande explicite de l'utilisateur pour tout geste sur l'installation | Données intactes, lancement, parcours | Fort / élevé | Fait |

Plan validé le 2026-12-18 : lot 3 en simple vérification ; version 0.1.21 à la clôture.

## Journal des lots

- 2026-12-18, lot 1 (session principale, lot documentaire) : inventaire fait ; chemins de données déjà portables (`data/` à côté de l'exe ou `--data-dir`), aucun accès AppData, installation existante `D:/Logiciels/Plop-Warframe` (0.1.20) déjà au format commun, aucune migration. Écart : `tools/livrable.ps1:64` et `tools/Test-Nettoyer-Repo.ps1:8` utilisent `%TEMP%`. Section « Installation et mise à jour » ajoutée à `docs/RELEASE.md`.
- 2026-12-18, lot 2 (lot-fort) : `%TEMP%` remplacé par `.tmp/` dans `tools/livrable.ps1` et `tools/Test-Nettoyer-Repo.ps1` ; `tools/Test-Tmp.ps1` (non-régression, branché dans `Test-Projet.ps1`) ; essais d'`Install-Application.ps1` sur copie du zip 0.1.20 : -WhatIf, neuve, mise à jour avec `data/` intacte, empreinte altérée refusée, collision dossier refusée. `verif` vert. À corriger dans le socle : `livrable.ps1` (section commune modifiée localement, `Sync-Commun` l'écrasera) et `Install-Xerj.ps1` (GetTempPath).
- 2026-12-18, lot 3 (session principale) : application fermée ; sauvegarde de `D:/Logiciels/Plop-Warframe/data` (87 fichiers) et de l'exe dans `.tmp/sauvegarde-install/`, empreintes SHA-256 identiques ; `Install-Application.ps1 -WhatIf` avec le zip 0.1.20 : 0 fichier à copier ; aucune réinstallation. Lancement et données validés par l'utilisateur.

## Validation et preuves

- 2026-12-18 : contrôle complet réussi (`tache.mjs verif --complet`, 96 s) ; vérification rapide verte au lot 2 ; essais d'installation sur copie (neuve, mise à jour, `-WhatIf`, empreinte altérée, collision) réussis ; sauvegarde de `data/` vérifiée par empreintes ; `-WhatIf` sur l'installation réelle : 0 fichier à copier.
- 2026-12-18 : lancement et données de `D:/Logiciels/Plop-Warframe` validés par l'utilisateur.
- Livrable non généré et installation non modifiée (aucune demande). Restauration vérifiée par l'échec provoqué sur copie (destination inchangée).

## Consommation de tokens

Mesure du 2026-12-18, lue dans les transcripts disponibles pour la branche `task/024-…` (`node tools/commun/tache.mjs tokens 024 --ecrire`). Pour Claude, hors appels faits en dehors de la branche de la tâche. Les tokens relus du cache dominent et coûtent environ dix fois moins que les autres : comparer deux tâches par ce total n'a de sens qu'à taille et modèle comparables.

**Total : 2,4 M tokens**, 35 relevés de consommation, 1 session(s) ; sortie du modèle 0,0 M, cache écrit 0,1 M, cache relu 2,3 M.

| Poste | Relevés | Tokens | Part |
|---|---|---|---|
| Session principale (orchestration, clôture) | 18 | 1,6 M | 65 % |
| Lot 2 (sous-agents) | 17 | 0,8 M | 35 % |

Par modèle : Sonnet 1,6 M (65 %), Opus 0,8 M (35 %).

## Obstacles et reprise

Synchroniser le socle, préciser les chemins et commandes de test propres au projet, puis valider le plan avant migration.