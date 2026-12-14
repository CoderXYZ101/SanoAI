/**
 * The community forum: the only data in SanoAI that other members can read.
 * A post never carries its author's account id. Who wrote what is kept in `owners`, which only the writer can read,
 * so an anonymous post stays anonymous while its writer can still delete it (enforced by firestore.rules).
 */
import { store } from "./store";
import { uuid } from "./uuid";

export const TOPICS = ["General", "Diabetes", "Thyroid", "Heart & blood pressure", "Anaemia & nutrition", "Mind & stress", "Caring for family"] as const;
export type Topic = (typeof TOPICS)[number];
export type Kind = "post" | "reply";

export interface Post {
  id: string;
  topic: string;
  title: string;
  body: string;
  name: string;
  created_at: string;
}
export interface Reply {
  id: string;
  post_id: string;
  name: string;
  body: string;
  created_at: string;
}
interface Owner {
  id: string;
  user_id: string;
  kind: Kind;
}
interface Flag {
  id: string;
  user_id: string;
  target_id: string;
  kind: Kind;
  created_at: string;
}

const newest = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);
const oldest = <T extends { created_at: string }>(a: T, b: T) => a.created_at.localeCompare(b.created_at);

export const allPosts = async () => ((await store.where("posts", {})) as unknown as Post[]).sort(newest);
export const allReplies = async () => ((await store.where("replies", {})) as unknown as Reply[]).sort(oldest);
export const repliesTo = async (postId: string) => ((await store.where("replies", { post_id: postId })) as unknown as Reply[]).sort(oldest);
export const getPost = async (id: string) => (await store.get("posts", id)) as unknown as Post | null;

const owned = async (userId: string) => (await store.where("owners", { user_id: userId })) as unknown as Owner[];
export const ownedIds = async (userId: string) => new Set((await owned(userId)).map((o) => o.id));

export async function createPost(userId: string, p: Omit<Post, "id" | "created_at">): Promise<string> {
  const id = uuid();
  await store.set("owners", { id, user_id: userId, kind: "post" }); // first: the rules check it when the post is written
  await store.set("posts", { id, ...p, created_at: new Date().toISOString() });
  return id;
}
export async function createReply(userId: string, r: Omit<Reply, "id" | "created_at">): Promise<string> {
  const id = uuid();
  await store.set("owners", { id, user_id: userId, kind: "reply" });
  await store.set("replies", { id, ...r, created_at: new Date().toISOString() });
  return id;
}

/** Removes a post (with its replies) or one reply. The rules allow only its writer or an administrator. */
export async function removeContent(kind: Kind, id: string) {
  if (kind === "post") {
    for (const r of await repliesTo(id)) await store.delete("replies", r.id);
    await store.delete("posts", id);
  } else await store.delete("replies", id);
  await store.delete("owners", id).catch(() => {}); // an administrator cannot (and need not) remove the writer's note
}

// ── reporting ──
export async function reportContent(userId: string, kind: Kind, targetId: string) {
  await store.set("flags", { id: `${targetId}_${userId}`, user_id: userId, target_id: targetId, kind, created_at: new Date().toISOString() });
}
export const reportedByMe = async (userId: string) => new Set(((await store.where("flags", { user_id: userId })) as unknown as Flag[]).map((f) => f.target_id));
/** Administrators only (the rules refuse everyone else): how many people reported each item. */
export async function reportCounts(): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const f of (await store.where("flags", {})) as unknown as Flag[]) counts.set(f.target_id, (counts.get(f.target_id) ?? 0) + 1);
  return counts;
}

/** Everything this person wrote, for "export my data" and "delete my account". */
export async function myContent(userId: string) {
  const ids = await ownedIds(userId);
  const [posts, replies] = await Promise.all([allPosts(), allReplies()]);
  return { posts: posts.filter((p) => ids.has(p.id)), replies: replies.filter((r) => ids.has(r.id)) };
}
export async function deleteMyContent(userId: string) {
  for (const o of await owned(userId)) {
    // a post or reply someone else already removed leaves only the ownership note behind
    const exists = await store.get(o.kind === "post" ? "posts" : "replies", o.id);
    if (exists) await removeContent(o.kind, o.id);
    else await store.delete("owners", o.id);
  }
}
