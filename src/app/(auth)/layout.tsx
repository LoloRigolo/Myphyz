import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex flex-1 flex-col lg:flex-row bg-grid">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_20%_10%,rgb(198_244_50/0.12),transparent_70%)]" />
      <section className="relative flex flex-col justify-between gap-10 px-6 pt-10 pb-6 sm:px-10 lg:w-1/2 lg:py-14">
        <Logo className="text-3xl" />
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent mb-3">Carnet d&apos;entraînement</p>
          <h1 className="font-display text-5xl sm:text-7xl font-extrabold uppercase leading-[0.9]">
            Écris ton prog.
            <br />
            Tiens ta séance.
            <br />
            <span className="text-accent">Bats tes potes.</span>
          </h1>
          <p className="mt-5 max-w-md text-muted">
            Programmes, déroulé de séance avec chrono de repos, et stats de progression — reps, charges,
            temps ou distance, dans l&apos;unité que tu veux.
          </p>
        </div>
        <p className="hidden lg:block text-xs text-faint">Fait pour la salle. Marche très bien sur téléphone.</p>
      </section>
      <section className="relative flex flex-1 items-start lg:items-center justify-center px-6 pb-12 sm:px-10">
        <div className="w-full max-w-sm">{children}</div>
      </section>
    </main>
  );
}
