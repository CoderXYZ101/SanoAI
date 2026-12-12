"use client";
import { usePathname, useRouter } from "next/navigation";
import { GUEST_ID } from "@/lib/guest";
import { useEffect, useState } from "react";
import { aiStatus } from "@/ai/structured";
import AiChoice from "@/components/AiChoice";
import AppShell from "@/components/shell/AppShell";
import { Spinner } from "@/components/ui";
import VerifyEmail from "@/components/VerifyEmail";
import { isAdmin } from "@/lib/payments";
import { signOutUser, useAuth } from "@/lib/auth";
import { listDocuments } from "@/lib/repo";

/** Client-side route guard: every page in this group requires a signed-in Firebase user. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [ai, setAi] = useState<{ effective: "live" | "demo"; label: string }>({ effective: "demo", label: "" });

  useEffect(() => {
    if (ready && !user) router.replace("/login?next=" + encodeURIComponent(path));
  }, [ready, user, router, path]);

  const [admin, setAdmin] = useState(false);
  const [choices, setChoices] = useState(0); // bumps after the AI choice so pages re-read it
  const guest = user?.id === GUEST_ID;
  useEffect(() => {
    if (!user?.verified || user.id === GUEST_ID) return setAdmin(false);
    isAdmin(user.id).then(setAdmin).catch(() => setAdmin(false));
  }, [user]);

  // Settings announces AI changes so the top bar updates at once
  const [aiChanges, setAiChanges] = useState(0);
  useEffect(() => {
    const changed = () => setAiChanges((n) => n + 1);
    window.addEventListener("sano:ai", changed);
    return () => window.removeEventListener("sano:ai", changed);
  }, []);

  useEffect(() => {
    if (!user?.verified) return;
    aiStatus(user.id).then((s) => setAi({ effective: s.effective, label: s.provider.label })).catch(() => {});
  }, [user, path, choices, aiChanges]);

  const [sample, setSample] = useState(false);
  useEffect(() => {
    if (!user?.verified) return setSample(false);
    listDocuments(user.id).then((docs) => setSample(docs.some((d) => d.isDemo))).catch(() => {});
  }, [user, path]);

  if (!ready || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Loading">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }
  if (!user.verified) return <VerifyEmail email={user.email} />;
  const chat = path.startsWith("/assistant"); // the chat fills the screen, so its notices stay one thin line
  return (
    <AppShell user={{ name: user.name, email: user.email }} ai={ai} isAdmin={admin}>
      {guest && (
        <p role="note" className={chat ? "shrink-0 border-b border-sano-300 bg-sano-50 px-4 py-1 text-center text-[12px] text-navy-800" : "mb-4 rounded-xl border border-sano-300 bg-sano-50 px-4 py-2 text-[13px] text-navy-800"}>
          <strong>Demo mode:</strong> a fictional sample patient, answered by the built-in engines only (no AI). Nothing is saved and it resets when you close the tab.{" "}
          <button type="button" onClick={() => void signOutUser().then(() => router.push("/login"))} className="font-semibold underline">Sign in</button> for AI and your own records.
        </p>
      )}
      {sample && !guest && (
        <p role="note" className={chat ? "shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-1 text-center text-[12px] text-amber-900" : "mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900"}>
          <strong>Sample data:</strong> this account includes fictional demonstration records, not a real patient.
        </p>
      )}
      <div key={choices} className={chat ? "flex min-h-0 flex-1 flex-col" : undefined}>{children}</div>
      {!guest && <AiChoice userId={user.id} onChosen={() => setChoices((n) => n + 1)} />}
    </AppShell>
  );
}
