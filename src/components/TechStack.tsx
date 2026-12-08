import { ArrowRight, Cpu, Database, Layers, ShieldCheck } from "lucide-react";

/** Technical overview for judges and engineers. Every name here comes from the project's own code and package.json. */

const STACK = [
  {
    icon: Layers,
    t: "Front end",
    items: ["Next.js 15 (static export) + React 19", "TypeScript 5.9, Tailwind CSS 3", "Three.js + React Three Fiber (3D body map)", "Framer Motion, Zod for data shapes"],
  },
  {
    icon: Database,
    t: "Data and security",
    items: ["Firebase Auth, email-verified sign-in", "Firestore: one document set per user", "Security rules are the real boundary", "Files encrypted at rest by Google Cloud"],
  },
  {
    icon: Cpu,
    t: "AI relay",
    items: ["Cloudflare Worker (free tier)", "Checks the Firebase sign-in token", "Counts monthly use per plan (100 / 500 / 1500)", "Falls back to the next model on failure"],
  },
  {
    icon: ShieldCheck,
    t: "Quality",
    items: ["107 offline accuracy and safety checks", "52 database-security tests (emulators)", "AI-proxy tests with mocked providers", "BM25 retrieval over 37 cited sources"],
  },
];

const MODELS: { p: string; m: string; r: string }[] = [
  { p: "Anthropic Claude", m: "claude-opus-5-5", r: "Text + images (scans)" },
  { p: "Google Gemini", m: "gemini-3-flash-preview", r: "Text + images + audio (voice typing)" },
  { p: "NVIDIA", m: "nemotron-3.5-lightning-30b-a3b", r: "Text" },
  { p: "OpenRouter", m: "nemotron-3-ultra-550b-a55b (free tier)", r: "Text" },
  { p: "DeepSeek", m: "deepseek-chat", r: "Text" },
  { p: "Local, via Ollama", m: "any model you run, e.g. MedGemma", r: "Stays on your computer; images if the model can see" },
  { p: "Built-in engines", m: "rule-based, no model", r: "Works offline, no outside service" },
];

const FLOW = [
  ["Your browser", "Rule-based reader and fixed safety triage run here first"],
  ["AI relay", "Only if you switch SanoAI AI on; sign-in checked, use counted"],
  ["Model chain", "Tries the configured models in turn and falls back on failure"],
  ["Checks", "Zod schema, source-line quote check, medical-language guard"],
  ["Your timeline", "Only verified facts are saved to your account"],
];

export default function TechStack() {
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STACK.map((s) => (
          <div key={s.t} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sano-400/15 text-sano-300 ring-1 ring-sano-400/25">
              <s.icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
            </span>
            <h3 className="mt-4 text-base font-semibold">{s.t}</h3>
            <ul className="mt-2.5 space-y-1.5 text-[13.5px] leading-snug text-navy-200">
              {s.items.map((i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-sano-300" aria-hidden />
                  {i}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
        <div className="bg-white/[0.05] px-5 py-3.5 sm:px-6">
          <p className="text-[13px] font-semibold text-white">Models SanoAI can use</p>
          <p className="text-[12.5px] text-navy-300">Defaults shown; every model is configurable. Any OpenAI-compatible endpoint also works through the same adapter. If no model is reachable, the built-in engines take over.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13.5px]">
            <thead>
              <tr className="border-t border-white/10 text-[11px] uppercase tracking-[0.12em] text-navy-300">
                <th scope="col" className="px-5 py-2.5 font-semibold sm:px-6">Provider</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Default model</th>
                <th scope="col" className="px-5 py-2.5 font-semibold sm:px-6">Reads</th>
              </tr>
            </thead>
            <tbody>
              {MODELS.map((m) => (
                <tr key={m.p} className="border-t border-white/[0.07]">
                  <th scope="row" className="px-5 py-3 font-medium text-white sm:px-6">{m.p}</th>
                  <td className="px-3 py-3 font-mono text-[12px] text-sano-200">{m.m}</td>
                  <td className="px-5 py-3 text-navy-200 sm:px-6">{m.r}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
        <p className="text-[13px] font-semibold text-white">What happens to one request</p>
        <ol className="mt-4 grid gap-3 md:grid-cols-5">
          {FLOW.map(([t, d], i) => (
            <li key={t} className="relative rounded-xl bg-navy-950/60 p-3.5 ring-1 ring-white/[0.07]">
              <span className="font-display text-[11px] font-semibold text-gold-400">0{i + 1}</span>
              <p className="mt-1 flex items-center gap-1.5 text-[13.5px] font-semibold text-white">
                {t}
                {i < FLOW.length - 1 && <ArrowRight className="hidden h-3.5 w-3.5 text-sano-300 md:block" aria-hidden />}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-navy-300">{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
