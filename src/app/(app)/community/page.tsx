"use client";
import { Flag, Languages, MessageCircle, MessageSquareHeart, Phone, Send, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate } from "@/ai/engines/dates";
import { retrieve } from "@/ai/knowledge/retrieve";
import { needsBackupTriage } from "@/ai/safetyNet";
import { Badge, Button, Callout, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, useToast } from "@/components/ui";
import { setAsk } from "@/lib/askHandoff";
import { apiFetch, useApi } from "@/lib/client";
import { TOPICS, type Kind, type Post, type Reply } from "@/lib/community";
import { detectByScript, looksHinglish } from "@/lib/languages";

type Shown<T> = T & { mine: boolean; reports: number };
interface Feed {
  posts: Shown<Post & { replyCount: number }>[];
  admin: boolean;
  language: string;
}
interface Blocked {
  selfHarm: boolean;
  message: string;
}

/** Small words that show a short reply is English, so no translation is offered for it. */
const PLAIN_ENGLISH = /\b(a|an|to|in|on|at|me|be|do|so|but|or|if|as|also|very|after|before|some|one|our|their)\b/i;

/** Offer a translation only when the text is not already in the reader's language. */
function foreign(text: string, language: string) {
  const script = detectByScript(text);
  if (language !== "English") return script?.name !== language;
  return Boolean(script) || looksHinglish(text) || (needsBackupTriage(text) && !PLAIN_ENGLISH.test(text));
}

