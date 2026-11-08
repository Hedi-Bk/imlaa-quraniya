# Contexte de l'agent de codage

## Objectif du projet

Construire et terminer l'application mobile arabe RTL « الإملاء القرآنية – جامع
الاستقامة بمساكن » pour la gestion des élèves, حلقات القرآن, حضور, حفظ,
évaluations du Coran, concours et suivi des parents. La source fonctionnelle
complète est [docs/Prompt_user_requirents.md](./docs/Prompt_user_requirents.md).
L'état technique vérifié et les décisions déjà prises sont décrits dans
[docs/implementation.md](./docs/implementation.md).

Ne pas présenter une maquette, des données fictives ou une réussite simulée
comme une fonctionnalité réelle. Toute fonctionnalité non livrée doit être
signalée explicitement.

## Architecture actuelle

- Expo SDK 53, React Native 0.79, TypeScript strict et Expo Router.
- Les routes sont dans [app/](./app/), les écrans dans
  [components/feature/](./components/feature/), les composants partagés dans
  [components/ui/](./components/ui/) et la mise en page dans
  [components/layout/](./components/layout/).
- Les contextes sont [contexts/](./contexts/), les hooks dans [hooks/](./hooks/)
  et l'accès métier Supabase dans [services/](./services/).
- Le client et l'authentification partagés sont dans [template/](./template/).
  Utiliser `getSupabaseClient` et les services existants plutôt que créer un
  second client.
- Les fonctions serveur Supabase sont dans [supabase/functions/](./supabase/functions/).
  La CLI Supabase déploie exclusivement ce dossier.
- [src/](./src/) contient une ancienne surface web parallèle. Ne pas y ajouter
  de logique Expo Router sans décision explicite.

## Règles fonctionnelles non négociables

- Toutes les interfaces sont en arabe RTL, mais tous les nombres affichés sont
  occidentaux `0123456789`.
- Le texte coranique vient exclusivement de Quranpedia Mushaf 7 (Qaloun).
  Ne jamais générer, normaliser, corriger ou modifier les ayahs. Ne jamais
  supposer 604 pages ou une pagination Hafs.
- Les données du mushaf sont en lecture seule côté client et l'import doit être
  vérifié côté Edge Function avant de devenir visible.
- Une évaluation conserve son édition du mushaf, son élève/groupe historique,
  sa note initiale, ses événements et ses révisions.
- Chaque alerte vaut `0.25`, chaque erreur vaut `0.50`; la note de حفظ est
  calculée côté serveur et bornée entre `0` et `20`. Le tajwid reste une note
  indépendante entre `0` et `20`.
- Une annulation d'événement ne supprime pas l'historique. Une évaluation
  brouillon ne doit jamais être visible au parent; seules les évaluations
  approuvées le sont.
- Les autorisations doivent être appliquées par Supabase/RLS et les fonctions
  serveur, pas seulement masquées dans l'interface. Un parent ne voit que ses
  enfants.
- Ne pas ajouter de Push fictif : les notifications actuelles sont internes.
  Push exige tokens, permissions et configuration FCM/APNs.
- Ne pas mettre de clé secrète dans l'application. Les variables `EXPO_PUBLIC_*`
  sont destinées aux valeurs publiques du client; les secrets restent dans les
  Edge Functions.

## Bloqueurs actuels pour Expo Go

À corriger avant de demander une visualisation :

1. Aucun logo PNG validé n'a été fourni. Les références inexistantes au logo ont
   été retirées de `app.json` afin de permettre le démarrage Expo; ajouter un
   vrai logo fourni/validé avant la publication, sans inventer l'identité
   visuelle.
2. `app/_layout.tsx` et `app/index.tsx` utilisent la route `welcome`, alors que
   le fichier est actuellement nommé `app/welocme.tsx`. Corriger le nom du
   fichier ou toutes les routes de façon cohérente.
3. La route `app/notification.tsx` importe `@/components/feature/NotificationsScreen`,
   mais le composant existant est dans `NotificationScreen.tsx`. Corriger le
   nom et conserver un `default export` de route.
4. Plusieurs écrans importent `@/components/layout/Screen`, tandis que le fichier
   est `components/layout/screen.tsx`. Uniformiser la casse pour rester
   portable hors Windows.
5. `app/_layout.tsx` importe `@expo-google-fonts/tajawal`, mais ce paquet n'est
   pas présent dans `package.json`. Ajouter la dépendance avec le gestionnaire
   utilisé et régénérer le lockfile, ou remplacer l'import par une police
   réellement disponible. Ne pas contourner l'erreur par `any`.
6. Installer les dépendances depuis `pnpm-lock.yaml` avant validation. Les
   commandes de validation échouent actuellement car `eslint` et TypeScript
   locaux ne sont pas installés.
7. Vérifier que `.env` contient réellement une URL Supabase et une clé anon
   valides dans l'environnement Expo Go. Ne jamais committer une clé secrète.

## Fonctionnalités restant à implémenter

Selon [docs/implementation.md](./docs/implementation.md), le socle actuel
couvre l'authentification, les élèves, groupes, présence, programmes,
notifications internes, concours de base et évaluations Qaloun. Restent
notamment :

- progression de ختم القرآن sans chevauchement;
- graphiques, statistiques et rapports avancés;
- gestion UI des permissions des imams assistants;
- résultats et récompenses des concours;
- correction des présences déjà approuvées;
- personnalisation du logo, des couleurs et de l'identité depuis l'administration;
- Push réel, sauvegarde automatique et restauration;
- récupération dédiée du compte imam par email;
- tests de bout en bout sur backend et appareil.

Implémenter par verticales complètes (base de données/RLS, service, hook,
écran, états d'erreur, tests), sans créer de boutons inactifs.

## Commandes de développement

Depuis la racine :

```powershell
pnpm install
pnpm exec expo start
pnpm run lint
pnpm exec tsc --noEmit
```

Pour Expo Go, lancer `pnpm exec expo start`, scanner le QR code avec Expo Go et
tester sur le même réseau. Utiliser `--tunnel` seulement si le réseau local
bloque la connexion. Les fonctions Supabase et les tables/RLS doivent être
déployées et configurées avant de tester un flux réel.

## Méthode de modification

1. Lire le prompt et `docs/implementation.md` avant toute modification.
2. Rechercher une fonction ou un composant existant avant d'en créer un autre.
3. Garder les validations et erreurs explicites en arabe; ne pas avaler les
   exceptions par des `catch` vides.
4. Respecter les `default export` des routes Expo Router et les `named exports`
   des services, hooks et composants.
5. Après chaque verticale, exécuter au minimum le lint et le type-check ciblés,
   puis tester le parcours réel sur Expo Go.
6. Mettre à jour la documentation d'implémentation lorsqu'un comportement,
   une limite ou une décision de sécurité change.
