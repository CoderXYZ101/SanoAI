"use client";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Crown, Download, Droplets, FileText, FolderHeart, Home, LogOut, Menu, MessageSquareHeart, Network, NotebookPen, PanelLeftClose, PanelLeftOpen, Pill, ScanSearch, Settings, ShieldCheck, Stethoscope, Users, Waypoints, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Logo, LogoMark } from "@/components/ui";
import { ResizeHandle, usePanel } from "@/components/shell/panels";
import ThemeToggle from "@/components/ThemeToggle";
import { signOutUser } from "@/lib/auth";

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
}
// Six places in the menu. Related pages sit together as tabs inside them, and every page keeps its own name.
interface Section extends Item {
  pages: Item[];
}
const page = (href: string, label: string, icon: LucideIcon): Item => ({ href, label, icon });
const HOME = page("/dashboard", "Home", Home);
const ASK = page("/assistant", "Ask Sano", MessageSquareHeart);
const RECORDS = page("/records", "My Records", FolderHeart);
const DOCTOR = page("/brief", "Connect with Doctor", FileText);
const FIND_CARE = page("/doctors", "Find care", Stethoscope);
const COMMUNITY = page("/community", "Community", Users);
const SECTIONS: Section[] = [
  { ...HOME, pages: [HOME] },
  { ...ASK, pages: [ASK] },
  { ...RECORDS, pages: [RECORDS, page("/timeline", "Health Timeline", Waypoints), page("/diary", "Health Diary", NotebookPen)] },
  { ...page("/blind-spots", "Health checks", ScanSearch), pages: [page("/blind-spots", "What's missing", ScanSearch), page("/deficiency", "Nutrients check", Droplets), page("/cross-specialty", "Body connections", Network)] },
  { ...DOCTOR, pages: [DOCTOR, FIND_CARE, page("/pharmacy", "Medicine", Pill)] },
  { ...COMMUNITY, pages: [COMMUNITY] },
];
const MORE: Item[] = [
  { href: "/pricing", label: "Plans", icon: Crown },
  { href: "/settings", label: "Settings", icon: Settings },
];
const TABS: Item[] = [HOME, ASK, RECORDS, FIND_CARE];

export interface ShellProps {
  user: { name: string; email: string };
  ai: { effective: "live" | "demo"; label: string };
  isAdmin?: boolean;
  children: ReactNode;
}

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

