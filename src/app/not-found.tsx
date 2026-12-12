import Link from "next/link";
import PublicShell from "@/components/PublicShell";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <PublicShell>
      <h1 className="mt-8 text-3xl font-semibold">We could not find that page</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-navy-600">The address may be old or mistyped.</p>
      <ul className="mt-6 space-y-2 text-[15px]">
        <li><Link href="/" className="text-sano-700 hover:underline">Go to the home page</Link></li>
        <li><Link href="/guides" className="text-sano-700 hover:underline">Read the guides to your reports</Link></li>
      </ul>
    </PublicShell>
  );
}
