# Contexte central pour les agents

Ce fichier est un annuaire. Il ne décrit pas les fonctionnalités ni duplique
l'état d'avancement. Lire uniquement les fichiers indiqués pour la tâche en cours.

## Lecture obligatoire

| Besoin | Fichier |
| --- | --- |
| Règles permanentes et organisation du dépôt | Ce fichier |
| Jalons, architecture retenue, décisions et limites vérifiées | [.github/implementation.md](./.github/implementation.md) |
| Scripts disponibles | [package.json](./package.json) |
| Configuration Expo et identifiants | [app.json](./app.json) |
| Profils de build EAS | [eas.json](./eas.json) |
| Options TypeScript | [tsconfig.json](./tsconfig.json) |
| Configuration ESLint | [eslint.config.js](./eslint.config.js) |

Avant toute modification : lire `.github/implementation.md`, puis uniquement les
fichiers du domaine concerné. Ne pas présenter une fonctionnalité comme livrée
si elle n'est pas décrite comme telle dans ce document.

## Annuaire du code

| Zone | Responsabilité |
| --- | --- |
| [src/app/](./src/app/) | Routes Expo Router; les modules de route utilisent `default export`. |
| [src/features/](./src/features/) | Verticales métier (`components`, `hooks`, `context`, `services`). |
| [src/components/](./src/components/) | Interface réutilisable sans logique métier. |
| [src/shared/](./src/shared/) | Comportements partagés entre verticales. |
| [src/infrastructure/](./src/infrastructure/) | Supabase, authentification, Push. |
| [src/contexts/](./src/contexts/), [src/hooks/](./src/hooks/), [src/services/](./src/services/) | État partagé global, principalement le Qur'an. |
| [supabase/migrations/](./supabase/migrations/) | Schéma, RLS et RPC PostgreSQL. |
| [supabase/functions/](./supabase/functions/) | Fonctions Edge. |

Règle de placement : une verticale utilise `src/features/<domaine>/`; plusieurs
verticales utilisent `src/shared/`; Supabase/authentification utilisent
`src/infrastructure/`; le rendu sans métier utilise `src/components/`.

## Règles non négociables

- Interfaces arabe RTL, nombres occidentaux `0123456789`.
- Texte coranique uniquement depuis Quranpedia Mushaf 7 (Qaloun), sans génération,
  normalisation ou correction du texte source.
- Client Supabase unique via `getSupabaseClient` depuis
  `src/infrastructure/supabase`.
- Autorisations RLS/RPC côté serveur; masquer un bouton ne remplace pas
  l'autorisation.
- Alertes `0.25`, erreurs `0.50`; mémorisation serveur bornée entre `0` et `20`;
  tajwid indépendant.
- Historique des évaluations conservé, y compris annulations et révisions.
- Aucun secret dans `EXPO_PUBLIC_*`, `.env` ou le code client.
- Rechercher un composant/service existant avant d'en créer un autre.

## Routes selon la tâche

| Tâche | Lire en premier |
| --- | --- |
| Navigation ou écran | Route correspondante sous `src/app/`, puis verticale sous `src/features/`. |
| Authentification ou session | [src/infrastructure/auth/](./src/infrastructure/auth/) |
| Supabase ou RLS | Migration/RPC concernée sous `supabase/migrations/`, puis service client. |
| Fonction Edge | Dossier correspondant sous `supabase/functions/`, puis service appelant. |
| Qur'an ou mushaf | [.github/implementation.md](./.github/implementation.md), puis `src/contexts/`, `src/services/`, `supabase/migrations/0003_quran_catalog.sql`, `supabase/functions/import-qaloun/`. |
| Évaluations | `src/features/evaluations/`, puis `supabase/migrations/0009_evaluations.sql`. |
| Présence | `src/features/attendance/` et migrations/RPC de présence. |
| Élèves ou groupes | `src/features/students/`, `src/features/groups/` et migrations associées. |
| Notifications ou Push | `src/infrastructure/push/`, `src/features/notifications/`, migration `0012` et fonction `dispatch-push`. |

## Vérification obligatoire de Supabase

Avant toute commande ou modification concernant Supabase, vérifier d'abord l'état
réel du projet lié et de la base distante:

```powershell
pnpm exec supabase status
pnpm exec supabase migration list --linked
pnpm exec supabase db push --remote --dry-run
```

Ne proposer et ne lancer une migration SQL que lorsque l'état distant a été vérifié.
Ne pas supposer qu'une migration locale est appliquée ni qu'un conflit n'existe pas.
Avant `db push --remote`, comparer les migrations locales aux migrations déjà
enregistrées; vérifier les numéros en double, les migrations non appliquées et les
modifications déjà présentes sur le serveur.

Après une modification locale validée, appliquer uniquement les migrations manquantes:

```powershell
pnpm exec supabase db push --remote
```

Utiliser `--include-all` uniquement après confirmation explicite qu'il doit être
appliqué à toutes les migrations locales antérieures encore absentes de la base.
Ne jamais corriger un conflit de migration par renommage, édition SQL ou SQL manuel
tant que l'état distant n'a pas été audité.

## Commandes

```powershell
pnpm install
pnpm exec expo start
pnpm exec expo start --android
pnpm exec expo start --ios
pnpm exec expo start --web
pnpm run lint
pnpm exec tsc --noEmit
```

Il n'existe aucun runner Jest, Vitest ou Detox et aucun fichier test/spec.
La validation disponible est lint, TypeScript, exécution Expo et contrôles
SQL/appareil décrits dans [.github/implementation.md](./.github/implementation.md).

Après une modification Supabase :

```powershell
pnpm exec supabase db push
pnpm exec supabase functions deploy import-qaloun
pnpm exec supabase functions deploy guardian-access
pnpm exec supabase functions deploy assistant-access
pnpm exec supabase functions deploy dispatch-push
```