export default function CommunityPage() {
  const feed = useApi<Feed>("/api/community");
  const [topic, setTopic] = useState("All");
  const [open, setOpen] = useState<string | null>(null);
  const language = feed.data?.language ?? "English";
  const posts = (feed.data?.posts ?? []).filter((p) => topic === "All" || p.topic === topic);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Community" title="Talk with others" description="Share what you are going through, ask how others manage, and read it in your own language." />
      <Callout tone="info">
        Members are not doctors, and posts are not medical advice. Don&apos;t share full names, phone numbers or reports. In an emergency call <a className="font-semibold underline" href="tel:112">112</a>. For emotional support call Tele-MANAS <a className="font-semibold underline" href="tel:14416">14416</a>.
      </Callout>

      <Composer onPosted={feed.reload} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-[13px] font-medium text-navy-700">
          Topic
          <select value={topic} onChange={(e) => setTopic(e.target.value)} className="field !w-auto">
            <option>All</option>
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <p className="text-[12.5px] text-navy-400">{posts.length} post{posts.length === 1 ? "" : "s"}</p>
      </div>

      {feed.error && <ErrorState message={feed.error} onRetry={feed.reload} />}
      {feed.loading && !feed.data && <LoadingBlock rows={3} label="Loading posts" />}
      {feed.data && posts.length === 0 && <EmptyState icon={<Users className="h-6 w-6" />} title="No posts here yet" body="Be the first to start a conversation." />}
      <ul className="space-y-3">
        {posts.map((p) => (
          <li key={p.id}>
            <Thread post={p} language={language} admin={Boolean(feed.data?.admin)} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} onChanged={feed.reload} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Help({ blocked }: { blocked: Blocked }) {
  return (
    <Callout tone="alert" title="Please get help now. This was not posted.">
      <p>{blocked.message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="tel:112" className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white"><Phone className="h-4 w-4" /> 112</a>
        {blocked.selfHarm ? (
          <a href="tel:14416" className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-700"><Phone className="h-4 w-4" /> Tele-MANAS 14416</a>
        ) : (
          <a href="tel:108" className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-700"><Phone className="h-4 w-4" /> 108 ambulance</a>
        )}
      </div>
    </Callout>
  );
}

/** Sends a post or a reply, and shows the helplines or the reason if it was not published. */
function useWrite(done: () => void) {
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function write(json: Record<string, unknown>) {
    setBusy(true);
    setBlocked(null);
    setProblem(null);
    try {
      const r = await apiFetch<{ blocked?: Blocked }>("/api/community", { method: "POST", json });
      if (r.blocked) setBlocked(r.blocked);
      else done();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, write, notice: blocked ? <Help blocked={blocked} /> : problem ? <Callout tone="warn">{problem}</Callout> : null };
}

function ShowName({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-navy-600">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
      Show my first name (otherwise &quot;Anonymous member&quot;)
    </label>
  );
}

function Composer({ onPosted }: { onPosted: () => void }) {
  const [topic, setTopic] = useState<string>("General");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [showName, setShowName] = useState(false);
  const toast = useToast();
  const { busy, write, notice } = useWrite(() => {
    setTitle("");
    setBody("");
    toast("Posted.", "ok");
    onPosted();
  });
  return (
    <Card className="card-pad space-y-3">
      <h2 className="text-[15px] font-semibold text-navy-900">Start a conversation</h2>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void write({ action: "post", topic, title, body, showName }); }}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select aria-label="Topic of your post" value={topic} onChange={(e) => setTopic(e.target.value)} className="field sm:!w-60">
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
          <input aria-label="Title" className="field flex-1" placeholder="What is it about?" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <textarea aria-label="Your message" dir="auto" className="field min-h-24" placeholder="Write in any language…" maxLength={1500} value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ShowName checked={showName} onChange={setShowName} />
          <Button type="submit" loading={busy} disabled={title.trim().length < 3 || body.trim().length < 3} icon={<Send className="h-4 w-4" />}>Post</Button>
        </div>
      </form>
      {notice}
    </Card>
  );
}

const action = "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-medium text-navy-500 transition hover:bg-navy-50 hover:text-navy-800 disabled:opacity-50";

/** Report or delete, and translation, shared by posts and replies. */
function Item({ kind, id, text, mine, admin, reports, language, onRemoved }: { kind: Kind; id: string; text: string; mine: boolean; admin: boolean; reports: number; language: string; onRemoved: () => void }) {
  const [translated, setTranslated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {translated && (
        <div dir="auto" className="mt-2 whitespace-pre-wrap rounded-xl bg-sano-50 px-3 py-2 text-[14px] text-navy-800">
          {translated}
          <p className="mt-1 text-[11.5px] text-navy-400">Machine translation. It can contain mistakes.</p>
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {!translated && foreign(text, language) && (
          <button type="button" className={action} disabled={busy} onClick={() => void run(async () => setTranslated((await apiFetch<{ translation: string }>("/api/community", { method: "POST", json: { action: "translate", content: text } })).translation))}>
            <Languages className="h-3.5 w-3.5" /> {busy ? "Translating…" : `Translate to ${language}`}
          </button>
        )}
        {(mine || admin) && (
          <button type="button" className={action} disabled={busy} onClick={() => { if (window.confirm(`Delete this ${kind}? This cannot be undone.`)) void run(async () => { await apiFetch("/api/community", { method: "DELETE", json: { kind, id } }); onRemoved(); }); }}>
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        )}
        {!mine && (
          <button type="button" className={action} disabled={busy} onClick={() => void run(async () => { await apiFetch("/api/community", { method: "POST", json: { action: "report", kind, id } }); toast("Reported. It is hidden for you and sent to the team.", "ok"); onRemoved(); })}>
            <Flag className="h-3.5 w-3.5" /> Report
          </button>
        )}
        {admin && reports > 0 && <Badge tone="amber">Reported by {reports}</Badge>}
      </div>
    </>
  );
}

function Thread({ post, language, admin, open, onToggle, onChanged }: { post: Feed["posts"][number]; language: string; admin: boolean; open: boolean; onToggle: () => void; onChanged: () => void }) {
  const router = useRouter();
  // one trusted starting point from SanoAI's own cited library, when it clearly covers the post
  const hit = open ? retrieve(`${post.title} ${post.body}`, 1, 4)[0] : undefined;
  return (
    <Card className="card-pad">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="teal">{post.topic}</Badge>
        <span className="text-[12px] text-navy-400">{post.name} · {formatDate(post.created_at.slice(0, 10), { short: true })}</span>
      </div>
      <h3 dir="auto" className="mt-2 text-[16px] font-semibold text-navy-900">{post.title}</h3>
      <p dir="auto" className="mt-1 whitespace-pre-wrap text-[14.5px] leading-relaxed text-navy-700">{post.body}</p>
      <Item kind="post" id={post.id} text={`${post.title}\n\n${post.body}`} mine={post.mine} admin={admin} reports={post.reports} language={language} onRemoved={onChanged} />
      <div className="mt-2 flex flex-wrap gap-2 border-t border-navy-100 pt-2">
        <button type="button" className={action} aria-expanded={open} onClick={onToggle}>
          <MessageCircle className="h-3.5 w-3.5" /> {open ? "Hide replies" : post.replyCount ? `${post.replyCount} repl${post.replyCount === 1 ? "y" : "ies"}` : "Reply"}
        </button>
        <button type="button" className={action} onClick={() => { setAsk(`Someone asks about "${post.title}". What do reliable sources say, and what should a person ask their doctor?`); router.push("/assistant"); }}>
          <MessageSquareHeart className="h-3.5 w-3.5" /> Ask Sano about this
        </button>
      </div>
      {open && (
        <>
          {hit?.sources[0] && (
            <p className="mt-2 rounded-xl bg-navy-50 px-3 py-2 text-[12.5px] text-navy-600">
              Trusted reading on {hit.entry.title.toLowerCase()}: <Link className="font-medium text-sano-700 underline" href={hit.sources[0].url} target="_blank" rel="noopener noreferrer">{hit.sources[0].publisher}</Link>
            </p>
          )}
          <Replies postId={post.id} language={language} admin={admin} onChanged={onChanged} />
        </>
      )}
    </Card>
  );
}

function Replies({ postId, language, admin, onChanged }: { postId: string; language: string; admin: boolean; onChanged: () => void }) {
  const list = useApi<{ replies: Shown<Reply>[] }>(`/api/community?post=${encodeURIComponent(postId)}`);
  const [body, setBody] = useState("");
  const [showName, setShowName] = useState(false);
  const changed = () => {
    void list.reload();
    onChanged();
  };
  const { busy, write, notice } = useWrite(() => {
    setBody("");
    changed();
  });
  return (
    <div className="mt-3 space-y-3">
      {list.error && <ErrorState message={list.error} onRetry={list.reload} />}
      {list.data?.replies.map((r) => (
        <div key={r.id} className="border-l-2 border-sano-300 pl-3">
          <p className="text-[12px] text-navy-400">{r.name} · {formatDate(r.created_at.slice(0, 10), { short: true })}</p>
          <p dir="auto" className="whitespace-pre-wrap text-[14px] leading-relaxed text-navy-800">{r.body}</p>
          <Item kind="reply" id={r.id} text={r.body} mine={r.mine} admin={admin} reports={r.reports} language={language} onRemoved={changed} />
        </div>
      ))}
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void write({ action: "reply", postId, body, showName }); }}>
        <textarea aria-label="Your reply" dir="auto" className="field min-h-16" placeholder="Share what helped you…" maxLength={800} value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ShowName checked={showName} onChange={setShowName} />
          <Button type="submit" size="sm" loading={busy} disabled={body.trim().length < 2} icon={<Send className="h-3.5 w-3.5" />}>Reply</Button>
        </div>
      </form>
      {notice}
    </div>
  );
}
