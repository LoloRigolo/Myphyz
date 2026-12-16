# Myphyz

Carnet de muscu entre potes : on écrit ses programmes, on suit sa séance en direct (chrono de repos, séries pré-remplies), et on regarde ses stats et celles des autres.

**Stack** : Next.js 16 (App Router, Server Actions) · Turso (libSQL) · Drizzle ORM · Better Auth · Tailwind CSS 4

## Fonctionnalités

- **Exercices** avec des mesures au choix et l'unité de ton choix : reps, charge (kg / lb), durée (s / min), distance (m / km), ou une mesure perso (cal, étages…). Les valeurs sont stockées en unités de base : changer l'unité d'un exo convertit tout son historique.
- **Programmes** : séances types avec séries, objectifs et repos par exo.
- **Séance en direct** : séries pré-remplies (objectif du programme, sinon ta dernière perf), colonne « précédent », ✓ pour valider « comme prévu », chrono de repos (bip + vibration), sauvegarde automatique, écran qui reste allumé.
- **Historique**, avec possibilité d'ajouter une séance oubliée après coup.
- **Stats** : séances et volume par semaine, séries par muscle, records, courbe de progression par exo (1RM estimé, charge, reps, durée ou distance selon l'exo).
- **Potes** : classement de la semaine, fil d'activité, profils, copie des programmes des autres.

> Tous les inscrits voient les séances de tout le monde : c'est fait pour un petit groupe. Mets un `SIGNUP_CODE` pour que seuls tes potes puissent s'inscrire.

## Design

Couleurs, polices, arrondis et composants de base sont centralisés : voir [DESIGN.md](DESIGN.md). La page `/design` montre tous les composants avec le thème actuel.

## En local

```bash
pnpm install
cp .env.example .env.local   # puis génère BETTER_AUTH_SECRET
cp .env.local .env           # drizzle-kit et le script de migration lisent .env
pnpm db:migrate              # crée local.db
pnpm dev
```

En local, `TURSO_DATABASE_URL=file:local.db` suffit : pas besoin de compte Turso.

## Tests et vérifications

```bash
pnpm test        # tests unitaires (Vitest), fichiers src/**/*.test.ts
pnpm test:watch  # en continu pendant le dev
pnpm lint        # ESLint, zéro avertissement toléré
pnpm check       # lint + types + tests, comme la CI
```

Chaque pull request vers `dev` ou `main` lance `.github/workflows/ci.yml` : lint, types, tests unitaires et build. Les déploiements (preprod sur `dev`, prod sur `main`) relancent les mêmes vérifications avant de publier.

## App iPhone

Une app iOS (Capacitor) qui charge le site est construite par `.github/workflows/ios.yml` : Myphyz β (preprod) depuis `dev`, Myphyz (prod) depuis `main`. Téléchargement et installation : [mobile/README.md](mobile/README.md).

## Base de données

| Commande | Rôle |
| --- | --- |
| `pnpm db:generate` | génère une migration SQL après une modif de `src/db/schema.ts` |
| `pnpm db:migrate` | applique les migrations sur la base de `TURSO_DATABASE_URL` |
| `pnpm db:studio` | ouvre Drizzle Studio |

`pnpm build` applique aussi les migrations avant `next build` : chaque déploiement Vercel met donc sa base à jour tout seul.

## Déploiement (Vercel + Turso)

La prod se déploie **uniquement depuis `main`**, via GitHub Actions (`.github/workflows/deploy.yml`) :
lint + types, puis `vercel build` (qui applique les migrations Turso) et `vercel deploy --prod`.
Les déploiements Git automatiques de Vercel sont coupés (`vercel.json`) : aucune autre branche ne part sur Vercel.

Workflow : on développe sur `dev` et on teste en local (`pnpm dev`), puis on merge dans `main` → déploiement en prod.

### Mise en place (une seule fois)

1. **Base Turso de prod**
   ```bash
   turso db create myphyz
   turso db show myphyz --url        # → TURSO_DATABASE_URL
   turso db tokens create myphyz     # → TURSO_AUTH_TOKEN
   ```
2. **Projet Vercel** : crée-le (import du repo ou `npx vercel link` en local), preset Next.js.
3. **Variables d'environnement Vercel** (Settings → Environment Variables, environnement *Production*) :

   | Variable | Valeur |
   | --- | --- |
   | `TURSO_DATABASE_URL` | URL de la base |
   | `TURSO_AUTH_TOKEN` | token de la base |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
   | `BETTER_AUTH_URL` | `https://ton-domaine` |
   | `SIGNUP_CODE` | ton code d'invitation |

   Ne coche pas « Sensitive » sur `TURSO_*` : le workflow doit pouvoir les récupérer (`vercel pull`) pour lancer les migrations pendant le build.
4. **Secrets GitHub** (repo → Settings → Secrets and variables → Actions) :

   | Secret | Où le trouver |
   | --- | --- |
   | `VERCEL_TOKEN` | vercel.com → Account Settings → Tokens |
   | `VERCEL_ORG_ID` | `.vercel/project.json` après `npx vercel link` (`orgId`) |
   | `VERCEL_PROJECT_ID` | `.vercel/project.json` (`projectId`) |

   Avec le CLI `gh` :
   ```bash
   gh secret set VERCEL_TOKEN
   gh secret set VERCEL_ORG_ID --body "<orgId>"
   gh secret set VERCEL_PROJECT_ID --body "<projectId>"
   ```

Le workflow peut aussi être relancé à la main depuis l'onglet *Actions* (« Run workflow »).
