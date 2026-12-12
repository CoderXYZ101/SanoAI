import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from "firebase/firestore";
import { fbDb } from "../firebase";
import { isGuest } from "../guest";

/**
 * Minimal async document-store contract used by repo.ts. Backed by Cloud Firestore (client SDK).
 * Every personal document carries `user_id`; Firestore security rules only allow a signed-in user to
 * read/write documents whose user_id equals their own uid (see firestore.rules).
 *
 * Demo (guest) mode swaps in a private in-memory store, so a visitor can explore without an account and nothing leaves the tab.
 */
export type Scalar = string | number | boolean;
export type DocData = { id: string } & Record<string, unknown>;

const COL = (c: string) => `sano_${c}`;

// ── in-memory store for demo (guest) mode ──
const memory = new Map<string, Map<string, DocData>>();
const mem = (c: string) => {
  let t = memory.get(c);
  if (!t) memory.set(c, (t = new Map()));
  return t;
};
const clone = <T,>(d: T): T => (typeof structuredClone === "function" ? structuredClone(d) : (JSON.parse(JSON.stringify(d)) as T));
const matches = (d: DocData, eq: Record<string, Scalar>) => Object.entries(eq).every(([k, v]) => (d as Record<string, unknown>)[k] === v);

export const store = {
  async get(col: string, id: string): Promise<DocData | null> {
    if (isGuest()) {
      const d = mem(col).get(id);
      return d ? clone(d) : null;
    }
    const s = await getDoc(doc(fbDb(), COL(col), id));
    return s.exists() ? (s.data() as DocData) : null;
  },
  /** Insert or fully replace. */
  async set<T extends { id: string }>(col: string, d: T): Promise<void> {
    if (isGuest()) {
      mem(col).set(d.id, clone(d as unknown as DocData));
      return;
    }
    await setDoc(doc(fbDb(), COL(col), d.id), d);
  },
  /** Inserts or replaces several documents atomically: the rules see all of them or none. */
  async setAll(writes: { col: string; data: { id: string } }[]): Promise<void> {
    if (isGuest()) {
      writes.forEach((w) => mem(w.col).set(w.data.id, clone(w.data as unknown as DocData)));
      return;
    }
    const batch = writeBatch(fbDb());
    writes.forEach((w) => batch.set(doc(fbDb(), COL(w.col), w.data.id), w.data));
    await batch.commit();
  },
  async delete(col: string, id: string): Promise<void> {
    if (isGuest()) {
      mem(col).delete(id);
      return;
    }
    await deleteDoc(doc(fbDb(), COL(col), id));
  },
  /** Equality filters only → no composite indexes needed. */
  async where(col: string, eq: Record<string, Scalar>): Promise<DocData[]> {
    if (isGuest()) return [...mem(col).values()].filter((d) => matches(d, eq)).map(clone);
    const q = query(collection(fbDb(), COL(col)), ...Object.entries(eq).map(([k, v]) => where(k, "==", v)));
    return (await getDocs(q)).docs.map((d) => d.data() as DocData);
  },
  /** `batchSize`: lower it where the rules look something else up for each delete (at most 20 lookups per batch). */
  async deleteWhere(col: string, eq: Record<string, Scalar>, batchSize = 400): Promise<number> {
    if (isGuest()) {
      const t = mem(col);
      const ids = [...t.values()].filter((d) => matches(d, eq)).map((d) => d.id);
      ids.forEach((id) => t.delete(id));
      return ids.length;
    }
    const q = query(collection(fbDb(), COL(col)), ...Object.entries(eq).map(([k, v]) => where(k, "==", v)));
    const snap = await getDocs(q);
    for (let i = 0; i < snap.docs.length; i += batchSize) {
      const batch = writeBatch(fbDb());
      snap.docs.slice(i, i + batchSize).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    return snap.size;
  },
};
export const backend = () => (isGuest() ? ("memory" as const) : ("firestore" as const));
