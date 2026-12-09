import Link from "next/link";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/workers", label: "Workers" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/services", label: "Services" },
  { href: "/admin/staff", label: "Staff" },
  { href: "/admin/audit", label: "Audit log" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <nav aria-label="Administration" className="flex flex-wrap gap-2 border-b border-ink-300 pb-3">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-full bg-white px-3 py-1 text-sm text-ink-700 shadow-sm hover:ring-2 hover:ring-primary-600">
            {l.label}
          </Link>
        ))}
        <Link href="/hr" className="rounded-full px-3 py-1 text-sm text-primary-700 underline">HR queue →</Link>
      </nav>
      {children}
    </div>
  );
}
