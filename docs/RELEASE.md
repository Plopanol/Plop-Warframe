# Production d'une version

Les règles communes du livrable sont dans le module livrable d'[AGENTS.md](../AGENTS.md) ; ce document n'ajoute que ce qui est propre au projet.

## Version

La version est dans le fichier du champ `Version :` d'AGENTS.md (`Cargo.toml`) ; elle change à la clôture d'une tâche ou d'une correction, jamais à l'emballage. `CHANGELOG.md` est mis à jour dans le même commit.

## Préalables

Contrôle complet vert (il vérifie aussi `NOTICES.md`), arbre de travail propre. `NOTICES.md` (crates Rust embarquées, SQLite, Lua, Slint, attribution CC BY-NC-SA 3.0 du wiki) se régénère par `pwsh -NoProfile -File tools/New-Notices.ps1` après tout changement de `Cargo.lock` ; `tools/livrable.ps1` refuse un fichier périmé.

## Produire le livrable

Sur demande explicite seulement : `pwsh -File tools/livrable.ps1`. Le script construit, archive, écrit l'empreinte, vérifie par `tools/commun/Verify-Livrable.ps1` puis copie dans `livrable/`.

## Cible et contenu

| Cible | Format | Contenu attendu |
|---|---|---|
| `x86_64-pc-windows-msvc` | zip | `plop-warframe.exe`, `.sha256`, `CHANGELOG.md`, `NOTICES.md` |

## Installation et mise à jour

Sur demande explicite seulement, par le skill `installer-application` : `pwsh -File tools/commun/Install-Application.ps1 -Livrable livrable/<zip> -Destination D:/Logiciels/Plop-Warframe`, toujours précédé d'un `-WhatIf`.

- **Applicabilité :** le zip contient l'exécutable à la racine, sans dossier ni donnée ; le script convient tel quel. L'exécutable garde le nom `plop-warframe.exe`, donc les raccourcis restent valides.
- **Données :** `data/` (base `plop-warframe.sqlite3`, dossier `cache/`) vit à côté de l'exécutable, ou à l'emplacement donné par `--data-dir`. Le livrable n'en contient pas et le script ne touche pas aux fichiers absents du paquet. Le code n'écrit ni dans `%APPDATA%` ni dans `%LOCALAPPDATA%` ; aucun raccourci n'est créé par l'application.
- **Aucune migration de structure :** l'installation existante est déjà au format commun.
- **Retour arrière :** avant toute installation réelle, copier `data/` et l'exécutable dans `.tmp/<sauvegarde>/`, comparer les empreintes, puis restaurer en cas d'échec. Application fermée, jamais arrêtée par l'agent.
- **Essais du 2026-12-18 (TASK-024), sur copie du livrable 0.1.20 dans `.tmp/` :** `-WhatIf` ne crée rien ; l'installation neuve dépose exactement le contenu du zip ; la mise à jour remplace l'exécutable et laisse `data/` (base, `cache/`) identique à l'empreinte près.
- **Refus vérifiés le même jour :** une empreinte `.sha256` altérée et un dossier occupant le chemin d'un fichier du paquet sont refusés, destination inchangée et aucun reste dans `.tmp/`.
- **Dossier temporaire :** `tools/livrable.ps1` et les tests travaillent dans `.tmp/` du dépôt ; `tools/Test-Tmp.ps1`, lancé par la vérification rapide, échoue si un script de `tools/` (hors `tools/commun/`) utilise le dossier temporaire du système.
