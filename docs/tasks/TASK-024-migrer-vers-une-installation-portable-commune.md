# TASK-024 - Migrer vers une installation portable commune

- **Statut :** À faire
- **Phase :** Hors séquence
- **Priorité :** Normale
- **Dépendances :** stabilisation de l'outil et de la convention d'installation communs.
- **Modèle :** Fort
- **XERJ :** oui
- **Dernière mise à jour :** 2026-12-16
- **Fichiers concernés :** stockage, livrable, installation, tests et documentation de distribution.
- **Objectif :** rendre installation et mises à jour Windows compatibles avec la convention commune et migrer l'installation existante sans perte d'état ni rupture des raccourcis.
- **Travail à réaliser :** inventorier les chemins et données, définir migration et retour arrière, adapter le code et l'emballage, tester sur une copie puis migrer l'installation existante. Préserver data/ et la base SQLite.
- **Critères d'acceptation :**
  - [ ] Inventaire des données, paramètres, caches, raccourcis et chemins configurés documenté ; les emplacements explicitement choisis restent utilisables.
  - [ ] Livrable et empreinte SHA-256 compatibles avec la convention et l'outil commun ; simulation sans modification de l'installation.
  - [ ] Installation neuve et mise à jour sur copie représentative préservent données, réglages et raccourcis ; restauration vérifiée après échec provoqué.
  - [ ] Installation existante migrée après sauvegarde vérifiée ; lancement et parcours essentiels vérifiés, résultats consignés.
  - [ ] Documentation, index et roadmap à jour ; contrôles prescrits par AGENTS.md exécutés et résultats consignés.
- **Risques :** écrasement de données, chemins codés en dur, application ouverte, paquet incompatible ou raccourci cassé ; sauvegarde, simulation et vérification sur copie avant migration réelle.
- **Tests prévus :** tests de stockage et migration, SHA-256, simulation, installation neuve et mise à jour sur copie, restauration et lancement Windows ; préciser les commandes pendant le cadrage.

## Exécution

| Lot | Contenu | Préconditions | Contrôles | État |
|---|---|---|---|---|
| 1 | Inventorier stockage et installation ; définir migration et restauration | Contrat commun disponible | Inventaire et plan vérifiés | À faire |
| 2 | Adapter livrable, stockage et tests | Lot 1 | Tests du projet et installation sur copie | À faire |
| 3 | Migrer l'installation et documenter les preuves | Lot 2 ; sauvegarde vérifiée | Simulation, restauration, lancement et données | À faire |

## Journal des lots

Aucun lot exécuté.

## Validation et preuves

Non exécutée.

## Obstacles et reprise

Stabiliser le contrat commun et préciser chemins et commandes de test propres au projet avant migration.