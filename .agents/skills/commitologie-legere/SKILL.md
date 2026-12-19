---
name: commitologie-legere
description: Traite une demande Micro ou Standard sans fiche ni branche - ajout d'un bouton, libellé, petit correctif, petite fonctionnalité - puis vérification rapide, entrée « Non publié » du CHANGELOG, commit local par une seule commande tools/commun/tache.mjs leger. À utiliser pour toute demande que le tri du socle classe Micro ou Standard, ou quand l'utilisateur choisit la commitologie légère ou le mode léger.
---

# Commitologie légère

Pour une demande Micro ou Standard (tri du socle, section « Tâches et anomalies »). La procédure doit coûter moins que le travail : pas de fiche, pas de branche, pas de sous-agent, pas de relecture de la documentation au-delà du code touché. Les particularités sont dans `AGENTS.md`, qui prévaut sur ce skill.

1. Si la session s'ouvre sans demande, attendre qu'il y en ait une. Un `tache.mjs status` déjà présent dans le contexte (hook de démarrage de Claude) ne se relance pas.
2. Standard seulement : présenter un plan court (fichiers, approche, test) et le faire valider par le mode plan avant de coder, parce qu'un plan validé évite de défaire du travail. Micro : coder directement.
3. Lire seulement les fichiers à modifier et leurs voisins immédiats, puis implémenter. Un correctif reçoit son test de non-régression.
4. Monter de niveau si la demande franchit un critère Lourd en cours de route (plusieurs couches, schéma ou migration, décision durable, plus de 8 fichiers environ) : s'arrêter, rendre compte et proposer `creer-tache`, parce qu'un gros changement sans fiche ni lots ne se reprend pas.
5. Une seule commande pour finir, avec les fichiers de la demande :

   ```
   node tools/commun/tache.mjs leger "<type(portée): sujet>" --niveau Micro|Standard --fichiers <f1>,<f2>
   ```

   Elle lance la vérification rapide d'`AGENTS.md` en silence (journal dans `.verif/`), ajoute le sujet sous `## Non publié` du `CHANGELOG.md` (sauf pour `docs`, `chore`, `test`, `ci`, `build` et `style`, ou avec le texte de `--changelog`) et commite les seuls fichiers nommés, avec les trailers `Niveau` et `Tokens-hors-tache` (consommation hors branche de tâche depuis le commit précédent). Les modifications étrangères restent hors du commit. `--niveau` reprend le niveau du tri de l'étape 2 ; il est obligatoire, parce que les statistiques de suivi le lisent et qu'un niveau deviné les fausse.
6. Code 1 : lire la fin de journal affichée, corriger, relancer la même commande. Ne pas ouvrir le journal complet si la fin suffit, parce que chaque ligne relue se repaie à chaque appel suivant. Après un second échec, rendre compte.
7. Livrable : ne pas le construire, parce que la construction est longue et que l'utilisateur la lance quand il en a besoin. Ne passer `--livrable` que si l'utilisateur le demande explicitement dans cette demande.
8. Comportement visible : donner à l'utilisateur les écrans, actions et résultats attendus pour qu'il valide.

Hors de ce workflow : fiche de tâche, index, roadmap, numéro de version, push. Les lignes `Non publié` rejoignent la version suivante à la prochaine clôture d'une tâche (`tache.mjs finish`).

Rapport (moins de 8 lignes) : résultat, fichiers, sortie de `tache.mjs leger` (contrôle, commit), validation à faire.

## Points de variation

Le projet les déclare dans `AGENTS.md`, sans modifier ce skill :

- des seuils de tri plus précis ;
- la construction automatique du livrable, à déclarer dans `AGENTS.md` si le projet la veut à chaque demande ;
- un type de commit qui doit ou ne doit pas alimenter le CHANGELOG.
