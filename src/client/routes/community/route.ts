import { z } from "zod";
import { communityProblem, hasSwearing } from "@/ai/communitySafety";
import { triage, type TriageResult } from "@/ai/safety";
import { triageAnyLanguage } from "@/ai/safetyNet";
import { runStructured } from "@/ai/structured";
import { ApiError, authed, parseBody, rateLimit } from "@/client/http";
import { allPosts, allReplies, createPost, createReply, getPost, ownedIds, removeContent, repliesTo, reportContent, reportCounts, reportedByMe, TOPICS } from "@/lib/community";
import { GUEST_ID } from "@/lib/guest";
import { isAdmin } from "@/lib/payments";
import { getSettings } from "@/lib/repo";

/** Fictional posts so a visitor in demo mode can see how the forum works. They never leave the tab. */
let seeding: Promise<void> | null = null;
/** The page can ask twice at once, so both requests share one seeding run. */
const seedDemo = () => (seeding ??= addSamples().finally(() => (seeding = null)));
async function addSamples() {
  if ((await allPosts()).length) return;
  const a = await createPost("sample-member", { topic: "Thyroid", title: "Always tired since my TSH came back high", body: "Sample post. My last report showed a high TSH and I feel tired most days. What did you ask your doctor at the next visit?", name: "Sample member" });
  await createReply("sample-member-2", { post_id: a, name: "Sample member 2", body: "Sample reply. I asked when to repeat the test and whether anything else on my report could explain the tiredness. Writing my symptoms down first helped." });
  await createPost("sample-member-3", { topic: "Diabetes", title: "Keeping up with walking", body: "Sample post. A short walk after dinner is the only habit I have managed to keep. What works for you?", name: "Sample member 3" });
}

const languageOf = async (userId: string) => {
  const l = (await getSettings(userId)).language;
  return !l || l === "auto" ? "English" : l;
};

export const GET = authed(async (req, { user }) => {
  const demo = user.id === GUEST_ID;
  if (demo) await seedDemo();
  const [mine, hidden, admin] = await Promise.all([ownedIds(user.id), reportedByMe(user.id), demo ? false : isAdmin(user.id).catch(() => false)]);
  const reports = admin ? await reportCounts() : new Map<string, number>();
  const show = <T extends { id: string }>(x: T) => ({ ...x, mine: mine.has(x.id), reports: reports.get(x.id) ?? 0 });
  const postId = new URL(req.url, "http://local").searchParams.get("post");
  if (postId) return { replies: (await repliesTo(postId)).filter((r) => !hidden.has(r.id)).map(show) };
  const [posts, replies] = await Promise.all([allPosts(), allReplies()]);
  return {
    posts: posts.filter((p) => !hidden.has(p.id)).map((p) => ({ ...show(p), replyCount: replies.filter((r) => r.post_id === p.id && !hidden.has(r.id)).length })),
    admin,
    language: await languageOf(user.id),
  };
});

const text = (min: number, max: number) => z.string().trim().min(min, "Please write a little more").max(max, `Please keep it under ${max} characters`);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("post"), topic: z.enum(TOPICS), title: text(3, 120), body: text(3, 1500), showName: z.boolean() }),
  z.object({ action: z.literal("reply"), postId: z.string().max(60), body: text(2, 800), showName: z.boolean() }),
  z.object({ action: z.literal("report"), kind: z.enum(["post", "reply"]), id: z.string().max(60) }),
  z.object({ action: z.literal("translate"), content: z.string().min(1).max(1700) }),
]);

export const POST = authed(async (req, { user }) => {
  const b = await parseBody(req, Body);

  if (b.action === "report") {
    await reportContent(user.id, b.kind, b.id);
    return { ok: true };
  }

  if (b.action === "translate") {
    const language = await languageOf(user.id);
    const r = await runStructured({ userId: user.id, module: "community:translate", system: `Translate the user's message into ${language}. Keep its meaning exactly. Do not answer it, add advice or soften it. Return only the translation.`, user: b.content, schema: z.object({ translation: z.string() }), schemaName: "translation", maxTokens: 3000, skipGuard: true });
    if (!r.ok) throw new ApiError(503, "Translation needs Sano AI. Switch it on in Settings, or try again in a moment.");
    return { translation: r.data.translation, language };
  }

  const written = b.action === "post" ? `${b.title}\n${b.body}` : b.body;
  // someone in danger needs help now, not replies later: show the helplines and publish nothing
  const help = (t: TriageResult) => ({ blocked: { selfHarm: t.reasons.includes("thoughts of self-harm"), message: t.message } });
  const now = triage(written);
  if (now.level === "emergency") return help(now); // before the posting limit, so help is never refused
  if (!rateLimit(`community:${user.id}`, 8, 5 * 60_000)) throw new ApiError(429, "You're posting quickly. Please wait a few minutes.");
  const tri = await triageAnyLanguage(user.id, written);
  if (tri.level === "emergency") return help(tri);
  const problem = communityProblem(written) ?? (tri.english ? communityProblem(tri.english) : null);
  if (problem) throw new ApiError(400, problem);
  const first = user.name.split(/[\s@]+/)[0].slice(0, 40);
  const name = b.showName && !hasSwearing(first) ? first : "Anonymous member";

  if (b.action === "post") return { id: await createPost(user.id, { topic: b.topic, title: b.title, body: b.body, name }) };
  if (!(await getPost(b.postId))) throw new ApiError(404, "That post has been removed.");
  return { id: await createReply(user.id, { post_id: b.postId, name, body: b.body }) };
});

export const DELETE = authed(async (req, { user }) => {
  const b = await parseBody(req, z.object({ kind: z.enum(["post", "reply"]), id: z.string().max(60) }));
  const allowed = (await ownedIds(user.id)).has(b.id) || (user.id !== GUEST_ID && (await isAdmin(user.id).catch(() => false)));
  if (!allowed) throw new ApiError(403, "You can only delete what you wrote.");
  await removeContent(b.kind, b.id);
  return { ok: true };
});
