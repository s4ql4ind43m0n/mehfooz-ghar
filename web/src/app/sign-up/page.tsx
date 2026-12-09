import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { signUp } from "../sign-in/actions";

export const metadata = { title: "Create an account | Mehfooz Ghar" };

export default function SignUp() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="font-display text-3xl font-bold">Create a client account</h1>
      <AuthForm action={signUp} submit="Create account" fields={[
        { name: "fullName", label: "Full name", type: "text", autoComplete: "name" },
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password (at least 10 characters)", type: "password", autoComplete: "new-password" },
      ]} />
      <p className="text-sm text-ink-700">Already have an account? <Link href="/sign-in" className="text-primary-700 underline">Log in</Link></p>
    </div>
  );
}
