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

1. **Crée les bases Turso** : une pour la production, une pour les previews (branche `dev`), pour ne jamais tester sur les vraies données.
   ```bash
   turso db create myphyz
   turso db create myphyz-preview
   turso db show myphyz --url        # → TURSO_DATABASE_URL
   turso db tokens create myphyz     # → TURSO_AUTH_TOKEN
   ```
2. **Importe le repo dans Vercel** (preset Next.js, rien à changer dans les commandes).
3. **Variables d'environnement** (Settings → Environment Variables) :

   | Variable | Production | Preview |
   | --- | --- | --- |
   | `TURSO_DATABASE_URL` | URL de `myphyz` | URL de `myphyz-preview` |
   | `TURSO_AUTH_TOKEN` | token de `myphyz` | token de `myphyz-preview` |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` | un autre secret |
   | `BETTER_AUTH_URL` | `https://ton-domaine` | *(laisser vide)* |
   | `SIGNUP_CODE` | ton code d'invitation | idem ou vide |

   En preview, laisse `BETTER_AUTH_URL` vide : les URL de preview sont autorisées automatiquement via les variables système Vercel (`VERCEL_URL`, `VERCEL_BRANCH_URL`).

4. **Workflow** : on développe sur `dev` → Vercel crée une preview → on teste → on merge dans `main` → production.
