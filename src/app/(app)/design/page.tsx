import { Dumbbell, Plus, Trash2 } from "lucide-react";
import { ColumnChart } from "@/components/charts/charts";
import { MacroLine, MACROS, MacroMeter } from "@/components/nutrition/macro-ui";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  chipClass,
  EmptyState,
  Field,
  IconButton,
  IconTile,
  Input,
  LinkButton,
  MiniStat,
  PageHeader,
  ProgressBar,
  SearchInput,
  Select,
  Stat,
  Textarea,
} from "@/components/ui";
import { DesignDemo } from "./demo";

export const metadata = { title: "Design" };

const COLORS = ["bg", "surface", "surface-2", "surface-3", "line", "fg", "muted", "faint", "accent", "accent-strong", "danger", "warn", "info", "protein", "carbs", "fat", "chart-mark"];

/** Vitrine des composants : pour vérifier d'un coup d'œil un changement de thème (src/styles/theme.css). */
export default function DesignPage() {
  return (
    <div className="space-y-10 pb-16">
      <PageHeader kicker="Thème" title="Design" />

      <Section title="Couleurs">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {COLORS.map((c) => (
            <div key={c} className="overflow-hidden rounded-control border border-line">
              <div className="h-12" style={{ background: `var(--color-${c})` }} />
              <p className="truncate bg-surface px-2 py-1 text-xs text-muted">{c}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Textes">
        <Card className="space-y-3 p-5">
          <p className="text-kicker text-accent">text-kicker</p>
          <p className="heading text-5xl font-extrabold leading-none">heading 5xl</p>
          <h2 className="text-title">text-title</h2>
          <p className="text-label text-muted">text-label</p>
          <p className="text-micro text-faint">text-micro</p>
          <p>Texte courant</p>
          <p className="text-sm text-muted">Texte secondaire</p>
          <p className="text-xs text-faint">Texte tertiaire</p>
        </Card>
      </Section>

      <Section title="Boutons">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Primaire</Button>
          <Button variant="secondary">Secondaire</Button>
          <Button variant="outline">Contour</Button>
          <Button variant="ghost">Discret</Button>
          <Button variant="danger">
            <Trash2 className="h-4 w-4" /> Danger
          </Button>
          <Button disabled>Désactivé</Button>
          <LinkButton href="/design" variant="secondary" size="sm">
            Lien petit
          </LinkButton>
          <Button size="lg">
            <Plus className="h-4 w-4" /> Grand
          </Button>
          <Button size="icon" aria-label="Ajouter">
            <Plus className="h-5 w-5" />
          </Button>
          <IconButton label="Icône">
            <Dumbbell className="h-4 w-4" />
          </IconButton>
          <IconButton label="Icône active" active>
            <Dumbbell className="h-4 w-4" />
          </IconButton>
          <IconButton label="Supprimer" tone="faint" destructive>
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </div>
      </Section>

      <Section title="Champs">
        <Card className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Texte" htmlFor="d-input" hint="Aide sous le champ">
            <Input id="d-input" placeholder="Placeholder" />
          </Field>
          <Field label="Liste" htmlFor="d-select">
            <Select id="d-select" defaultValue="b">
              <option value="a">Option A</option>
              <option value="b">Option B</option>
            </Select>
          </Field>
          <Field label="Recherche">
            <SearchInput placeholder="Chercher…" aria-label="Chercher" />
          </Field>
          <Field label="Zone de texte" htmlFor="d-area">
            <Textarea id="d-area" placeholder="Notes…" className="min-h-11" />
          </Field>
        </Card>
      </Section>

      <Section title="Interactions">
        <DesignDemo />
      </Section>

      <Section title="Messages et pastilles">
        <div className="space-y-3">
          <Alert>Erreur : quelque chose s&apos;est mal passé.</Alert>
          <Alert tone="warn">Attention : valeur inhabituelle.</Alert>
          <Alert tone="info" role="status">
            Info : produit trouvé sur Open Food Facts.
          </Alert>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>neutre</Badge>
            <Badge tone="accent">accent</Badge>
            <Badge tone="danger">danger</Badge>
            <Badge tone="info">info</Badge>
            <span className={chipClass({ active: true, variant: "solid", size: "md" })}>Filtre actif</span>
            <span className={chipClass({ active: false, variant: "solid", size: "md" })}>Filtre</span>
            <Avatar name="Lolo Rigolo" size="sm" />
            <Avatar name="Lexx" />
            <Avatar name="Pote" size="lg" />
            <IconTile>
              <Dumbbell className="h-5 w-5" />
            </IconTile>
            <IconTile tone="soft">
              <Dumbbell className="h-5 w-5" />
            </IconTile>
            <IconTile tone="solid" size="lg">
              <Dumbbell className="h-5 w-5" />
            </IconTile>
          </div>
        </div>
      </Section>

      <Section title="Chiffres et progression">
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Séances" value={4} unit="cette sem." sub="+1 vs la semaine dernière" />
          <Stat label="Volume" value="12,4" unit="t" />
          <Card className="space-y-3 p-4">
            <MiniStat label="Durée" value={62} unit="min" />
          </Card>
        </div>
        <Card className="mt-3 space-y-4 p-5">
          <ProgressBar value={0.62} className="h-3" />
          <ProgressBar value={1} tone="warn" className="h-1.5" />
          {MACROS.map((m, i) => (
            <MacroMeter key={m.key} label={m.label} color={m.color} value={[120, 210, 55][i]} target={[160, 250, 70][i]} />
          ))}
          <MacroLine m={{ protein: 32, carbs: 48, fat: 12 }} />
        </Card>
      </Section>

      <Section title="Graphique">
        <Card className="p-5">
          <ColumnChart
            ariaLabel="Exemple"
            valueKind={{ kind: "count", one: "séance", many: "séances" }}
            data={["L", "M", "M", "J", "V", "S", "D"].map((d, i) => ({
              key: String(i),
              axisLabel: d,
              tipLabel: d,
              value: [2, 0, 1, 3, 1, 0, 2][i],
              highlight: i === 6,
            }))}
          />
        </Card>
      </Section>

      <Section title="État vide">
        <EmptyState icon={<Dumbbell className="h-6 w-6" />} title="Rien ici" action={<Button>Créer</Button>}>
          Petit texte d&apos;explication sous le titre.
        </EmptyState>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-title">{title}</h2>
      {children}
    </section>
  );
}
