---
name: cloturer-tache
description: Clôture une tâche TASK-XXX selon le socle commun - critères d'acceptation, contrôle complet, preuve datée, puis tools/commun/tache.mjs finish pour statut, index, Prochaine tâche, version et CHANGELOG, commit et fusion dans la branche principale. À utiliser pour clôturer, terminer ou finir une tâche, ou à la fin de son dernier lot.
---

# Clôturer une tâche

Réservé à une tâche en une session ou au dernier lot d'une tâche découpée. Lire la vérification rapide et le contrôle complet dans `## Commandes et contrôles` d'`AGENTS.md`, et les particularités dans `AGENTS.md`, qui prévaut sur ce skill. S'arrêter au premier échec, conserver la branche et rendre compte, parce que la branche principale doit rester saine.

1. Relire la fiche et vérifier chaque critère d'acceptation avec une preuve. Si la tâche touche un écran ou un comportement visible, construire l'application, demander le test à l'utilisateur en listant écrans, actions et résultats attendus, et attendre son retour, qui sert de preuve.
2. Vérifier que les autorités touchées (produit ou GDD, architecture, conventions, ADR, registres) sont à jour dans le changement. Ne modifier `docs/PROJECT-MEMORY.md` que si une route de lecture change.
3. Lancer le contrôle complet une seule fois, sur l'état final du code : `node tools/commun/tache.mjs verif --complet`, qui n'affiche que le résumé ou la fin d'un échec.
4. Consigner dans `Validation et preuves`, datés : contrôles réussis, échoués et non exécutés avec leur raison, validation manuelle éventuelle. Cocher les critères prouvés.
   Consigner ensuite la consommation : `node tools/commun/tache.mjs tokens <id> --ecrire` écrit dans la fiche la section `Consommation de tokens` (entrée hors cache, cache relu, cache écrit et sortie en nombres exacts, total, session principale, tokens par lot, par modèle), lue dans les transcripts Claude et Codex disponibles, parce qu'une dépense jamais mesurée ne se compare pas d'une tâche à l'autre. Laisser « indisponible » et « partiel » tels quels, sans les remplacer par 0, et ne pas compléter la section à la main, parce que la génération suivante la remplace en entier. Le total n'est pas un coût : n'en déduire ni tarif ni rapport de prix. Code 1 (aucun transcript attribuable à la tâche) : écrire « Consommation : non mesurée » avec la raison, sans bloquer la clôture.
5. `node tools/commun/tache.mjs finish <id>` (`--sans-version` si la tâche ne touche pas le code ; `--a-valider` si une validation attendue manque) : statut `Terminée` (marqueur `Clôturée le`) ou `À valider` (marqueur `Passages à valider`), date, index, Prochaine tâche recalculée, correctif SemVer et entrée de `CHANGELOG.md`, où les lignes `Non publié` des commits légers rejoignent la version. Code 1 (critère ouvert) : la tâche reste `À valider`, ne pas fusionner ; si la validation échoue ensuite, la reprendre par `tache.mjs start <id> --reouvrir`, jamais en modifiant le statut à la main. Si l'outil signale un ordre ambigu pour la Prochaine tâche, demander à l'utilisateur, parce qu'une priorité inventée égare la session suivante.
6. Relire le diff de l'outil, lancer la vérification rapide sur l'état final, puis commiter : un commit pour la tâche (celui du dernier lot pour une tâche découpée), Conventional Commit dont le corps référence la TASK, version et `CHANGELOG.md` compris, sans changement étranger.
7. Tâche `Terminée` : fusionner localement la branche dans la branche principale ; ne pas pousser.
8. Sur Windows, si la tâche a utilisé Gradle, y compris via Kotlin ou Flutter Android, exécuter `.\gradlew.bat --stop` depuis le dossier du wrapper utilisé, après la dernière commande Gradle. `--stop` agit sur les daemons de la même version, qui peuvent être partagés avec d'autres projets : si un autre build de cette version est en cours, différer l'arrêt et le signaler. Signaler aussi tout échec de l'arrêt.
9. Une étape refaite à la main au moins deux fois pendant la tâche devient une ligne `outil :` de `docs/BACKLOG.md` (ou une fiche du coffre si elle vaut pour d'autres projets).

Ne déplacer aucune fiche dans `archives/` et ne tenir aucun `JOURNAL.md`, parce que la fiche, l'index et Git portent l'historique.

Rapport : résultat, fichiers, contrôles réussis, échoués et non exécutés, tokens consommés (total, entrée hors cache, cache relu, cache écrit, sortie, et lot qui en consomme le plus), version, commit, fusion, prochaine tâche.

## Points de variation

Le projet les déclare dans `AGENTS.md` (ou, pour les autres commandes, dans `docs/06-CONVENTIONS.md`), sans modifier ce skill :

- la vérification rapide et le contrôle complet (`## Commandes et contrôles` d'`AGENTS.md`) ;
- la commande de construction pour la validation manuelle ;
- un outil de workflow propre qui remplace l'étape 5 (par exemple `node tools/agent_workflow.mjs task finish`) ;
- une règle de version plus fine : choix de la composante, document de release, contrôle des notes de version ;
- des revues avant le contrôle complet ou une purge d'artefacts après la fusion.
