# Contexte de l'agent de codage

## Objectif du projet

Construire et terminer l'application mobile arabe RTL « الإملاء القرآنية – جامع
الاستقامة بمساكن » pour la gestion des élèves, حلقات القرآن, حضور, حفظ,
évaluations du Coran, concours et suivi des parents. La source fonctionnelle
complète est [docs/Prompt_user_requirements.md](./docs/Prompt_user_requirements.md).
L'état technique vérifié et les décisions déjà prises sont décrits dans
[docs/implementation.md](./docs/implementation.md).

Ne pas présenter une maquette, des données fictives ou une réussite simulée
comme une fonctionnalité réelle. Toute fonctionnalité non livrée doit être
signalée explicitement.

## Architecture actuelle

- Expo SDK 58, React Native 0.88, TypeScript strict et Expo Router.
- Le code client actif est dans [src/](./src/). La nomenclature décrit la
  responsabilité du dossier, pas l'historique du projet :

| Dossier | Responsabilité |
| --- | --- |
| [src/app/](./src/app/) | Routes Expo Router uniquement (layouts et `default export`), sans logique métier. |
| [src/features/](./src/features/) | Une verticale métier complète par dossier (`evaluations`, `students`, `attendance`…), avec ses `components/`, `hooks/`, `context/` et `services/` privés. |
| [src/components/ui/](./src/components/ui/) | Design system réutilisable, sans métier et sans Supabase (`Button`, `Card`, `Field`, `ChoicePicker`). |
| [src/components/layout/](./src/components/layout/) | Coquille d'écran commune (`Screen`). |
| [src/shared/feedback/](./src/shared/feedback/) | Alertes et toasts partagés (ancien `template/ui`). |
| [src/infrastructure/supabase/](./src/infrastructure/supabase/) | Client et configuration Supabase uniques (ancien `template/core`). |
| [src/infrastructure/auth/](./src/infrastructure/auth/) | Session, `useAuth`, `AuthProvider`, `AuthRouter` (ancien `template/auth`). |
| [src/contexts/](./src/contexts/), [src/hooks/](./src/hooks/), [src/services/](./src/services/) | Uniquement ce qui est global à plusieurs verticales (`QuranContext`, `useQuran`, `quranService`). |

- Règle de placement : un fichier utilisé par une seule verticale va dans
  `src/features/<domaine>/` ; utilisé par plusieurs verticales, il va dans
  `src/shared/` ; s'il parle à Supabase ou à l'authentification, il va dans
  `src/infrastructure/` ; s'il dessine sans métier, il va dans `src/components/`.
- Le dossier `template/` n'existe plus : son nom décrivait un point de départ,
  pas une couche technique. `components/feature/evaluation` n'existe plus non
  plus : tout le module d'évaluation est dans `src/features/evaluations/`.
- Utiliser `getSupabaseClient` depuis `src/infrastructure/supabase` et les
  services existants plutôt que créer un second client.
- Les fonctions serveur Supabase sont dans [supabase/functions/](./supabase/functions/).
  La CLI Supabase déploie exclusivement ce dossier.
- Les fichiers de configuration et les outils de développement restent à la
  racine. Expo Router détecte automatiquement [src/app/](./src/app/).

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

## Publication et configuration

- Garder les secrets exclusivement côté serveur; ne jamais committer `.env`.
- Appliquer les migrations et déployer les fonctions de `supabase/` avant de
  valider les parcours connectés sur Expo Go.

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

Depuis la racine (les sources Expo Router sont dans `src/`) :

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
