"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const LINKS: [string, string][] = [
  ["Why SanoAI", "#different"],
  ["Live demo", "#try"],
  ["How it works", "#how"],
  ["Tech stack", "#tech"],
  ["Trust", "#trust"],
];

/** Menu for the landing page, shown below 1024px (the desktop links take over from there). */
export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // close on Escape (returning focus to the button) and on a tap or click outside the menu
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);
  const row = "block rounded-lg px-3 py-2.5 hover:bg-white/10";

  return (
    <div ref={wrap} className="xl:hidden">
      <button
        ref={button}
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
                <a href={h} onClick={close} className={row}>
                  {t}
                </a>
              </li>
            ))}
            <li>
              <Link href="/business" onClick={close} className={row}>
                For labs &amp; clinics
              </Link>
            </li>
            <li>
              <Link href="/login?demo=1" onClick={close} className={row}>
                Try the demo, no sign-in
              </Link>
            </li>
            <li>
              <a href="https://sanoai-download-page.netlify.app/" target="_blank" rel="noopener noreferrer" onClick={close} className={row}>
                Download app
              </a>
            </li>
            {/* the header's own "Sign in" button is hidden on phones to make room for the theme button */}
            <li className="sm:hidden">
              <Link href="/login" onClick={close} className={`${row} font-medium`}>
                Sign in
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
