import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { Logo } from "@/components/ui";

/** Header and footer links for the public guide pages and the 404 page. */
export default function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper text-navy-900">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        <Link href="/" aria-label="SanoAI home">
          <Logo size={30} />
        </Link>
        <div className="flex items-center gap-3">
          <nav aria-label="Primary" className="flex gap-4 text-sm font-medium text-sano-700">
            <Link href="/guides" className="hover:underline">Guides</Link>
            <Link href="/" className="hover:underline">About SanoAI</Link>
          </nav>
          <ThemeToggle variant="app" />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-16">{children}</main>
      <footer className="mx-auto max-w-3xl border-t border-navy-100 px-5 py-6 text-[13px] text-navy-400">
        <Link href="/privacy" className="underline">Privacy and responsible AI</Link> · <Link href="/terms" className="underline">Terms</Link>
      </footer>
    </div>
  );
}
