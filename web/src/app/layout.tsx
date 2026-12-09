import type { Metadata } from "next";
import Link from "next/link";
import { Inter, Manrope } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { homeFor, roleFromClaims } from "@/lib/roles";
import { signOut } from "./sign-in/actions";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: "Mehfooz Ghar: verified home care and home staff",
  description: "Hire HR-verified nurses, caregivers and home staff in Lahore.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const role = roleFromClaims(claims);

  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 bg-white px-3 py-2 rounded">
          Skip to content
        </a>
        <header className="border-b border-ink-300 bg-white">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3" aria-label="Main">
            <Link href="/" className="font-display text-lg font-bold text-primary-900">Mehfooz Ghar</Link>
            <Link href="/services" className="text-sm text-ink-700 hover:text-primary-700">Services</Link>
            <Link href="/apply" className="text-sm text-ink-700 hover:text-primary-700">Work with us</Link>
            <div className="ml-auto flex items-center gap-3">
              {claims?.sub ? (
                <>
                  <Link href={homeFor(role)} className="text-sm text-ink-700 hover:text-primary-700">My account</Link>
                  <form action={signOut}>
                    <button className="rounded-lg border border-ink-300 px-3 py-1.5 text-sm">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/sign-in" className="text-sm text-ink-700 hover:text-primary-700">Log in</Link>
                  <Link href="/services" className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-900">
                    Find a Muhafiz
                  </Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 py-10">{children}</main>
        <footer className="border-t border-ink-300 py-6 text-center text-xs text-ink-500">
          Demo build with synthetic data. Not a live service.
        </footer>
      </body>
    </html>
  );
}
