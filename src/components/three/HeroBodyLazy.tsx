"use client";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { useGfx, useOnScreen } from "./useWebGL";

const HeroBody = dynamic(() => import("./HeroBody"), { ssr: false, loading: () => <BodyFallback /> });

/** Flat figure shown when WebGL is unavailable (or while the 3D bundle loads). */
export function BodyFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center" aria-hidden>
      <div className="absolute h-[70%] w-[34%] rounded-[45%] bg-[radial-gradient(circle_at_50%_25%,#2ccbc8_0%,#1b7be0_50%,#0a1428_85%)] opacity-70 blur-[3px]" />
      <div className="absolute top-[8%] h-[13%] w-[13%] rounded-full bg-[#6fede3]/70 blur-[2px]" />
    </div>
  );
}

export default function HeroBodyLazy({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const gfx = useGfx();
  const on = useOnScreen(ref);
  return (
    <div ref={ref} className={className}>
      {!gfx.checked ? <BodyFallback /> : gfx.webgl ? <HeroBody active={on} reduced={gfx.reducedMotion} lowPower={gfx.lowPower} /> : <BodyFallback />}
    </div>
  );
}
