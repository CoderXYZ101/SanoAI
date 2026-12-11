import type { Config } from "tailwindcss";

/**
 * Colours are CSS variables holding "R G B" channels (see globals.css), so a theme is just a different set of
 * variable values. The defaults in :root are the original SanoAI colours, so pages that are not themed look the same.
 * `<alpha-value>` keeps opacity utilities such as bg-white/10 or border-navy-100/80 working.
 */
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name: string, steps: number[]) => Object.fromEntries(steps.map((s) => [s, token(`${name}-${s}`)]));

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: scale("navy", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        sano: scale("sano", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
        cyanx: scale("cyanx", [300, 400, 500]),
        gold: scale("gold", [300, 400, 500]),
        paper: token("paper"),
        white: token("white"),
        /** text that sits on the bright accent gradient (buttons): dark in every theme */
        onaccent: token("on-accent"),
        /** pure white that never changes with the theme (text on saturated fills such as the red danger button) */
        snow: "#ffffff",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(10,20,40,.04), 0 8px 24px -12px rgba(10,20,40,.10)",
        lift: "0 2px 4px rgba(10,20,40,.05), 0 18px 40px -16px rgba(10,20,40,.18)",
        glow: "0 0 0 1px rgba(44,203,200,.25), 0 10px 40px -10px rgba(20,175,177,.45)",
      },
      borderRadius: { xl2: "1.25rem", xl3: "1.75rem" },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
        fadeUp: { "0%": { opacity: "0", transform: "translateY(18px)" }, "100%": { opacity: "1", transform: "none" } },
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
        pulseRing: {
          "0%": { transform: "scale(.9)", opacity: ".7" },
          "100%": { transform: "scale(1.6)", opacity: "0" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s infinite",
        fadeUp: "fadeUp 0.6s cubic-bezier(0.22,1,0.36,1) both",
        floaty: "floaty 6s ease-in-out infinite",
        pulseRing: "pulseRing 2.4s ease-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
