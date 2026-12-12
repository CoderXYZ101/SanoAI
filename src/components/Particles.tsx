"use client";
import { useEffect, useRef } from "react";

/** A light scatter of slowly drifting dots over the whole site. Decorative only: it never takes clicks. */
export default function Particles() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dots: { x: number; y: number; r: number; dx: number; dy: number; a: number; alt: boolean }[] = [];
    let frame = 0;
    let last = 0;
    let colours = ["44 203 200", "110 128 248"];

    const readColours = () => {
      const css = getComputedStyle(document.documentElement);
      colours = ["--sano-400", "--cyanx-400"].map((v, i) => css.getPropertyValue(v).trim() || colours[i]);
    };
    const size = () => {
      const { innerWidth: w, innerHeight: h } = window;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * scale;
      canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const count = Math.min(70, Math.round((w * h) / 22_000));
      dots = Array.from({ length: count }, (_, i) => ({ x: Math.random() * w, y: Math.random() * h, r: 0.6 + Math.random() * 1.5, dx: (Math.random() - 0.5) * 6, dy: -2 - Math.random() * 6, a: 0.14 + Math.random() * 0.3, alt: i % 3 === 0 }));
      draw(0);
    };
    const draw = (seconds: number) => {
      const { innerWidth: w, innerHeight: h } = window;
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.x = (d.x + d.dx * seconds + w) % w;
        d.y = (d.y + d.dy * seconds + h) % h;
        ctx.fillStyle = `rgb(${colours[d.alt ? 1 : 0]} / ${d.a})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    // about 20 frames a second is plenty for slow dots and easy on small computers
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 50) return;
      draw(Math.min((now - last) / 1000, 0.1));
      last = now;
    };

    const themes = new MutationObserver(() => {
      readColours();
      draw(0);
    });
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    readColours();
    size();
    window.addEventListener("resize", size);
    if (!still) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      themes.disconnect();
      window.removeEventListener("resize", size);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="no-print pointer-events-none fixed inset-0 z-[35] h-full w-full" />;
}
