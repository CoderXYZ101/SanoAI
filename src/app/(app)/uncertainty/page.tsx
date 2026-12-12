"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoadingBlock } from "@/components/ui";

/** Known & unknown now lives in the Health diary. This keeps old bookmarks and links working. */
export default function UncertaintyRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/diary?tab=known");
  }, [router]);
  return <LoadingBlock rows={2} />;
}
