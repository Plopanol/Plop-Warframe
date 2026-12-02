---
name: capitaliser-lecon
description: Range une leçon apprise au bon endroit - dans le projet (ADR, DETTE, BUG, PROJECT-MEMORY) si elle lui est propre, sinon en fiche du coffre commun ../_memoire, avec index généré et commit docs(memoire). À utiliser dès qu’un blocage empêche de poursuivre ou de valider le travail, ou après un piège résolu, une recette non évidente ou une consigne durable de l'utilisateur, ou sur demande de retenir, noter ou capitaliser une leçon.
---

# Capitaliser une leçon

Le coffre `../_memoire/` (dépôt frère) fait foi pour les leçons transverses ; il se consulte par ce chemin relatif, depuis la racine du projet. Les chemins ci-dessous sont relatifs au coffre. Les particularités sont dans `AGENTS.md`, qui prévaut sur ce skill.

1. Pour un blocage qui empêche de poursuivre ou de valider le travail, passer directement à l’étape 2, même si la cause reste inconnue. Garder le suivi de la tâche dans le registre du projet. Pour une leçon, la classer :
   - propre au projet : choix structurant → ADR (`nouvelle-adr`) ; défaut conservé → `docs/DETTE.md` ; anomalie → BUG (`signaler-bug`) ; orientation ou route de lecture → `docs/PROJECT-MEMORY.md`. S'arrêter là ;
   - utile à un autre projet (toolchain, environnement, Git, langage, livrable, outillage agent) → coffre, étapes suivantes.
2. `node outils/index.mjs --cherche <mots>` depuis le coffre : si une fiche couvre déjà le sujet, la compléter plutôt qu'en créer une, parce qu'un doublon disperse la leçon.
3. Créer `<theme>/<titre-court>.md` (minuscules et tirets) depuis `_gabarit-lecon.md` : frontmatter `type`, `themes` (le premier range la fiche dans l'index), `projets`, `statut`, `date`, `source`, `resume` (la conduite en une ligne), `revoir_le` facultatif ; constat avec le message exact, cause, conduite à tenir avec commandes et chemins exacts, vérification avec mesures datées. Liens Markdown relatifs uniquement, aucun `[[wikilink]]`, parce que les outils de contrôle ne lisent que les liens relatifs.
   Pour un blocage, noter les tentatives et leurs résultats ainsi que le prochain essai ou le prérequis manquant. Renseigner `statut: partiel` tant que la résolution reste à vérifier. Si le coffre est inaccessible, conserver ces éléments dans la fiche de travail et signaler le blocage d’écriture.
4. `node outils/index.mjs` régénère `INDEX.md` et `projets/*.md` depuis le frontmatter ; ne jamais les éditer à la main, parce que l'outil les écraserait. Une fiche de plus de 4 Ko se résume : le journal de diagnostic reste dans la fiche TASK ou BUG du projet.
5. `node outils/index.mjs --check` et `pwsh -File ../_modele-projet/outils/Test-Docs.ps1 -Path .` depuis le coffre, jusqu'à zéro erreur.
6. Commiter depuis le coffre en nommant les fichiers, `git commit -m "docs(memoire): …" -- <fiche> INDEX.md projets/`, parce qu'une autre session peut écrire dans le coffre au même moment et qu'un commit sans chemins embarquerait son travail ; ne pas pousser.
7. Dans la mémoire automatique de Claude, ne garder qu'un pointeur vers la fiche, parce que cette mémoire échappe aux autres outils et aux autres projets.

Une fiche devenue fausse passe au statut `faux`, puis sort de l'index.

Rapport : classement, fiche créée ou complétée, index mis à jour, commit.

## Points de variation

Le projet les déclare dans `AGENTS.md`, sans modifier ce skill :

- le nom sous lequel il figure dans `projets` et `projets/` du coffre ;
- des thèmes du coffre à toujours lire pour ses tâches.
