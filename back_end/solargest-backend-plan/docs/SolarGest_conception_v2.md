# SolarGest

Dossier de conception : gestion de la production et de la distribution d'énergie solaire. Projet scolaire.

Fichiers associés :
- `SolarGest_cas_utilisation.puml` : diagramme de cas d'utilisation.
- `SolarGest_classes.puml` : diagramme de classes.
- `SolarGest_api_v1.yaml` : contrat OpenAPI, aligné sur le périmètre décrit ici.
- `SolarGest_functional_screen_specification.md` : spécification fonctionnelle des écrans.

Ces fichiers décrivent le même périmètre fonctionnel. Toute évolution des fonctionnalités doit être répercutée dans les diagrammes, le contrat API et la spécification des écrans.

## 1. Présentation

SolarGest est une application web permettant à un administrateur de suivre la production de plusieurs centrales solaires, de gérer les clients et leurs contrats, d'enregistrer leur consommation et de traiter les alertes de production. Les clients peuvent consulter leurs contrats et leur consommation. Ils peuvent également exporter leurs propres rapports de consommation au format PDF.

L'application est réservée aux utilisateurs authentifiés. Les comptes clients sont créés par l'administrateur ; il n'existe pas d'inscription libre.

## 2. Périmètre

### Inclus dans la première version

- Interface en français ; les textes sont organisés pour permettre une traduction ultérieure.
- Deux rôles humains : administrateur et client.
- Authentification par e-mail et mot de passe, déconnexion et changement de mot de passe.
- Création et gestion des comptes clients par l'administrateur.
- Mot de passe temporaire défini lors de la création ou de la réinitialisation d'un compte client ; le client doit le changer à sa première connexion.
- Gestion des centrales, équipements, clients et contrats.
- Réception des relevés de production envoyés par un simulateur externe via une clé API.
- Détection automatique des anomalies de production et gestion des alertes.
- Saisie de la consommation par l'administrateur (une valeur par contrat et par mois) ; consultation par le client concerné.
- Tableau de bord avec indicateurs de production et de consommation.
- Export à la demande de rapports PDF de production et de consommation.

### Hors périmètre de la première version

- Inscription libre, invitation et activation de compte par e-mail.
- Création d'autres administrateurs depuis l'interface (un premier administrateur est créé par un seeder).
- Réinitialisation de mot de passe par e-mail et gestion de jetons de réinitialisation.
- Journal d'audit dédié.
- Facturation, paiement et simulation du réseau électrique.
- Envoi de relevés en lots, traitement partiel de lots et mécanismes avancés de reprise.
- Pagination des listes (volume réduit du projet scolaire).
- Suppression de comptes, de centrales, d'équipements ou de contrats.
- Export CSV ou Excel ; le PDF est le seul format d'export initial.
- Application mobile et architecture microservices.

## 3. Acteurs

| Acteur | Rôle |
|---|---|
| Utilisateur | Acteur générique représentant une personne authentifiée. L'administrateur et le client en héritent. |
| Administrateur | Gère les clients, centrales, équipements et contrats ; saisit les consommations ; consulte le tableau de bord ; traite les alertes ; exporte les rapports. |
| Client | Consulte ses propres contrats et sa consommation ; exporte ses propres rapports de consommation. |
| Simulateur | Système externe qui envoie les relevés de production, authentifié par une clé API. Il ne possède pas de compte utilisateur. |

## 4. Cas d'utilisation

Le diagramme correspondant est `SolarGest_cas_utilisation.puml`.

### Compte (tous les utilisateurs)

| Cas d'utilisation | Remarque |
|---|---|
| Se connecter | Réservé aux comptes ACTIF. |
| Se déconnecter | Révoque le jeton d'accès courant. |
| Changer mon mot de passe | Exige le mot de passe actuel. Un changement est obligatoire à la première connexion avec un mot de passe temporaire. |

### Gestion des clients (administrateur)

| Cas d'utilisation | Remarque |
|---|---|
| Consulter les clients | Liste et fiche d'un client. |
| Créer un client | L'administrateur définit un mot de passe temporaire ; le client devra le changer à sa première connexion. |
| Modifier un client | Modification des informations de contact. |
| Désactiver / réactiver un client | L'historique et les contrats sont conservés ; un compte désactivé ne peut pas se connecter. |
| Réinitialiser le mot de passe d'un client | L'administrateur définit un nouveau mot de passe temporaire ; les sessions en cours du client sont fermées. |

