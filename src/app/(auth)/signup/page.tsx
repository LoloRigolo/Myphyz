import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata = { title: "Inscription" };

export default async function SignupPage() {
  await connection(); // lit SIGNUP_CODE à l'exécution, pas au build
  return (
    <Suspense>
      <AuthForm mode="signup" inviteRequired={Boolean(process.env.SIGNUP_CODE)} />
    </Suspense>
  );
}
