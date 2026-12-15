"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Card, Field, Input } from "@/components/ui";
import { signIn, signUp } from "@/lib/auth-client";

export function AuthForm({ mode, inviteRequired = false }: { mode: "login" | "signup"; inviteRequired?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");

    const res =
      mode === "login"
        ? await signIn.email({ email, password })
        : await signUp.email(
            { email, password, name: String(f.get("name") ?? "").trim() },
            { headers: { "x-invite-code": String(f.get("invite") ?? "") } },
          );

    if (res.error) {
      setPending(false);
      setError(translate(res.error.code, res.error.message));
      return;
    }
    const next = params.get("next");
    router.replace(next && next.startsWith("/") ? next : "/");
    router.refresh();
  }

  return (
    <Card className="p-6 sm:p-7 bg-surface/90 backdrop-blur">
      <h2 className="font-display text-3xl font-bold uppercase">
        {mode === "login" ? "Connexion" : "Créer un compte"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {mode === "login" ? "Content de te revoir." : "Rejoins l'équipe en 30 secondes."}
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {mode === "signup" && (
          <Field label="Pseudo" htmlFor="name">
            <Input id="name" name="name" required maxLength={40} autoComplete="nickname" placeholder="Lolo" />
          </Field>
        )}
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder="toi@exemple.fr" />
        </Field>
        <Field label="Mot de passe" htmlFor="password" hint={mode === "signup" ? "8 caractères minimum" : undefined}>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </Field>
        {mode === "signup" && inviteRequired && (
          <Field label="Code d'invitation" htmlFor="invite" hint="Demande-le à un pote déjà inscrit">
            <Input id="invite" name="invite" required autoComplete="off" />
          </Field>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            Pas encore de compte ?{" "}
            <Link href="/signup" className="text-accent hover:underline">
              Inscris-toi
            </Link>
          </>
        ) : (
          <>
            Déjà inscrit ?{" "}
            <Link href="/login" className="text-accent hover:underline">
              Connecte-toi
            </Link>
          </>
        )}
      </p>
    </Card>
  );
}

function translate(code: string | undefined, fallback: string | undefined) {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Email ou mot de passe incorrect.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Un compte existe déjà avec cet email.";
    case "PASSWORD_TOO_SHORT":
      return "Mot de passe trop court (8 caractères min).";
    default:
      return fallback ?? "Une erreur est survenue.";
  }
}