### Exploitation (administrateur)

Gérer les centrales, gérer les équipements, gérer les contrats, consulter le tableau de bord, consulter les relevés de production, saisir les consommations et traiter les alertes.

### Espace client

Consulter mes contrats et consulter ma consommation. Le client ne peut accéder qu'à ses propres données (RG9).

### Relevés (simulateur)

Le simulateur envoie un relevé de production par requête authentifiée par clé API. Le serveur valide et enregistre le relevé (un seul relevé par onduleur et par horodatage, RG17), puis évalue les règles de génération d'alertes.

### Rapports PDF

- L'administrateur peut exporter un rapport de production pour une centrale et une période données.
- L'administrateur peut exporter un rapport de consommation pour un contrat et une période données.
- Le client peut exporter un rapport de consommation uniquement pour ses propres contrats.
- Le rapport est généré à la demande à partir des données autorisées ; il n'est pas enregistré comme une entité métier en base.

## 5. Modèle de classes

Le diagramme correspondant est `SolarGest_classes.puml`.

### 5.1 Énumérations

| Énumération | Valeurs |
|---|---|
| StatutCompte | ACTIF, DESACTIVE |
| TypeAlerte | PANNE, PRODUCTION_FAIBLE |
| StatutAlerte | NON_TRAITEE, TRAITEE |

### 5.2 Classes

**Utilisateur** (abstraite)

| Attribut | Description |
|---|---|
| id | Identifiant |
| nom | Nom affiché |
| email | Adresse unique utilisée pour la connexion |
| motDePasseHache | Mot de passe stocké sous forme hachée |
| statut | `StatutCompte` |
| doitChangerMotDePasse | Indique si le mot de passe temporaire doit être changé à la prochaine connexion |
| dateCreation | Horodatage de création |

**Administrateur** : hérite d'Utilisateur. Le premier administrateur est créé par un seeder ; la création d'autres administrateurs depuis l'interface n'est pas prévue dans la première version.

**Client** : hérite d'Utilisateur ; attributs supplémentaires `telephone` et `adresse`.

**Centrale** : attributs `id`, `nom`, `localisation`, `puissanceInstalleeKw` et `seuilProductionFaibleKwh`.

**Equipement** : attributs `id`, `nom`, `numeroSerie` (unique). Appartient à une seule centrale (RG2).

**Onduleur** : hérite d'Equipement. Seule classe d'équipement ayant des relevés de production (RG4).

**Contrat** : attributs `id`, `reference` (unique), `dateDebut`, `dateFin` (facultative). Lie un client à une centrale (RG3).

**Releve** : attributs `id`, `horodatage` et `energieKwh` (jamais négative, RG6). Appartient à un onduleur. Un seul relevé par onduleur et par horodatage (RG17).

**Alerte** : attributs `id`, `type`, `statut`, `dateCreation` et `dateTraitement`. Concerne un équipement et peut être traitée par un administrateur.

**Consommation** : attributs `id`, `periode` et `energieKwh` (jamais négative). `periode` est le premier jour du mois concerné ; il y a une seule consommation par contrat et par mois (RG16). Rattachée à un contrat, donc à un client et à une centrale. Elle est saisie par un administrateur.

**Rapport PDF** : ce n'est pas une classe métier persistée. Le fichier est généré à la demande depuis les relevés ou consommations, selon les droits de l'utilisateur et les filtres choisis.

### 5.3 Associations

| Association | Cardinalités |
|---|---|
| Centrale contient Equipement (composition) | 1 – 0..* |
| Client souscrit Contrat | 1 – 0..* |
| Centrale alimente Contrat | 1 – 0..* |
| Onduleur produit Releve | 1 – 0..* |
| Equipement est concerné par Alerte | 1 – 0..* |
| Administrateur traite Alerte | 0..1 – 0..* |
| Contrat mesure Consommation | 1 – 0..* |
| Administrateur enregistre Consommation | 1 – 0..* |

## 6. Règles de gestion

