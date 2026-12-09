import Link from "next/link";

export const metadata = { title: "Application received | Mehfooz Ghar" };

export default function Submitted() {
  return (
    <div className="mx-auto max-w-xl space-y-4 rounded-2xl bg-white p-8 shadow-sm">
      <h1 className="font-display text-2xl font-bold">Application received</h1>
      <p className="text-ink-700">Our HR team will contact you by phone to arrange the identity check and an interview.</p>
      <ol className="list-decimal space-y-1 pl-5 text-ink-700">
        <li>HR reviews your application.</li>
        <li>HR checks your CNIC and interviews you.</li>
        <li>If approved, <Link href="/sign-up" className="text-primary-700 underline">create an account</Link> with the email you applied with, and HR activates your profile.</li>
      </ol>
      <Link href="/" className="inline-block text-primary-700 underline">Back to home</Link>
    </div>
  );
}
