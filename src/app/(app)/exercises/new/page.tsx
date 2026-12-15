import { ExerciseForm } from "@/components/exercises/exercise-form";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Nouvel exercice" };

export default function NewExercisePage() {
  return (
    <div className="max-w-2xl">
      <PageHeader kicker="Bibliothèque" title="Nouvel exo" />
      <ExerciseForm />
    </div>
  );
}
