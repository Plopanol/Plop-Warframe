---
name: orchestrer-tache
description: Exécute une tâche découpée en lots en déléguant chaque lot à un sous-agent - brief compact, modèle et effort par lot, séquentiel ou parallèle selon les fichiers, rapport borné, journal des lots et commit par lot, arrêt aux points de décision. À utiliser pour orchestrer, traiter, dérouler ou exécuter les lots d'une TASK-XXX, ou pour reprendre une orchestration.
---

# Orchestrer une tâche

La session principale orchestre : elle lit la fiche et les rapports, décide, tient la fiche et committe ; elle ne code pas les lots. Un sous-agent repart à froid et ne sait que ce que son brief lui donne. Les particularités sont dans `AGENTS.md`, qui prévaut sur ce skill.

## Préparer

1. Appliquer `demarrer-tache` (préconditions, branche, statut `En cours`). La fiche doit avoir un tableau de lots avec `Fichiers`, `Contrôles` et `Modèle/effort` ; sinon le compléter avec l'utilisateur avant tout lancement, parce qu'un lot sans critères ne se contrôle pas.
2. Ordonner les lots d'après leurs préconditions. Par défaut, séquentiel. Parallèle seulement si les lots ont des fichiers disjoints, ne dépendent pas l'un de l'autre et ne sont pas lourds (build, simulation, suite de tests longue) ; chaque lot parallèle travaille alors dans son propre worktree, parce que deux écrivains sur un même arbre s'écrasent.
3. Annoncer à l'utilisateur l'ordre, le parallélisme et le modèle de chaque lot.

## Dimensionner

| Niveau | Lot typique | Claude | Effort |
|---|---|---|---|
| Léger | Renommage, documentation, configuration, changement mécanique décrit ligne à ligne | `haiku` | low |
| Standard | Fonction ou écran bien spécifié, tests à écrire, correctif localisé | `sonnet` | medium |
| Fort | Architecture, règle métier complexe, migration, concurrence, diagnostic ouvert | `opus` | high |

Fixer explicitement modèle et effort à chaque appel, parce que la valeur héritée surpaie un lot simple ou sous-dimensionne un lot difficile. (Codex uniquement) : appliquer les mêmes trois niveaux avec les modèles et efforts de raisonnement disponibles dans Codex.

## Brief (gabarit)

```
Projet : <racine>, branche <task/XXX-…> ; lot <n> de TASK-XXX : <titre du lot>.
Objectif : <résultat observable du lot>.
Fichiers : <à modifier> ; à lire au besoin : <liste courte>.
Décisions déjà prises : <ADR, réponses de l'utilisateur, choix d'API>.
Contraintes : règles d'AGENTS.md ; <pièges du coffre utiles, avec leur chemin>.
Contrôles à passer : <vérification rapide ou commandes du lot>.
Interdits : modifier la fiche, l'index, la roadmap, la version ou le CHANGELOG ; committer ; toucher hors des fichiers listés sans le signaler ; étendre le périmètre.
Rapport (moins de 20 lignes) : résultat ; fichiers modifiés ; contrôles réussis, échoués, non exécutés ; écarts, hypothèses, questions.
```

Donner des faits (fichiers, fonctions, décisions), pas des zones à explorer, parce que chaque exploration se repaie à froid. Un seul sous-agent d'exploration par zone inconnue, jamais deux fois la même.

## Dérouler chaque lot

1. `node tools/commun/tache.mjs lot <id> <lot> "En cours"`, puis lancer le sous-agent avec le brief.
2. Juger sur le rapport : ne relire le diff ou relancer les contrôles que si le rapport est ambigu, incomplet ou contradictoire, parce que cette double vérification coûte autant que le lot.
3. Si contrôles réussis et rapport net : vérification rapide si le rapport ne l'a pas passée, `tache.mjs lot <id> <lot> Fait`, quelques lignes dans `Journal des lots` (date, décisions, fichiers, commit), puis un commit Conventional Commits du lot dont le corps référence la TASK.
4. S'arrêter et rendre la main à l'utilisateur sur : un contrôle qui échoue après une seconde tentative du sous-agent, une question ou une hypothèse structurante dans le rapport, une validation visuelle à demander, un lot qui sort de ses fichiers. Consigner la situation dans `Obstacles et reprise` et, pour un blocage, appliquer `capitaliser-lecon`.
5. Une session d'orchestration qui s'allonge s'arrête au prochain lot commité, avec la phrase de reprise : fiche, branche, prochain lot, commande à coller.

## Terminer

Au dernier lot, appliquer `cloturer-tache` (contrôle complet unique, preuves, version, fusion).

Rapport : lots faits et commits, lots restants, contrôles réussis, échoués et non exécutés, questions ouvertes, prochaine étape.

## Points de variation

Le projet les déclare dans `AGENTS.md`, sans modifier ce skill :

- une table de dimensionnement propre ;
- l'interdiction des worktrees ou du parallélisme (dépendances lourdes, jonctions) ;
- des contrôles par lot plus fins que la vérification rapide.
