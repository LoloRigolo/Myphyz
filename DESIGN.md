# Changer le design de Myphyz

Tout le visuel passe par trois endroits. En pratique, on ne touche presque jamais aux pages.

| Je veux changer… | Fichier |
|---|---|
| Couleurs, arrondis, ombres, styles de titres | `src/styles/theme.css` |
| Polices (et la couleur de la barre du navigateur mobile) | `src/styles/fonts.ts` |
| La forme d'un composant (bouton, champ, carte, modale…) | `src/components/ui/` |

Pour vérifier un changement d'un coup d'œil, ouvre **`/design`** (une fois connecté). Cette page n'est pas dans le menu et montre tous les composants avec le thème actuel.

## 1. `src/styles/theme.css` : les réglages

Chaque variable devient une classe Tailwind. Par exemple, `--color-surface` donne `bg-surface`, `text-surface`, `border-surface`…

- **Couleurs**
  - `bg`, `surface`, `surface-2`, `surface-3` : fonds, du plus sombre au plus clair.
  - `line` : bordures.
  - `fg`, `muted`, `faint` : textes.
  - `accent` : la couleur de marque. `accent-ink` est le texte posé dessus.
  - `danger`, `warn`, `info` : couleurs d'état.
  - `protein`, `carbs`, `fat`, `chart-*` : données. Ces couleurs ont été choisies lisibles sur fond sombre et pour les daltoniens ; vérifie-les si tu passes en thème clair.
  - `avatar-1…7` : couleurs des pastilles de profil.
- **Arrondis**
  - L'échelle `--radius-lg/xl/2xl/3xl` est utilisée partout. La modifier arrondit tout le site.
  - Les arrondis par rôle (`card`, `control`, `sheet`) s'appuient sur cette échelle.
- **Ombres** : `shadow-glow` pour le halo des boutons principaux, `shadow-fab` pour le bouton flottant. Elles suivent automatiquement `--color-accent`.
- **Styles de texte**
  - `heading` : police des titres et capitales. Retire `text-transform` pour avoir des titres en minuscules partout.
  - `text-title` : titre de section.
  - `text-kicker` : sur-titre.
  - `text-label` : libellé de donnée.
  - `text-micro` : en-têtes de colonnes.

Exemple : pour passer en accent bleu, change `--color-accent`, `--color-accent-strong` et `--color-avatar-1`. Les boutons, halos, graphiques, onglets et sélections suivent.

## 2. `src/components/ui/` : les composants de base

Tout s'importe depuis `@/components/ui`.

| Composant | Rôle |
|---|---|
| `Button`, `LinkButton`, `buttonClass` | Boutons (variantes `primary`, `secondary`, `outline`, `ghost`, `danger` ; tailles `sm`, `md`, `lg`, `icon`) |
| `IconButton`, `iconButtonClass` | Bouton carré avec une icône (`tone`, `active`, `destructive`) |
| `Input`, `Textarea`, `Select`, `SearchInput`, `NumInput` | Champs |
| `Field`, `Label`, `labelClass` | Libellé et aide d'un champ |
| `Card`, `rowClass` | Carte et ligne cliquable de liste |
| `Chip`, `chipClass`, `optionClass` | Pastilles de filtre, cases à choisir |
| `Segmented`, `LinkTabs` | Choix exclusif, onglets de sous-pages |
| `Modal`, `Sheet`, `CloseButton`, `ModalFooter` | Fenêtres modales |
| `Alert` | Messages d'erreur, d'avertissement et d'info |
| `Badge`, `Avatar`, `IconTile` | Petites pastilles |
| `Stat`, `MiniStat`, `ProgressBar` | Chiffres clés, barres de progression |
| `PageHeader`, `EmptyState`, `Logo` | Structure de page |

Règle à suivre : si un même style apparaît dans deux composants métier (`src/components/workout`, `nutrition`…), il devient un composant ou une classe partagée ici.
