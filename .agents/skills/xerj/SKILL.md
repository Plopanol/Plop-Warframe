---
name: xerj
description: Décide le tag XERJ d'une tâche (oui seulement pour tracer un flux multi-fichiers ou localiser un symbole homonyme) et règle l'usage des outils xerj_search et xerj_def quand ils sont chargés. À utiliser en créant ou en analysant une TASK, pour poser ou revoir la ligne XERJ, ou quand les outils xerj_* sont disponibles dans la session.
---

# XERJ : trier puis utiliser

XERJ est un index de code lexical local (`../_outils/xerj/`). Il n'est chargé que pour une tâche taguée `XERJ : oui`, par `tools/commun/Xerj-Agent.ps1` : un MCP ne se charge pas en cours de session et ses définitions alourdissent chaque tour d'environ 8 000 tokens, donc la décision se prend avant le lancement. Décision et mesures : ADR-032 de `_modele-projet` et fiche `xerj-code-search-tag-par-tache` du coffre (`../_memoire/`).

## Poser le tag (analyse ou création de la tâche)

Poser `oui` seulement si la tâche demande de :

- tracer un flux à travers plusieurs fichiers (par exemple « de l'événement au rapport ») ;
- localiser un symbole dont plusieurs définitions homonymes existent.

Poser `non` pour tout le reste : appelants et impact d'un symbole nommé, architecture ou documentation d'un module, fichier déjà connu, bug localisé, recherche par concept. Sur ces tâches Grep suffit et XERJ a coûté de +2 % à +48 %. En cas de doute, `non` : un faux `oui` coûte plus qu'un faux `non`.

Tâche découpée en lots : trier chaque lot selon les mêmes critères dans la colonne `XERJ` du tableau des lots ; la ligne `XERJ` de la fiche vaut `oui` dès qu'un lot l'est, parce que `Xerj-Agent.ps1` ne lit que cette ligne pour charger XERJ dans la session d'orchestration (`check_docs.mjs` signale l'écart).

Commande : `node tools/commun/tache.mjs xerj <id> oui "<raison en une phrase>"` ; à la création, `tache.mjs new … --xerj oui`. Le tag est un contrôle de workflow, pas une décision de conception : il ne se discute pas avec l'utilisateur sauf cas limite.

## Utiliser les outils (session lancée avec XERJ)

1. Passer `prefix` (nom du dossier du projet en minuscules, par exemple `plop-idle`) à chaque appel, parce que le préfixe par défaut `ax` ne trouve rien.
2. Flux ou concept : `xerj_search` avec les mots de la question ; symbole nommé : `xerj_def`. Un ou deux appels suffisent pour le premier passage.
3. Lire ensuite avec `Read` seulement les passages utiles. XERJ n'a pas de graphe d'appels : pour « qui appelle X », finir par `Grep`.
4. Index daté du lancement : tout fichier modifié pendant la session se relit avec `Read`, qui fait foi.
5. Aucun appel XERJ n'est une erreur, pas un échec : si Grep répond plus vite, l'utiliser.
6. Tâche orchestrée : seuls l'orchestrateur et l'agent `explorateur-xerj` appellent XERJ, avant les lots marqués `oui` ; les agents `lot-*` n'en ont pas les outils et reçoivent fichiers et lignes dans leur brief (skill `orchestrer-tache`, ADR-035).

## Si les outils manquent

Fiche taguée `oui` mais outils `xerj_*` absents de la session : le lancement a contourné `Xerj-Agent.ps1` ou la préparation a échoué (repli sans XERJ). Travailler avec Grep et Read, signaler l'écart dans le rapport, ne pas lancer XERJ à la main.
