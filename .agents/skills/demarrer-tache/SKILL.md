---
name: demarrer-tache
description: Démarre une tâche TASK-XXX (ou la prochaine tâche planifiée) selon le socle commun - état par tools/commun/tache.mjs status, branches non fusionnées, lecture ciblée depuis PROJECT-MEMORY et le coffre, préconditions, découpage en lots, branche task/XXX et statut En cours par tache.mjs start. À utiliser pour lancer, démarrer, attaquer ou reprendre une tâche, ou pour « la prochaine tâche ».
---

# Démarrer une tâche

Lire la vérification rapide et le contrôle complet dans `## Commandes et contrôles` d'`AGENTS.md`, et les particularités dans `AGENTS.md`, qui prévaut sur ce skill. Les commandes `tache.mjs` se lancent depuis la racine du projet.

0. Vérifier que la demande relève du niveau Lourd du tri du socle ou nomme une TASK ; une demande Micro ou Standard passe par `commitologie-legere`, parce que démarrer une tâche coûte plus que le petit travail lui-même.
1. `node tools/commun/tache.mjs status`, sauf si sa sortie est déjà dans le contexte (hook de démarrage de Claude) : branche, changements non commités, branches `task/` et `bug/` non fusionnées, tâches actives, Prochaine tâche, questions ouvertes. Préserver les changements qui ne viennent pas de l'agent. S'il y a une branche non fusionnée, demander à l'utilisateur s'il faut la fusionner, la reprendre ou partir de la branche principale, et attendre sa réponse (une phrase de reprise qui nomme la branche vaut réponse).
2. Identifier la tâche : celle demandée, sinon la Prochaine tâche affichée. Lire sa fiche. Si elle porte `XERJ : oui` et que les outils `xerj_*` ne sont pas dans la session, appliquer le skill `xerj` (section « Si les outils manquent »), parce qu'un MCP ne se charge pas en cours de session.
3. Lire `docs/PROJECT-MEMORY.md`, puis seulement la route concernée et les ADR, BUG et questions liés à la fiche, parce que charger toute la documentation coûte sans éclairer.
4. Si la tâche touche la toolchain, le build, le langage, le livrable ou l'outillage agent : `node ../_memoire/outils/index.mjs --cherche <mots>` et lire seulement les fiches retournées.
5. Vérifier qu'aucune question de `docs/QUESTIONS.md` ne bloque la tâche ; sinon s'arrêter et rendre compte, parce qu'une décision implicite se découvre trop tard.
6. Découpage : une tâche qui l'exige (profil complet : plusieurs couches, nombreux fichiers, règle métier complexe, schéma, migration, parcours d'interface) et dont la fiche n'a pas de lots complets (`Fichiers`, `Contrôles`, `Modèle/effort`) se complète avec l'utilisateur avant tout code. En profil léger, une tâche qui exige des lots signale que le projet a grandi : proposer le passage au profil complet.
7. Pour une approche non triviale, faire valider le plan par le mode plan de l'outil, parce qu'un plan validé évite de défaire du travail.
8. `node tools/commun/tache.mjs start <id> [--niveau Micro|Standard|Lourd]` : contrôle statut et dépendances, crée ou reprend `task/XXX-description` depuis la branche principale, passe la fiche `En cours`, met l'index à jour et pose les marqueurs `Niveau` (niveau du tri, `Lourd` par défaut) et `Démarrée le`. Une tâche `À valider` ou `Terminée` à reprendre (validation refusée, défaut découvert) se relance par `start <id> --reouvrir`, qui compte la réouverture, parce que les statistiques de suivi lisent ces marqueurs et ne doivent rien deviner. Code 1 : s'arrêter et rendre compte de la précondition manquante. Une correction de bug passe par `signaler-bug`.
9. Tâche découpée : poursuivre par `orchestrer-tache`. Sinon, implémenter ; les changements de fiche et d'index entrent dans le commit de la tâche.

Pendant le travail : vérification rapide par `node tools/commun/tache.mjs verif` avant chaque commit, sauf commit purement documentaire (le hook pre-commit lance alors seulement Test-Docs) ; contrôle complet seulement à la clôture, parce qu'il s'exécute une fois par tâche.

Rapport : tâche, branche, lots prévus, contrôles annoncés, questions ouvertes.

## Points de variation

Le projet les déclare dans `## Règles propres au projet` d'`AGENTS.md`, sans modifier ce skill :

- un outil de workflow propre (par exemple `node tools/agent_workflow.mjs preflight` puis `task start`) qui remplace les étapes 1 et 8 ;
- le dossier des outils s'il n'est pas `tools/` ;
- des critères de découpage plus précis ;
- une contrainte d'environnement, par exemple travailler dans le checkout principal plutôt que dans un worktree.
