import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { signIn } from "./actions";

export const metadata = { title: "Log in | Mehfooz Ghar" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="font-display text-3xl font-bold">Log in</h1>
      <AuthForm action={signIn} submit="Log in" next={next} fields={[
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ]} />
      <p className="text-sm text-ink-700">New here? <Link href="/sign-up" className="text-primary-700 underline">Create a client account</Link>. Workers join through an <Link href="/apply" className="text-primary-700 underline">application reviewed by HR</Link>.</p>
    </div>
  );
}
