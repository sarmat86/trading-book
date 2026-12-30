"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Zagrania", match: (p: string) => p === "/" || (p.startsWith("/trades/") && p !== "/trades/new" && p !== "/trades/import") },
  { href: "/trades/new", label: "Dodaj zagranie", match: (p: string) => p === "/trades/new" },
  { href: "/trades/import", label: "Ze zrzutu", match: (p: string) => p === "/trades/import" },
  { href: "/thoughts", label: "Myśli", match: (p: string) => p.startsWith("/thoughts") },
  { href: "/instruments", label: "Instrumenty", match: (p: string) => p.startsWith("/instruments") },
  { href: "/brokers", label: "Brokerzy", match: (p: string) => p.startsWith("/brokers") },
  { href: "/tags", label: "Tagi", match: (p: string) => p.startsWith("/tags") },
  { href: "/settings", label: "Ustawienia", match: (p: string) => p.startsWith("/settings") },
];

export function NavLinks() {
  return <Links pathname={usePathname()} />;
}

/** Shown before the current path is known (dynamic routes stream it in). */
export function NavLinksFallback() {
  return <Links pathname="" />;
}

function Links({ pathname }: { pathname: string }) {
  return (
    <nav className="flex flex-wrap gap-1 text-sm">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-md px-3 py-1.5 ${
            pathname && l.match(pathname) ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
