# Questions ouvertes

Arbitrages en attente. Une question bloquante reste ouverte jusqu'à décision explicite de l'utilisateur ; la décision durable devient une [ADR](adr/INDEX.md) ou une mise à jour de l'autorité concernée, qui cite son identifiant. Prochain identifiant libre : Q-007.

| ID | Sujet | Bloquante | Responsable | État |
|---|---|---|---|---|
| Q-005 | Gabarit `livrable.ps1` du socle : %TEMP% | Non | Utilisateur | Ouverte |
| Q-006 | `Install-Xerj.ps1` du socle : %TEMP% | Non | Utilisateur | Ouverte |

## Q-005 - Gabarit livrable.ps1 du socle et %TEMP%

Le gabarit de `_modele-projet` crée son dossier de travail par `GetTempPath`, contraire à la règle `.tmp/`. Le projet l'a corrigé dans la section « ne pas modifier » de `tools/livrable.ps1` ; la prochaine `Sync-Commun` l'écrasera. Question : corriger le gabarit du socle ? Origine : [TASK-024](tasks/TASK-024-migrer-vers-une-installation-portable-commune.md).

## Q-006 - Install-Xerj.ps1 du socle et %TEMP%

`tools/commun/Install-Xerj.ps1` (recopié) utilise `GetTempPath`. Question : corriger la source dans `_modele-projet` ? Origine : [TASK-024](tasks/TASK-024-migrer-vers-une-installation-portable-commune.md).