function NavLink({ item, onNavigate, compact, current }: { item: Item; onNavigate?: () => void; compact?: boolean; current?: boolean }) {
  const path = usePathname();
  const active = current ?? isActive(path, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={compact ? item.label : undefined}
      className={clsx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium transition", compact && "justify-center", active ? "bg-gradient-to-r from-sano-500/90 to-cyanx-500/80 text-white shadow-lift" : "text-navy-100 hover:bg-white/[0.07] hover:text-white")}
    >
      <Icon className={clsx("h-5 w-5 shrink-0", active ? "text-white" : "text-sano-300")} strokeWidth={1.8} />
      <span className={compact ? "sr-only" : "truncate"}>{item.label}</span>
    </Link>
  );
}

function Group({ title, items, onNavigate }: { title: string; items: Item[]; onNavigate?: () => void }) {
  const path = usePathname();
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? items.some((i) => isActive(path, i.href));
  const box = useRef<HTMLDivElement>(null);
  const toggle = () => {
    setChoice(!open);
    // on a short screen the items open below the fold, which looks like nothing happened
    if (!open) window.setTimeout(() => box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 0);
  };
  return (
    <div ref={box} className="pt-2">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-semibold text-navy-300 hover:text-white">
        {title}
        <ChevronDown className={clsx("h-4 w-4 transition", open && "rotate-180")} />
      </button>
      {open && <div className="space-y-0.5">{items.map((i) => <NavLink key={i.href} item={i} onNavigate={onNavigate} />)}</div>}
    </div>
  );
}

export default function AppShell({ user, ai, isAdmin, children }: ShellProps) {
  const [open, setOpen] = useState(false);
  // below 190px the menu becomes a narrow rail of icons
  const menu = usePanel("menu", 248, (w) => (w < 190 ? 76 : Math.min(Math.max(w, 208), 340)));
  const router = useRouter();
  const path = usePathname();
  const live = ai.effective === "live";

  async function logout() {
    await signOutUser().catch(() => {});
    router.push("/login");
  }

  const chat = path.startsWith("/assistant");
  const section = SECTIONS.find((s) => s.pages.some((p) => isActive(path, p.href)));
  const more = isAdmin ? [...MORE, { href: "/admin", label: "Admin", icon: ShieldCheck }] : MORE;

  const sidebar = (onNavigate?: () => void, compact = false) => (
    <div className="chrome flex h-full flex-col bg-gradient-to-b from-navy-900 via-navy-900 to-navy-950">
      <div className={clsx("flex h-16 shrink-0 items-center", compact ? "justify-center" : "justify-between pl-6 pr-3")}>
        <Link href="/dashboard" aria-label="SanoAI home" onClick={onNavigate}>
          {compact ? <LogoMark size={32} /> : <Logo dark />}
        </Link>
        {!onNavigate && !compact && (
          <button type="button" onClick={() => menu.setHidden(true)} aria-label="Hide menu" title="Hide menu" className="rounded-lg p-2 text-navy-300 transition hover:bg-white/10 hover:text-white">
            <PanelLeftClose className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>
      <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {SECTIONS.map((i) => <NavLink key={i.href} item={i} current={i === section} onNavigate={onNavigate} compact={compact} />)}
        {compact ? more.map((i) => <NavLink key={i.href} item={i} onNavigate={onNavigate} compact />) : <Group title="More" items={more} onNavigate={onNavigate} />}
        {/* an outside site, so a plain link that opens in a new tab */}
        <a
          href="https://sanodownload.netlify.app"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onNavigate}
          title={compact ? "Download the App" : undefined}
          className={clsx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium text-navy-100 transition hover:bg-white/[0.07] hover:text-white", compact && "justify-center")}
        >
          <Download className="h-5 w-5 shrink-0 text-sano-300" strokeWidth={1.8} />
          <span className={compact ? "sr-only" : "truncate"}>Download the App</span>
        </a>
      </nav>
      <div className={clsx("space-y-3", compact ? "p-2" : "p-4")}>
        {compact && !onNavigate && (
          <button type="button" onClick={() => menu.setHidden(true)} aria-label="Hide menu" title="Hide menu" className="flex w-full justify-center rounded-lg p-2 text-navy-300 transition hover:bg-white/10 hover:text-white">
            <PanelLeftClose className="h-[18px] w-[18px]" />
          </button>
        )}
        {!compact && <Link href="/settings#privacy" onClick={onNavigate} className="flex items-center gap-2.5 rounded-xl bg-white/[0.05] p-3 text-[12px] text-navy-200 ring-1 ring-white/[0.06] transition hover:bg-white/[0.08]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-sano-300" />
          <span>Your records are private. <span className="text-sano-300">Controls →</span></span>
        </Link>}
        <div className={clsx("flex items-center gap-3 rounded-xl px-1", compact && "flex-col")}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sano-400 to-cyanx-500 text-sm font-semibold text-navy-950">{user.name.slice(0, 1).toUpperCase()}</div>
          <div className={clsx("min-w-0 flex-1", compact && "hidden")}>
            <p className="truncate text-[13px] font-medium text-white">{user.name}</p>
            <p className="truncate text-[11.5px] text-navy-300">{user.email}</p>
          </div>
          <button onClick={logout} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-navy-300 transition hover:bg-white/10 hover:text-white">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={clsx(chat ? "flex h-[100dvh] flex-col overflow-hidden" : "min-h-screen", "bg-[radial-gradient(900px_420px_at_85%_-5%,rgba(44,203,200,0.13),transparent_60%),radial-gradient(700px_380px_at_20%_0%,rgba(99,102,241,0.11),transparent_60%)]")}>
      {!menu.hidden && (
        <aside className="no-print fixed inset-y-0 left-0 z-30 hidden lg:block" style={{ width: menu.width }}>
          {sidebar(undefined, menu.width < 190)}
          <ResizeHandle panel={menu} label="Menu width" />
        </aside>
      )}

      {/* mobile top bar */}
      <div className="no-print sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-navy-100 bg-white/90 px-4 backdrop-blur-xl lg:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle variant="app" />
          <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium", live ? "bg-sano-50 text-sano-800" : "bg-amber-50 text-amber-800")}>
            <span className={clsx("h-1.5 w-1.5 rounded-full", live ? "bg-sano-500" : "bg-amber-500")} />
            {live ? "AI on" : "AI off"}
          </span>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <motion.div initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", stiffness: 360, damping: 36 }} className="absolute inset-y-0 left-0 w-[280px] shadow-lift">
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-navy-200 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
              {sidebar(() => setOpen(false))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={clsx("lg:pl-[var(--menu)]", chat && "flex min-h-0 flex-1 flex-col pb-[calc(3.6rem+env(safe-area-inset-bottom))] lg:pb-0")}
        style={{ "--menu": menu.hidden ? "0px" : `${menu.width}px` } as CSSProperties}
      >
        {/* provenance: always tells the user what is powering the answers */}
        <div className="no-print relative z-20 hidden border-b border-navy-100/60 bg-white/60 px-8 py-2 text-[12px] backdrop-blur lg:block">
          <div className={clsx("mx-auto flex items-center justify-between gap-3", !chat && "max-w-6xl")}>
            <span className="flex items-center gap-2 text-navy-400">
              {menu.hidden && (
                <button type="button" onClick={() => menu.setHidden(false)} aria-label="Show menu" title="Show menu" className="-my-1.5 rounded-lg p-1.5 text-navy-600 transition hover:bg-navy-50">
                  <PanelLeftOpen className="h-[18px] w-[18px]" />
                </button>
              )}
              SanoAI shares information, not medical advice. In an emergency call 112.
            </span>
            <div className="-my-1.5 flex items-center gap-2">
              <ThemeToggle variant="app" />
              <Link href="/settings#ai" className={clsx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ring-1 ring-inset transition hover:brightness-95", live ? "bg-sano-50 text-sano-800 ring-sano-200" : "bg-amber-50 text-amber-800 ring-amber-200")}>
                <span className={clsx("h-1.5 w-1.5 rounded-full", live ? "bg-sano-500" : "bg-amber-500")} />
                {live ? `Live AI · ${ai.label}` : "Built-in answers · no AI in use"}
              </Link>
            </div>
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.main key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }} className={chat ? "flex min-h-0 flex-1 flex-col" : "mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-8 sm:pt-7 lg:pb-12"}>
            {section && section.pages.length > 1 && (
              <nav aria-label={section.label} className="no-print mb-3 flex flex-wrap gap-1.5">
                {section.pages.map((p) => {
                  const on = isActive(path, p.href);
                  return (
                    <Link key={p.href} href={p.href} aria-current={on ? "page" : undefined} className={clsx("inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-medium ring-1 ring-inset transition", on ? "bg-navy-900 text-white ring-navy-900" : "bg-white text-navy-600 ring-navy-200 hover:bg-navy-50")}>
                      <p.icon className="h-4 w-4" strokeWidth={1.8} />
                      {p.label}
                    </Link>
                  );
                })}
              </nav>
            )}
            {children}
          </motion.main>
        </AnimatePresence>
      </div>

      {/* phone: the main places are always one thumb-tap away */}
      <nav aria-label="Quick" className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-navy-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {TABS.map((t) => {
          const active = isActive(path, t.href);
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={clsx("flex flex-col items-center gap-1 py-2 text-[11px] font-medium", active ? "text-sano-700" : "text-navy-400")}>
              <t.icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.3 : 1.8} />
              {t.label.replace("My records", "Records")}
            </Link>
          );
        })}
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="flex flex-col items-center gap-1 py-2 text-[11px] font-medium text-navy-400">
          <Menu className="h-[22px] w-[22px]" strokeWidth={1.8} />
          More
        </button>
      </nav>
    </div>
  );
}
