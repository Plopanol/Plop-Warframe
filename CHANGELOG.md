# Changelog

Format : une section `## vX.Y.Z` par version, la plus récente en tête.

## v0.1.21

- TASK-024 : Migrer vers une installation portable commune

## v0.1.20

- Onglet « Personnage » : plafond de niveau des ennemis conservé localement, appliqué par chevauchement aux spots des recettes (TASK-023).
- Onglet « Recettes » : catalogue du wiki et saisie manuelle, calcul des besoins de toutes les sous-recettes avec ressources regroupées, schémas et crédits séparés, spots filtrés par niveau et type de mission ; recettes locales conservées aux réimports (TASK-023).
- Le tableau « Ressources et pièces » remplit l'espace disponible et suit le redimensionnement de la fenêtre (BUG-002).

## v0.1.19

- Outillage : nettoyage local des sorties Rust avec inventaire par défaut, option de conservation du cache et refus des fichiers suivis, liens et dépôts imbriqués ; données et livrables préservés (TASK-022).

## v0.1.18

- Onglet « Items » : URL HTTP/HTTPS cliquables dans les valeurs et traductions ; lien `wikiaUrl` à côté du nom dans le titre du détail, ouvert dans le navigateur par défaut (TASK-021).

## v0.1.17

- Recherche Mission : les récompenses des coffres Orokin, dont Blind Rage à 4,17 %, apparaissent sur les cinq missions compatibles de Deimos, avec la mention « Coffre Orokin (clé Dragon) » ; correction commune à tous les objets de cette table (BUG-001).

## v0.1.16

- Onglet « Carte stellaire » : nœuds de la carte (planète, nœud, type de mission, faction, niveaux, Secteur sombre), filtrés par type, planète, faction, niveau min–max (chevauchement) et Secteurs sombres ; jonctions, relais, hubs, Conclave et missions spéciales exclus ; tableau triable.

## v0.1.15

- Onglet « Items » : recherche des items du jeu par catégorie et par nom (anglais ou français, sans casse ni accent), puis, à la sélection, toutes leurs informations en tableau Champ / Valeur / Français.
- La mise à jour télécharge les 26 fichiers d'items de `@wfcd/items` et leur traduction française, conservés dans `cache/wfcd/` ; un fichier en échec donne un avertissement ; `Relics.json` n'est plus téléchargé deux fois ; base au schéma 5.

## v0.1.14

- Onglet « Reliques » : colonne « Vaulted » (relique non disponible) d'après la liste des reliques de `@wfcd/items`, à côté de « En mission » ; filtres Toutes, Oui, Non sur les deux colonnes.
- La mise à jour télécharge aussi `Relics.json` de WFCD, conservé dans le cache ; base au schéma 4.

## v0.1.13

- Onglet « Reliques » : choix d'une Warframe par autocomplétion, puis pour chaque pièce Prime les reliques qui la donnent, chances Intacte, Exceptionnelle, Impeccable et Éclatante, et présence dans les missions ; tableau triable.
- Contenu des reliques lu dans les tables de drop officielles de DE (`warframe.com/droptables`), téléchargées avec les modules du wiki et conservées dans le cache ; base au schéma 3.
- Messages d'erreur réseau neutres (« le serveur »), communs au wiki et aux tables DE.

## v0.1.12

- Recherche Mission : colonne « Secteur sombre » et filtre « Secteurs sombres » (Inclus, Exclus, Uniquement) ; les bonus de Secteur sombre ne modifient pas les chances de rotation.

## v0.1.11

- Icône en forme de coffre de loot pour la fenêtre, la barre des tâches et l'exécutable Windows.

## v0.1.10

- Apparence du wiki Warframe : thème sombre (fond bleu-gris, accent bleu clair), bandeau de titre, polices Roboto et Quantico intégrées ; licences OFL des polices dans `NOTICES.md`.

## v0.1.9

- Recherche Mission et Recherche Spot : liste « Type » (Mods, Schémas, Ressources, Arcanes, Reliques…) qui filtre les suggestions d'objets ; champ vide et type choisi : tous les objets du type. Les suggestions affichent le type en français.

## v0.1.8

- Messages d'erreur expliqués en français : base occupée, droits, disque plein, fichier endommagé, base plus récente que l'application ; wiki injoignable, délai dépassé, réponses HTTP 404, 429 et 5xx.
- Onglet « À propos » : version, attribution CC BY-NC-SA 3.0 des données du wiki, attribution Slint.
- `NOTICES.md` (licences des bibliothèques embarquées, SQLite, Lua) généré par `tools/New-Notices.ps1` et livré dans l'archive ; `README.md` ; `tools/livrable.ps1` opérationnel.

## v0.1.7

- Onglet « Recherche » renommé « Recherche Mission ».
- Onglet « Recherche Spot » : pour des objets choisis, ennemis au meilleur taux par kill, puis nœuds où ils apparaissent (faction, planète, tileset du wiki), filtres type de mission et planète, clic sur un ennemi pour voir ses nœuds ; ressources de région estimées à parts égales entre les ressources de la planète.
- Import des drops des ennemis, des ressources de région et des 12 modules `Module:Enemies/data/<faction>` ; base en version 2.

## v0.1.6

- Onglet Recherche : type de mission traduit, autocomplétion des objets et sélection en puces supprimables, filtres de rotation (A, B, C) et de missions spéciales, modes « Par objet » et « Combiné », tableau triable par colonne avec pool, chance, rareté et chance AABC ; message invitant à importer si la base est vide ; sélection conservée après un import.

## v0.1.5

- Sous Windows, l'exécutable release s'ouvre sans console ; la ligne de commande (`--import`, `--import-cache`, `--stats`) s'utilise avec une construction debug.

## v0.1.4

- Fenêtre Slint à deux onglets ; onglet Données : base, volumes, dernier import (statut, dates, source, révision), boutons « Mettre à jour depuis le wiki » et « Réimporter depuis le cache », barre de progression et journal ; import en arrière-plan, fenêtre réactive.
- Sans commande, l'exécutable ouvre la fenêtre ; `--import`, `--import-cache` et `--stats` restent disponibles.

## v0.1.3

- Requêtes de recherche dans la base : autocomplétion d'objets « contient » insensible à la casse et aux accents, liste des types de mission, recherche par objet et combinée (somme des chances par nœud et rotation) avec chance par cycle AABC des missions sans fin, filtres de type de mission, de rotation et de missions spéciales.

## v0.1.2

- En construction de développement, le dossier de données par défaut est `data/` à la racine du dépôt (ignoré par Git, conservé par `cargo clean`), pour réimporter depuis le cache sans rappeler le wiki.

## v0.1.1

- Base SQLite (schéma v1, migrations par `PRAGMA user_version`) dans `data/` à côté de l'exécutable ou dans `--data-dir`.
- Import idempotent en une transaction, historique `import_run`, échec annulé sans perte.
- Téléchargement des modules du wiki (User-Agent explicite, délais, pause entre requêtes) et cache disque avec date et `Last-Modified`.
- Ligne de commande `--import`, `--import-cache`, `--stats` ; `--parse` retiré.

## v0.1.0

- Parseur des modules `Module:DropTables/data` et `Module:Missions/data` du wiki Warframe, exécutés dans un Lua 5.4 embarqué restreint (sans `io`, `os`, `package`, `debug`) : nœuds, tables de drop, sens des pools (rotation, cache, étape, pool unique), rareté calculée, missions spéciales, avertissements d'import.
- Commande temporaire `plop-warframe --parse <DropTables_data.lua> <Missions_data.lua>`.
