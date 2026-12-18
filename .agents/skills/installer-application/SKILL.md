---
name: installer-application
description: Installe ou met à jour une application Plop depuis un livrable Windows portable local vérifié, sur demande explicite ; préserve les données existantes.
---

# Installer une application

1. Lire `AGENTS.md`, sa section Livrable et la version de référence. Identifier le livrable Windows portable correspondant à cette version dans `livrable/` et son fichier `.sha256`. Ne pas choisir un ancien paquet par simple tri alphabétique. Si le livrable est absent, utiliser `generer-livrable` uniquement si sa génération est demandée ; sinon le signaler.
2. Déterminer le dossier d'installation exact ; pour ce poste, utiliser par défaut `D:/Logiciels/<nom du projet>`. Vérifier les particularités du projet et de l'installation existante, notamment les données, réglages, nom d'exécutable, application en cours et raccourcis. Ne pas arrêter une application sans demande.
3. Lancer `pwsh -File tools/commun/Install-Application.ps1 -Livrable <fichier> -Destination <dossier> -WhatIf` et examiner les fichiers prévus et collisions. Pour un EXE autonome, préciser `-NomExecutable <nom installé>.exe` après avoir confirmé qu'il ne s'agit pas d'un installateur. Le script ne lance aucun installateur et ne traite pas les autres formats.
4. Sur demande explicite d'installation ou de mise à jour, relancer sans `-WhatIf`. Le script vérifie l'empreinte, refuse les collisions ambiguës, préserve les données et tente de restaurer les fichiers modifiés en cas d'échec. Ne pas contourner ses refus automatiquement : identifier le contenu en conflit et demander les instructions nécessaires.
5. Vérifier les fichiers installés et rendre compte de la version, du dossier, de l'empreinte et des éventuelles limites. Ne pas modifier le numéro de version, purger les anciens fichiers, ni déplacer les données.

Le script accepte un ZIP portable avec contenu à la racine ou dans un dossier unique, ou un EXE autonome nommé explicitement. Les structures et contenus qui exigent une migration ou le remplacement de fichiers de configuration nécessitent une procédure propre au projet.

## Convention commune

Chaque application Windows est installée dans `D:/Logiciels/Plop-<nom>/`. Son exécutable et les fichiers nécessaires à son fonctionnement résident à la racine ou dans des sous-dossiers du paquet ; les fichiers propres à l'utilisateur résident dans ce même dossier. Les données, réglages, journaux et caches existants restent à leurs emplacements tant que le code et une migration testée ne les prennent pas en charge. La mise à jour conserve le nom et le chemin de l'exécutable pour ne pas casser les raccourcis. Le livrable reste dans `livrable/` du dépôt avec son empreinte ; il ne contient aucune donnée utilisateur. Une migration de structure doit identifier et préserver les chemins configurés, prévoir une restauration et être vérifiée pour chaque application avant déploiement.
## Contrat du script

PowerShell 7 est requis. Le fichier adjacent `<livrable>.sha256` contient une seule ligne : 64 chiffres hexadécimaux, des espaces ou tabulations, éventuellement `*`, puis le nom exact du livrable. L'empreinte est vérifiée avant toute installation.

Un ZIP contient au moins un `.exe` ; un dossier racine unique est retiré. Si la racine contient un unique dossier `*-app` avec un seul EXE à sa racine et aucun EXE à la racine du paquet, ce dossier est aplati et les notices à la racine sont conservées. Pour un EXE autonome, `-NomExecutable` est obligatoire et fixe son nom installé ; pour un ZIP le script ne renomme pas les exécutables : vérifier que leur chemin est stable avant la mise à jour.

La destination est explicite ; une racine de disque, une destination contenant `.tmp`, les noms Windows invalides, liens et jonctions rencontrés sont refusés. Les chemins relatifs sont résolus depuis le répertoire courant. L'extraction et les sauvegardes techniques utilisent `.tmp/` à la racine Git appelante, ou dans le répertoire courant hors dépôt.

Les fichiers identiques sont ignorés. Un fichier existant différent n'est remplacé que pour les extensions `.exe`, `.dll`, `.pdb` ou les noms `CHANGELOG.md`, `LICENSE`, `LICENSE.txt`, `NOTICES.md`, `THIRD-PARTY.txt`, `LANCEMENT.txt`. Les autres collisions, les collisions fichier/dossier et chemins en double sont refusés ; les fichiers absents du livrable restent en place. Les chemins non sûrs et liens dans le ZIP sont refusés.

`-WhatIf` vérifie l'empreinte, extrait temporairement et contrôle le plan et les collisions sans créer ni modifier la destination. Avant écriture, les fichiers remplacés sont sauvegardés ; en cas d'échec, le script tente de les restaurer et de retirer les fichiers créés. Si la restauration est incomplète, il conserve la sauvegarde et indique son emplacement ; une modification concurrente peut empêcher la restauration.
