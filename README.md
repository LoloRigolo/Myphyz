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

## En local

```bash
pnpm install
cp .env.example .env.local   # puis génère BETTER_AUTH_SECRET
cp .env.local .env           # drizzle-kit et le script de migration lisent .env
pnpm db:migrate              # crée local.db
pnpm dev
```

En local, `TURSO_DATABASE_URL=file:local.db` suffit : pas besoin de compte Turso.

## Base de données

| Commande | Rôle |
| --- | --- |
| `pnpm db:generate` | génère une migration SQL après une modif de `src/db/schema.ts` |
| `pnpm db:migrate` | applique les migrations sur la base de `TURSO_DATABASE_URL` |
| `pnpm db:studio` | ouvre Drizzle Studio |

`pnpm build` applique aussi les migrations avant `next build` : chaque déploiement Vercel met donc sa base à jour tout seul.

## Déploiement (Vercel + Turso)

Tout passe par GitHub Actions (`.github/workflows/deploy.yml`) : lint + types, puis `vercel build` (qui applique les migrations Turso) et `vercel deploy`.

| Branche | Déploiement | Base Turso |
| --- | --- | --- |
| `dev` | **Preview** (URL affichée dans le résumé du run, onglet *Actions*) | `myphyz-preview` |
| `main` | **Production** | `myphyz` |

Les déploiements Git automatiques de Vercel sont coupés (`vercel.json`) : aucune autre branche ne part sur Vercel.

Workflow : on pousse sur `dev` → on teste la preview → on merge dans `main` → prod.

### Mise en place (une seule fois)

1. **Deux bases Turso** (sur app.turso.tech, ou avec le CLI), pour ne jamais tester sur les vraies données :
   ```bash
   turso db create myphyz            # prod
   turso db create myphyz-preview    # preview (branche dev)
   turso db show <nom> --url         # → TURSO_DATABASE_URL
   turso db tokens create <nom>      # → TURSO_AUTH_TOKEN
   ```
2. **Projet Vercel** : crée-le (import du repo ou `npx vercel link` en local), preset Next.js.
3. **Variables d'environnement Vercel** (Settings → Environment Variables) :

   | Variable | Production | Preview |
   | --- | --- | --- |
   | `TURSO_DATABASE_URL` | URL de `myphyz` | URL de `myphyz-preview` |
   | `TURSO_AUTH_TOKEN` | token de `myphyz` | token de `myphyz-preview` |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` | un autre secret |
   | `BETTER_AUTH_URL` | `https://ton-domaine` | *(ne pas définir)* |
   | `SIGNUP_CODE` | ton code d'invitation | idem ou vide |

   - Ne coche pas « Sensitive » sur `TURSO_*` : le workflow doit pouvoir les récupérer (`vercel pull`) pour lancer les migrations pendant le build.
   - En preview, ne définis pas `BETTER_AUTH_URL` : l'URL de chaque preview est autorisée automatiquement (`VERCEL_URL`).
   - Les previews sont protégées par la connexion Vercel (Deployment Protection) : parfait pour tester toi-même. Pour les ouvrir à tes potes, désactive-la dans Settings → Deployment Protection.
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

Un run peut aussi être relancé à la main depuis l'onglet *Actions* (« Run workflow »).
