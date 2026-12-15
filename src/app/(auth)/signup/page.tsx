import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata = { title: "Inscription" };

export default function SignupPage() {
  return (
    <Suspense>
      <AuthForm mode="signup" inviteRequired={Boolean(process.env.SIGNUP_CODE)} />
    </Suspense>
  );
}
