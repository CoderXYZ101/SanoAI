"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const LINKS: [string, string][] = [
  ["Why SanoAI", "#different"],
  ["Live demo", "#try"],
  ["How it works", "#how"],
  ["Tech stack", "#tech"],
  ["Trust", "#trust"],
];

/** Phone menu for the landing page (the desktop links are hidden below 768px). */
export default function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-navy-100 transition hover:bg-white/10"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="absolute inset-x-0 top-16 border-b border-white/10 bg-navy-950 px-5 py-3 shadow-lift">
          <ul className="space-y-1 text-[15px] text-navy-100">
            {LINKS.map(([t, h]) => (
              <li key={h}>
                <a href={h} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 hover:bg-white/10">
                  {t}
                </a>
              </li>
            ))}
            <li>
              <Link href="/business" className="block rounded-lg px-3 py-2.5 hover:bg-white/10">
                For labs &amp; clinics
              </Link>
            </li>
            <li>
              <Link href="/login?demo=1" className="block rounded-lg px-3 py-2.5 hover:bg-white/10">
                Try the demo, no sign-in
              </Link>
            </li>
            <li>
              <a href="https://sanodownload.netlify.app" target="_blank" rel="noopener noreferrer" className="block rounded-lg px-3 py-2.5 hover:bg-white/10">
                Download app
              </a>
            </li>
            {/* the header's own "Sign in" button is hidden on phones to make room for the theme button */}
            <li className="sm:hidden">
              <Link href="/login" className="block rounded-lg px-3 py-2.5 font-medium hover:bg-white/10">
                Sign in
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