| N° | Règle |
|---|---|
| RG1 | L'e-mail d'un utilisateur est unique et le mot de passe est stocké sous forme hachée. |
| RG2 | Un équipement appartient à une seule centrale. |
| RG3 | Un contrat lie un client à une centrale (rattachement contractuel, non physique). |
| RG4 | Seuls les onduleurs ont des relevés de production, pour éviter de compter l'énergie deux fois. |
| RG5 | La production d'une centrale est la somme des relevés de ses onduleurs sur la période demandée. |
| RG6 | L'énergie d'un relevé ou d'une consommation ne peut pas être négative. |
| RG7 | Entre 10h et 16h, un relevé de production nul crée une alerte PANNE ; un relevé non nul mais inférieur au seuil crée une alerte PRODUCTION_FAIBLE. L'heure utilisée est celle du relevé, exprimée dans le fuseau horaire de l'installation (Africa/Casablanca). |
| RG8 | Pas de nouvelle alerte si une alerte du même type est encore non traitée pour l'équipement concerné. |
| RG9 | Un client n'accède qu'à ses propres contrats, consommations et rapports. Cette règle est appliquée côté serveur ; un client qui demande la ressource d'un autre client reçoit « introuvable ». |
| RG10 | Tout compte client est créé par l'administrateur ; il n'existe pas d'inscription libre. Le premier administrateur est créé par un seeder. |
| RG11 | Un compte a le statut ACTIF ou DESACTIVE ; seul un compte ACTIF peut se connecter. |
| RG12 | Un mot de passe temporaire est défini par l'administrateur à la création ou à la réinitialisation d'un compte client. Le client doit le changer à sa première connexion : tant qu'il ne l'a pas fait, le serveur refuse toute fonction sauf la consultation de son compte, le changement de mot de passe et la déconnexion. |
| RG13 | La désactivation d'un client conserve ses contrats et son historique, mais bloque sa connexion et révoque ses jetons d'accès. |
| RG14 | Tout utilisateur connecté peut changer son mot de passe en saisissant son mot de passe actuel. |
| RG15 | Les rapports PDF sont générés uniquement à partir des données auxquelles l'utilisateur a le droit d'accéder. Un client ne peut exporter que ses propres consommations. |
| RG16 | Une consommation est saisie par un administrateur, pour un mois et un contrat existants ; le mois doit chevaucher la période du contrat. Il n'existe qu'une valeur par contrat et par mois : saisir de nouveau le même mois remplace la valeur existante, après confirmation. |
| RG17 | Un onduleur n'a qu'un seul relevé par horodatage. Un relevé en double est refusé et n'écrase pas le relevé existant, ce qui évite de compter deux fois la même énergie. |

## 7. Authentification et cycle de vie des comptes

### 7.1 Statuts

| Statut | Signification | Connexion |
|---|---|---|
| ACTIF | Compte utilisable | Oui |
| DESACTIVE | Compte suspendu par l'administrateur | Non |

Un compte désactivé n'est pas supprimé physiquement. Son historique, ses contrats et ses consommations sont conservés.

### 7.2 Création et gestion d'un client

1. L'administrateur remplit le formulaire client (nom, e-mail, téléphone, adresse) et définit un mot de passe temporaire.
2. Le serveur vérifie l'unicité de l'e-mail, stocke le mot de passe sous forme hachée et crée le compte ACTIF avec `doitChangerMotDePasse = true`.
3. L'administrateur communique lui-même les identifiants au client (en main propre, par téléphone ou par message) : l'application n'envoie aucun e-mail et ne réaffiche jamais le mot de passe après la saisie.
4. À sa première connexion, le client doit choisir un nouveau mot de passe avant d'accéder aux autres fonctions (RG12).
5. L'administrateur peut modifier les informations du client, désactiver ou réactiver son compte et réinitialiser son mot de passe en définissant un nouveau mot de passe temporaire. La réinitialisation ferme les sessions en cours du client.

### 7.3 Administrateur initial

Le premier administrateur est créé par un seeder lors de l'installation. Son nom, son e-mail et son mot de passe initial proviennent de la configuration d'environnement et ne sont jamais inscrits en dur dans le code source. Il est créé avec `doitChangerMotDePasse = true` : il remplace donc le mot de passe de configuration dès sa première connexion. La création d'autres administrateurs depuis l'interface n'est pas incluse dans la première version.

### 7.4 Connexion et sécurité

- Connexion par e-mail et mot de passe, réservée aux comptes ACTIF.
- Le message d'échec ne révèle pas si l'adresse e-mail existe. Un compte désactivé n'est signalé qu'une fois le mot de passe correct.
- Après 5 échecs de connexion pour un même e-mail, la connexion est bloquée pendant 15 minutes.
- Le serveur délivre un jeton d'accès via Laravel Sanctum.
- Le rôle, le statut du compte et l'obligation de changer le mot de passe sont vérifiés côté serveur à chaque requête protégée ; masquer un menu dans React ne constitue pas un contrôle d'accès.
- La déconnexion révoque le jeton courant.
- La désactivation d'un compte révoque ses jetons d'accès.
- Les mots de passe sont hachés ; ils ne sont jamais stockés en clair ni renvoyés par l'API.

