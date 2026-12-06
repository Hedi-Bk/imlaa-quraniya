# Installer le schéma de l'application sur PostgreSQL

Le script [`install.sql`](./install.sql) regroupe les migrations Supabase actuellement présentes dans `supabase/migrations/`. Sur une base PostgreSQL neuve, il recrée les **20 tables métier `q_*`**, les fonctions SQL/RPC, les règles RLS/policies et les mises à jour de schéma qui composent le modèle Supabase actuel.

Il traite aussi deux dépendances Supabase minimales :

- `auth.users` et `auth.uid()` sont représentés par une table d'identités et un contexte d'utilisateur transmis par le backend.
- `storage.buckets` est représenté uniquement comme registre de bucket. PostgreSQL ne stocke pas les fichiers de police : le backend doit utiliser un stockage objet ou un répertoire protégé.

Ce script est destiné à une **base neuve**, pas à une base déjà migrée. Il ne modifie pas Supabase et n'importe pas les comptes ni les données existantes. Il ne met pas en place à lui seul un serveur d'authentification, une API HTTP, ou le remplacement du client Expo.

## Tables métier créées

Le nombre des tables métier est 20 :

- Base de l'application (12) : `q_institutions`, `q_memberships`, `q_groups`, `q_students`, `q_guardian_links`, `q_sessions`, `q_attendance`, `q_programs`, `q_notifications`, `q_competitions`, `q_notes`, `q_audit`.
- Catalogue Mushaf (3) : `q_mushaf_editions`, `q_quran_surahs`, `q_quran_ayahs`.
- Permissions des assistants (2) : `q_assistant_permissions`, `q_assistant_groups`.
- Évaluations (3) : `q_evaluations`, `q_evaluation_events`, `q_evaluation_revisions`.

Le script crée en plus `auth.users` et `storage.buckets` comme compatibilité minimale; ces deux tables ne font pas partie des 20 tables métier.

## Exécution

Conditions :

1. Une instance PostgreSQL neuve, en UTF-8.
2. `psql` installé.
3. Un utilisateur PostgreSQL autorisé à créer des extensions, schémas, rôles, tables, fonctions et policies RLS.
4. Une adresse de connexion gardée hors du dépôt et de l'application.

Dans PowerShell, définissez la variable d'environnement avec les identifiants de votre serveur, puis exécutez :

```powershell
$env:TARGET_DATABASE_URL = "postgresql://UTILISATEUR:MOT_DE_PASSE@HOTE:5432/NOM_BASE"
psql "$env:TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f "docs\postgresql-migration\install.sql"
```

Le script contient les migrations dans l'ordre et conserve les deux migrations `0007` distinctes. Si une étape échoue, `ON_ERROR_STOP=1` arrête `psql`; ne relancez pas aveuglément le script sur une base partiellement installée. Utilisez une base neuve pour une nouvelle tentative. Le fichier est du SQL regroupé et peut aussi être exécuté depuis un éditeur SQL PostgreSQL compatible, à condition d'avoir les privilèges requis.

## Authentication et RLS : adaptation obligatoire du backend

PostgreSQL fournit les rôles et RLS, mais pas le service Supabase Auth. Le script crée les rôles SQL `anon`, `authenticated` et `service_role` comme cibles des grants. Ce sont des rôles `NOLOGIN`; configurez votre backend pour vérifier les sessions avec un fournisseur d'identité puis exécuter chaque requête utilisateur dans une transaction qui :

1. utilise le rôle SQL approprié (`authenticated` ou `service_role`);
2. fixe, **après validation du jeton côté serveur**, l'identifiant vérifié avec `SET LOCAL request.jwt.claim.sub = 'UUID'`;
3. exécute les requêtes applicatives avant la fin de la transaction.

Ne laissez pas l'application mobile se connecter directement à PostgreSQL et ne lui permettez jamais de choisir elle-même le UUID transmis à `auth.uid()`. Cela contournerait l'authentification et les politiques. Accordez à votre rôle de connexion backend l'appartenance au rôle SQL utilisé, selon les règles de votre hébergeur.

La table `auth.users` est seulement une table de correspondance des identifiants externes pour satisfaire les clés étrangères. Elle n'enregistre aucun mot de passe et ne fournit ni inscription, ni connexion, ni réinitialisation de mot de passe. Synchronisez-y les UUID issus de votre fournisseur d'identité.

## Ce que le SQL reprend et ce qu'il ne peut pas remplacer

Le script conserve les fonctions SQL des migrations, notamment `q_setup`, `q_approve_attendance`, `q_publish_program`, `q_assistant_can`, `q_set_assistant_permissions`, `q_create_evaluation`, `q_add_evaluation_event`, `q_undo_evaluation_event`, `q_commit_evaluation`, `q_visible_evaluations` et `q_finalize_mushaf`. Il conserve également leurs règles et contrôles RLS définis dans les migrations.

Les Edge Functions ne sont pas des fonctions PostgreSQL et ne sont donc pas converties en SQL :

- `supabase/functions/import-qaloun/index.ts` doit être portée en tâche serveur/API. Elle télécharge et vérifie l'API Quranpedia, importe les données par lots et stocke la police.
- `supabase/functions/assistant-access/index.ts` et `guardian-access/index.ts` doivent être portées en endpoints backend sécurisés, car elles créent et administrent des comptes Auth.
- Les données de configuration (variables secrètes Supabase, stockage et URL) ne sont pas copiées.

Le téléchargement HTTP depuis Quranpedia, la validation de la réponse, le calcul du SHA-256 et l'insertion des 114 sourates/ayahs ne peuvent pas être reproduits par une requête SQL portable seule. Après installation du schéma, il faut exécuter un importeur serveur adapté à PostgreSQL. Le code actuel à utiliser comme référence est [`supabase/functions/import-qaloun/index.ts`](../../supabase/functions/import-qaloun/index.ts); les migrations de structure sont incluses depuis [`supabase/migrations/`](../../supabase/migrations/).

## Vérification après installation

Compter les tables métier :

```sql
select count(*) as q_table_count
from information_schema.tables
where table_schema = 'public'
  and table_type = 'BASE TABLE'
  and table_name like 'q\_%' escape '\';
```

Le résultat attendu après installation du schéma est `20`.

Vérifier que les fonctions principales sont présentes :

```sql
select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_type = 'FUNCTION'
  and routine_name like 'q\_%' escape '\'
order by routine_name;
```

Après avoir porté et exécuté l'importeur Quranpedia, vérifier le catalogue :

```sql
select count(*) as surah_count
from public.q_quran_surahs
where edition_id = (
  select mushaf_edition_id
  from public.q_institutions
  limit 1
);
```

Le résultat attendu est `114`. Les nombres d'ayahs et de pages doivent être ceux vérifiés depuis la réponse Mushaf 7, pas des constantes reprises d'une édition différente.

## Sources pour auditer l'installation

`install.sql` est construit à partir des 12 migrations du dépôt : `0001_core_mvp.sql`, `0002_group_surahs.sql`, `0003_quran_catalog.sql`, `0004_mushaf_id_type.sql`, `0005_assistant_permissions.sql`, `0006_fix_rls_recursion.sql`, `0007_custom_dashboard_settings.sql`, `0007_guardian_group_visibility.sql`, `0008_default_institution_phone.sql`, `0009_evaluations.sql`, `0010_guardian_evaluation_archive.sql` et `0011_fix_guardian_evaluation_visibility.sql`.

La procédure est préparatoire : le script crée le schéma et les fonctions PostgreSQL, mais ne migre pas les données Supabase, n'importe pas le Mushaf, ne déploie pas l'API et ne modifie pas le code client.