## 8. Architecture

Application monolithique en couches, avec une API REST. Pas de microservices.

| Élément | Responsabilité |
|---|---|
| Interface web | Pages de connexion, administrateur et client |
| Contrôleurs API | Recevoir les requêtes et appliquer l'authentification et les autorisations |
| Services métier | Calcul de production, validation des relevés, génération des alertes, gestion des comptes et des rapports |
| Service PDF | Générer les fichiers PDF à la demande à partir des données filtrées et autorisées |
| Accès aux données | Lecture et écriture en base |
| Base de données relationnelle | Stockage des utilisateurs, centrales, équipements, contrats, relevés, alertes et consommations |

Sécurité : authentification par jeton (Sanctum), rôles et statut vérifiés côté serveur, mots de passe hachés, limitation des tentatives de connexion et clé API dédiée au simulateur.

## 9. Écrans

| Profil | Écrans |
|---|---|
| Public | Connexion |
| Commun (connecté) | Mon compte (changement de mot de passe) |
| Administrateur | Tableau de bord ; Clients ; Centrales ; Équipements ; Contrats ; Saisie des consommations ; Relevés ; Alertes ; Export des rapports PDF |
| Client | Mes contrats ; Ma consommation ; Export de mes rapports PDF |

Le détail de chaque écran est dans `SolarGest_functional_screen_specification.md`.

## 10. Rapports PDF

### 10.1 Rapport de production (administrateur)

Filtres : centrale et période (date de début, date de fin).

Contenu minimal : nom de la centrale, période, puissance installée, production totale sur la période, production par jour et tableau ou graphique récapitulatif. Un jour sans aucun relevé est indiqué « aucune donnée » et non comme une production nulle.

### 10.2 Rapport de consommation (administrateur et client)

Filtres : contrat et période. L'administrateur peut choisir parmi les contrats ; le client ne peut choisir que ses propres contrats.

Contenu minimal : client, référence du contrat, centrale associée, période, consommation totale et détail par mois (les mois qui chevauchent la période).

### 10.3 Fonctionnement

- Le PDF est généré côté serveur à la demande et renvoyé comme fichier téléchargeable (`application/pdf`).
- Les filtres et les autorisations sont vérifiés côté serveur avant la génération.
- Le PDF n'est pas conservé comme une nouvelle entité métier dans la base de données.
- La première version ne propose pas d'export CSV ou Excel.

## 11. Plan de développement

| Étape | Contenu |
|---|---|
| 1 | Structure du projet, base de données et seeder du premier administrateur |
| 2 | Authentification, rôles, changement de mot de passe (dont le blocage côté serveur) et gestion des clients |
| 3 | Gestion des centrales, équipements et contrats |
| 4 | Réception des relevés du simulateur et génération automatique des alertes |
| 5 | Saisie et consultation des consommations ; espace client |
| 6 | Tableau de bord et calcul des indicateurs |
| 7 | Génération et téléchargement des rapports PDF |
| 8 | Tests, contrôle des autorisations et préparation de la démonstration |

## 12. Choix techniques et décisions

**Retenus**
- Interface web : React avec Vite.
- Serveur : Laravel avec Sanctum.
- Architecture : monolithe en couches, API REST.
- Base de données : MySQL.
- Export : génération PDF côté serveur avec la bibliothèque `barryvdh/laravel-dompdf`.

**Décisions prises**
- Période de consommation : un mois, représenté par son premier jour (RG16).
- Fuseau horaire de référence : Africa/Casablanca, pour la règle RG7 et pour les dates `du` et `au` des filtres.
- Limitation des connexions : 5 échecs par e-mail, blocage de 15 minutes.
- Remise du mot de passe temporaire : par l'administrateur, hors de l'application (section 7.2).

**À valider dans le modèle**
- Les attributs métier proposés pour Centrale, Equipement, Contrat, Releve, Alerte et Consommation.
- Le seuil de production faible est placé sur la centrale ; il pourra être déplacé vers l'onduleur si les exigences imposent des seuils différents par équipement.
- Seul l'onduleur est modélisé comme type d'équipement dans la première version.
- Les relevés sont envoyés par le simulateur externe ; les consommations sont saisies manuellement par l'administrateur.
