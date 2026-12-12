/**
 * Security-rules + payment-approval test against the local Firebase emulators.
 *   1) npm run emulators      2) npm run test:rules
 * Uses the real app code (src/lib/payments, src/lib/repo) with the client SDK, so rules are enforced.
 */
// static imports: the test must use the same Firebase module instance as the app code
import { readFileSync } from "node:fs";
import type { HealthEvent } from "../src/ai/types";
import { saveFile } from "../src/lib/files";
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification, signInWithCredential, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc, setDoc, terminate, updateDoc, writeBatch } from "firebase/firestore";
import { fbAuth, fbDb } from "../src/lib/firebase";
import * as pay from "../src/lib/payments";
import * as repo from "../src/lib/repo";
import { store } from "../src/lib/store";

process.env.NEXT_PUBLIC_USE_EMULATORS = "true";

const PROJECT = "demo-sanoai";
const AUTH = "http://127.0.0.1:9099";
const FS = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;

let passed = 0;
let failed = 0;
function report(name: string, ok: boolean, detail = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}${!ok && detail ? ` — ${detail}` : ""}`);
}
async function allowed(name: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    report(name, true);
  } catch (e) {
    report(name, false, (e as Error).message);
  }
}
/** Passes only when the rules refused (code permission-denied), or, if given, the app's own message matches. */
async function denied(name: string, fn: () => Promise<unknown>, expect?: RegExp) {
  try {
    await fn();
    report(name, false, "was allowed");
  } catch (e) {
    const err = e as Error & { code?: string };
    report(name, expect ? expect.test(err.message) : err.code === "permission-denied", `${err.code} ${err.message}`);
  }
}

async function main() {
  const auth = fbAuth();
  const db = fbDb();
  const run = Date.now().toString(36);
  const password = `Test-${run}-Pass9`;

  async function makeUser(label: string) {
    const email = `${label}-${run}@example.test`;
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    return { email, uid: user.uid };
  }
  /** Click the verification link the emulator would have emailed. */
  async function verify() {
    const u = auth.currentUser!;
    await sendEmailVerification(u);
    const codes = (await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()) as { oobCodes: { email: string; requestType: string; oobLink: string }[] };
    const link = codes.oobCodes.filter((c) => c.email === u.email && c.requestType === "VERIFY_EMAIL").pop()!.oobLink;
    await fetch(link);
    await u.reload();
    await u.getIdToken(true);
  }
  const login = async (email: string) => {
    await signOut(auth);
    await signInWithEmailAndPassword(auth, email, password);
  };
  const profile = (uid: string, email: string) => ({ id: uid, user_id: uid, email, name: "Test", created_at: new Date().toISOString(), plan: "free", plan_until: null, report_credits: 0 });

  console.log("\nEmail verification");
  const alice = await makeUser("alice");
  await denied("unverified account cannot create a profile", () => store.set("users", profile(alice.uid, alice.email)));
  await denied("unverified account cannot write records", () => store.set("events", { id: `e-${run}`, user_id: alice.uid }));
  await verify();
  await denied("cannot create a profile with someone else's email", () => store.set("users", profile(alice.uid, "other@example.test")));
  await denied("cannot create a profile that starts on a paid plan", () => store.set("users", { ...profile(alice.uid, alice.email), plan: "pro" }));
  await allowed("verified account creates its profile", () => repo.createUser(alice.uid, alice.email, "Alice"));
  await allowed("verified account writes its own record", () => store.set("events", { id: `e-${run}`, user_id: alice.uid }));

  console.log("\nGoogle account");
  // the emulator accepts an unsigned Google token, so no real Google account is involved
  const gmail = `google-${run}@example.test`;
  const google = await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: `g-${run}`, email: gmail, email_verified: true })));
  await allowed("Google sign-in creates a profile without a verification email", () => repo.createUser(google.user.uid, gmail, "Google User"));
  await login(alice.email);

  console.log("\nSelf-service limits");
  const me = () => doc(db, "sano_users", alice.uid);
  await denied("cannot upgrade own plan", () => updateDoc(me(), { plan: "pro" }));
  await denied("cannot add report credits", () => updateDoc(me(), { report_credits: 5 }));
  await denied("cannot change profile email", () => updateDoc(me(), { email: "victim@example.test" }));
  await allowed("can change own name", () => updateDoc(me(), { name: "Alice B" }));
  await denied("cannot make self admin", () => setDoc(doc(db, "sano_admins", alice.uid), { id: alice.uid, user_id: alice.uid }));
  await denied("cannot create sponsor codes", () => pay.createCodes({ count: 1, plan: "pro", validUntil: "2030-01-01", sponsor: "x" }));
  await denied("cannot list sponsor codes or enquiries", () => pay.adminLists());

  console.log("\nHealth story is read-only for report items");
  const ev = (id: string, extra: Record<string, unknown> = {}) => ({ id, user_id: alice.uid, doc_id: "d1", json: "{}", original_json: "{}", user_edited: false, hidden: false, created_at: new Date().toISOString(), ...extra });
  const evDoc = (id: string) => doc(db, "sano_events", id);
  await allowed("can save an item read from a document", () => setDoc(evDoc(`r-${run}`), ev(`r-${run}`)));
  await denied("cannot edit an item read from a document", () => updateDoc(evDoc(`r-${run}`), { json: '{"title":"changed"}', user_edited: true }));
  await denied("cannot hide an item read from a document", () => updateDoc(evDoc(`r-${run}`), { hidden: true }));
  await denied("cannot reset an item read from a document", () => updateDoc(evDoc(`r-${run}`), { json: "{}", user_edited: false }));
  await denied("cannot turn a report item into a manual one", () => updateDoc(evDoc(`r-${run}`), { manual: true }));
  await allowed("can add a missing item by hand", () => setDoc(evDoc(`m-${run}`), ev(`m-${run}`, { manual: true, user_edited: true })));
  await allowed("can edit an item added by hand", () => updateDoc(evDoc(`m-${run}`), { json: '{"title":"mine"}' }));
  await allowed("can hide an item added by hand", () => updateDoc(evDoc(`m-${run}`), { hidden: true }));
  await denied("cannot clear the manual flag to dodge the rule", () => updateDoc(evDoc(`m-${run}`), { manual: false }));

  console.log("\nPayment claims");
  const ref = `UTR${run.toUpperCase()}001`;
  let claimId = "";
  await allowed("user submits a pending claim", async () => (claimId = await pay.submitClaim({ id: alice.uid, email: alice.email }, { item: "plus", period: "month", method: "upi", reference: ref })));
  await allowed("user reads own claims", async () => {
    if ((await pay.myClaims(alice.uid)).length !== 1) throw new Error("claim missing");
  });
  const base = { id: `c-${run}`, user_id: alice.uid, email: alice.email, item: "pro", period: "year", amount: 4999, method: "upi", reference: `UTR${run}002`, status: "pending", created_at: new Date().toISOString() };
  await denied("cannot create an already-approved claim", () => store.set("payments", { ...base, status: "approved" }));
  await denied("cannot claim under another email", () => store.set("payments", { ...base, email: "victim@example.test" }));
  await denied("cannot spoof the claim id", () => setDoc(doc(db, "sano_payments", `d-${run}`), { ...base, id: claimId }));
  await denied("cannot submit a blank-looking reference", () => store.set("payments", { ...base, reference: "--------" }));
  await denied("cannot add extra fields to a claim", () => store.set("payments", { ...base, note: "verified" }));
  await denied("cannot approve own claim", () => pay.approveClaim(alice.uid, claimId));
  await denied("cannot edit a submitted claim", () => updateDoc(doc(db, "sano_payments", claimId), { amount: 1 }));

  console.log("\nOther users");
  const bob = await makeUser("bob");
  await verify();
  await repo.createUser(bob.uid, bob.email, "Bob");
  await denied("cannot read another user's profile", () => store.get("users", alice.uid));
  await denied("cannot read another user's claim", () => store.get("payments", claimId));
  await denied("cannot list all claims", () => pay.allClaims());
  await denied("cannot read another user's record", () => store.get("events", `e-${run}`));

  console.log("\nAdministrator");
  const admin = await makeUser("admin");
  await verify();
  await repo.createUser(admin.uid, admin.email, "Admin");
  // what the project owner does by hand in the Firebase console ("Bearer owner" is emulator-only)
  const made = await fetch(`${FS}/sano_admins?documentId=${admin.uid}`, { method: "POST", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify({ fields: { role: { stringValue: "owner" } } }) });
  report("owner adds an admin document", made.ok, String(made.status));
  await allowed("admin is recognised", async () => {
    if (!(await pay.isAdmin(admin.uid))) throw new Error("not admin");
  });
  await denied("admin cannot read a user's medical records", () => store.get("events", `e-${run}`));
  await denied("admin cannot change a user's name", () => updateDoc(doc(db, "sano_users", alice.uid), { name: "x" }));
  await allowed("admin sees the pending claim", async () => {
    if (!(await pay.allClaims()).pending.some((c) => c.id === claimId)) throw new Error("not listed");
  });
  await allowed("admin approves the claim", () => pay.approveClaim(admin.uid, claimId));
  await allowed("plan is active for about a month", async () => {
    const u = (await store.get("users", alice.uid))!;
    const days = (new Date(String(u.plan_until)).getTime() - Date.now()) / 86_400_000;
    if (u.plan !== "plus" || days < 30 || days > 31.1) throw new Error(`${u.plan} ${days}`);
  });
  await denied("same claim cannot be approved twice", () => pay.approveClaim(admin.uid, claimId), /already been handled/);

  await login(bob.email);
  const reuse = await pay.submitClaim({ id: bob.uid, email: bob.email }, { item: "report", period: "month", method: "upi", reference: ref.toLowerCase() });
  const second = await pay.submitClaim({ id: bob.uid, email: bob.email }, { item: "report", period: "month", method: "upi", reference: `UTR${run}003` });
  await login(admin.email);
  await denied("a used reference cannot be approved again", () => pay.approveClaim(admin.uid, reuse), /already used/);
  await allowed("admin rejects with a reason", () => pay.rejectClaim(admin.uid, reuse, "Reference already used"));
  await denied("rejected claim cannot be reopened", () => pay.approveClaim(admin.uid, reuse), /already been handled/);
  await allowed("admin approves a report pass", () => pay.approveClaim(admin.uid, second));
  await allowed("report credit added", async () => {
    if ((await store.get("users", bob.uid))!.report_credits !== 1) throw new Error("no credit");
  });
  let code = "";
  await allowed("admin creates sponsor codes", async () => ([code] = await pay.createCodes({ count: 2, plan: "pro", validUntil: "2030-01-01", sponsor: "Test Lab" })));
  await allowed("admin lists codes and enquiries", () => pay.adminLists());

  console.log("\nSponsor code + enquiry");
  await login(bob.email);
  await allowed("user can look up a code", async () => {
    if (!(await getDoc(doc(db, "sano_codes", code))).exists()) throw new Error("missing");
  });
  await allowed("profile stays editable after an admin approval", () => repo.updateUserProfile(bob.uid, { name: "Bob B" }));
  await allowed("user spends the report credit", () => repo.updateUserProfile(bob.uid, { report_credits: 0 }));
  const redeem = (plan: string) => {
    const batch = writeBatch(db);
    batch.update(doc(db, "sano_codes", code), { redeemed_by: bob.uid, redeemed_at: new Date().toISOString() });
    batch.update(doc(db, "sano_users", bob.uid), { plan, plan_until: new Date("2030-01-01T23:59:59+05:30").toISOString(), redeemed_code: code });
    return batch.commit();
  };
  await denied("cannot redeem a code for a different plan", () => redeem("plus"));
  await allowed("user redeems a sponsor code", () => redeem("pro"));
  await denied("a redeemed code cannot be claimed again", () => redeem("pro"));
  await login(alice.email);
  await allowed("account deletion removes profile, records and claims", async () => {
    await repo.deleteAccount(alice.uid);
    if (await store.get("users", alice.uid)) throw new Error("profile remains");
  });
  await signOut(auth);
  const lead = { id: `l-${run}`, org: "Lab", type: "Diagnostic lab", name: "N", contact: "n@example.test", volume: "", message: "", created_at: new Date().toISOString() };
  await allowed("visitor can send a business enquiry", () => store.set("leads", lead));
  await denied("visitor cannot send a malformed enquiry", () => store.set("leads", { ...lead, id: `m-${run}`, type: { bad: true } }));
  await denied("visitor cannot read enquiries", () => store.get("leads", lead.id));

  // ── helpers for the checks below ──
  /** Writes as the project owner in the console would, ignoring the rules ("Bearer owner" is emulator-only). */
  async function ownerWrite(path: string, fields: Record<string, string | number | boolean | null>, merge = true) {
    const value = (v: string | number | boolean | null) => (v === null ? { nullValue: null } : typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : { integerValue: String(v) });
    const mask = merge ? "?" + Object.keys(fields).map((f) => `updateMask.fieldPaths=${f}`).join("&") : "";
    const r = await fetch(`${FS}/${path}${mask}`, { method: "PATCH", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, value(v)])) }) });
    if (!r.ok) throw new Error(`owner write ${path}: ${r.status}`);
  }
  /** Replaces the emulator's rules, to check behaviour with demo billing switched off. */
  async function loadRules(content: string) {
    const r = await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}:securityRules`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content }] } }) });
    if (!r.ok) throw new Error(`could not load rules: ${r.status} ${await r.text()}`);
  }
  const when = () => new Date().toISOString();
  const carol = await makeUser("carol");
  await verify();
  await repo.createUser(carol.uid, carol.email, "Carol");
  const newDoc = (extra: Partial<repo.NewDocument> = {}): repo.NewDocument => ({ title: "Report", docType: "other", originalName: "r.txt", mime: "text/plain", size: 5, storageKey: null, textContent: "hello", textSource: "direct", status: "uploaded", ...extra });
  const rawDoc = (id: string, extra: Record<string, unknown> = {}) => ({ id, user_id: carol.uid, title: "x", is_demo: false, created_at: when(), ...extra });
  const slot = (pool: repo.SlotPool, n: number, ref: string, owner = carol.uid) => ({ id: `${owner}_${pool}_${n}`, user_id: owner, pool, n, ref });
  const upload = () => repo.insertDocument(carol.uid, newDoc());

  console.log("\nDocument limit (Free: 5)");
  const docs: string[] = [];
  await allowed("five documents can be saved", async () => {
    for (let i = 0; i < 5; i++) docs.push(await upload());
  });
  await denied("a sixth is refused by the rules", upload);
  await denied("cannot save a document without a slot", () => store.set("documents", rawDoc(`ns-${run}`)));
  await denied("cannot use a slot above the plan's limit", () => store.setAll([{ col: "slots", data: slot("documents", 7, `hi-${run}`) }, { col: "documents", data: rawDoc(`hi-${run}`, { slot: 7 }) }]));
  await denied("cannot move an occupied slot to a new document", () => store.setAll([{ col: "slots", data: slot("documents", 0, `mv-${run}`) }, { col: "documents", data: rawDoc(`mv-${run}`, { slot: 0 }) }]));
  await denied("cannot share an occupied slot", () => store.set("documents", rawDoc(`sh-${run}`, { slot: 0 })));
  await denied("cannot delete a slot while its document exists", () => store.delete("slots", `${carol.uid}_documents_0`));
  await denied("calling a document a sample does not skip the limit", () => store.set("documents", rawDoc(`fk-${run}`, { is_demo: true, slot: 0 })));
  await denied("sample slots are capped too", () => store.setAll([{ col: "slots", data: slot("demo", 12, `dm-${run}`) }, { col: "documents", data: rawDoc(`dm-${run}`, { is_demo: true, slot: 12 }) }]));
  await allowed("sample records do not use up the plan's slots", () => repo.insertDocument(carol.uid, newDoc({ isDemo: true })));
  await allowed("a saved document can still be edited", () => repo.updateDocument(carol.uid, docs[0], { title: "Renamed" }));
  await denied("cannot change a document's slot", () => updateDoc(doc(db, "sano_documents", docs[0]), { slot: 3 }));
  await denied("cannot turn a real document into a sample", () => updateDoc(doc(db, "sano_documents", docs[0]), { is_demo: true }));
  await allowed("deleting a document frees its slot", async () => {
    await repo.deleteDocument(carol.uid, docs.pop()!);
    docs.push(await upload());
  });
  await allowed("can delete own profile and create it again", async () => {
    await store.delete("users", carol.uid);
    await repo.createUser(carol.uid, carol.email, "Carol");
  });
  await denied("doing so does not reset the limit", upload);

  console.log("\nDocuments saved before slots existed");
  await ownerWrite(`sano_documents/old-${run}`, { id: `old-${run}`, user_id: carol.uid, title: "Old", is_demo: false, created_at: when(), legacy_field: "kept" }, false);
  await allowed("an old document can be read and edited", async () => {
    if (!(await repo.updateDocument(carol.uid, `old-${run}`, { title: "Old, renamed" }))) throw new Error("not found");
  });
  await allowed("an old document can be deleted", () => repo.deleteDocument(carol.uid, `old-${run}`));

  console.log("\nPlans and limits");
  await ownerWrite(`sano_users/${carol.uid}`, { plan: "plus", plan_until: "2030-01-01T00:00:00.000Z" });
  await allowed("a paid plan raises the limit", upload);
  await ownerWrite(`sano_users/${carol.uid}`, { plan_until: "2020-01-01T00:00:00.000Z" });
  await denied("an expired plan does not", upload);
  await allowed("documents saved while paid stay editable", () => repo.updateDocument(carol.uid, docs[0], { title: "Still mine" }));
  await ownerWrite(`sano_users/${carol.uid}`, { plan: "free", plan_until: null });
  const me2 = () => doc(db, "sano_users", carol.uid);
  await denied("cannot set own plan expiry", () => updateDoc(me2(), { plan_until: "2099-01-01T00:00:00.000Z" }));
  await denied("cannot redeem a code that does not exist", () => updateDoc(me2(), { redeemed_code: "SANO-NOPE", plan: "pro", plan_until: "2099-01-01T00:00:00.000Z" }));
  await denied("cannot write the payment id", () => updateDoc(me2(), { last_payment_id: "x" }));
  await denied("cannot invent a demo plan", () => updateDoc(me2(), { demo_plan: "enterprise" }));
  await denied("cannot add unknown profile fields", () => updateDoc(me2(), { is_admin: true }));
  // both positions of the switch are checked, whichever one the rules file currently has
  const rules = readFileSync("firestore.rules", "utf8");
  const marker = /return (true|false); \/\/ DEMO_BILLING/;
  report("the demo billing switch is where this test expects it", marker.test(rules));
  const demoSwitch = (on: boolean) => rules.replace(marker, `return ${on}; // DEMO_BILLING`);
  try {
    await loadRules(demoSwitch(true));
    await allowed("demo billing on: a demo plan raises the limit", async () => {
      await updateDoc(me2(), { demo_plan: "plus" });
      await upload();
    });
    await loadRules(demoSwitch(false));
    await denied("demo billing off: a demo plan no longer counts", upload);
  } finally {
    await loadRules(rules);
  }
  await updateDoc(me2(), { demo_plan: null });

  console.log("\nConversation limit (Free: 10)");
  const convs: string[] = [];
  await allowed("ten conversations can be saved", async () => {
    for (let i = 0; i < 10; i++) convs.push(await repo.createConversation(carol.uid, `Chat ${i}`));
  });
  await denied("an eleventh is refused", () => repo.createConversation(carol.uid, "One more"));
  await denied("cannot save a conversation without a slot", () => store.set("conversations", { id: `cv-${run}`, user_id: carol.uid, title: "x" }));
  await allowed("messages can be added", () => repo.addMessage(carol.uid, convs[0], "user", "hello", { a: 1 }));
  await allowed("deleting a conversation frees its slot", async () => {
    await repo.deleteConversation(carol.uid, convs.pop()!);
    await repo.createConversation(carol.uid, "Replacement");
  });
  await ownerWrite(`sano_users/${carol.uid}`, { plan: "plus" });
  await allowed("a paid plan is unlimited", () => repo.createConversation(carol.uid, "Eleventh"));
  await ownerWrite(`sano_users/${carol.uid}`, { plan: "free" });

  console.log("\nDoctor links (Free: 1)");
  const link = (id: string, extra: Record<string, unknown> = {}) => ({ id, user_id: carol.uid, label: "Dr", sections: ["summary"], created_at: when(), expires_ms: Date.now() + 86_400_000, revoked: false, brief_json: "{}", ...extra });
  const makeLink = (l: ReturnType<typeof link>, live: string[] = []) => repo.createInSlot(carol.uid, "shareLinks", "share_links", l, new Set(live));
  const linkDoc = (id: string) => doc(db, "sano_share_links", id);
  const [l1, l2, l3] = [`link1-${run}`, `link2-${run}`, `link3-${run}`];
  await denied("cannot create a link lasting longer than 31 days", () => makeLink(link(l1, { expires_ms: Date.now() + 60 * 86_400_000 })));
  await denied("cannot create a link with an oversized label", () => makeLink(link(l1, { label: "x".repeat(101) })));
  await allowed("one link can be created", () => makeLink(link(l1)));
  await denied("a second active link is refused", () => makeLink(link(l2), [l1]));
  await denied("cannot take the slot of an active link", () => makeLink(link(l2)));
  await denied("cannot create a link without a slot", () => store.set("share_links", link(l2)));
  await denied("cannot delete the slot of an active link", () => store.delete("slots", `${carol.uid}_shareLinks_0`));
  await denied("cannot extend a link", () => updateDoc(linkDoc(l1), { expires_ms: Date.now() + 2 * 86_400_000 }));
  await denied("cannot refill a link", () => updateDoc(linkDoc(l1), { brief_json: '{"x":1}' }));
  await signOut(auth);
  await allowed("anyone holding an active link can read it", async () => {
    if (!(await getDoc(linkDoc(l1))).exists()) throw new Error("missing");
  });
  await login(carol.email);
  await allowed("the owner can revoke a link", () => updateDoc(linkDoc(l1), { revoked: true }));
  await signOut(auth);
  await denied("a revoked link cannot be read", () => getDoc(linkDoc(l1)));
  await login(carol.email);
  await denied("a revoked link cannot be switched back on", () => updateDoc(linkDoc(l1), { revoked: false }));
  await denied("a revoked link cannot be overwritten with a new one", () => store.set("share_links", link(l1, { slot: 0 })));
  await allowed("revoking frees the slot", () => makeLink(link(l2)));
  await ownerWrite(`sano_share_links/${l2}`, { expires_ms: Date.now() - 60_000 });
  await signOut(auth);
  await denied("an expired link cannot be read", () => getDoc(linkDoc(l2)));
  await login(carol.email);
  await denied("an expired link cannot be revived", () => updateDoc(linkDoc(l2), { expires_ms: Date.now() + 86_400_000 }));
  await allowed("an expired link frees its slot", () => makeLink(link(l3)));
  await allowed("the owner can read and erase an expired link", async () => {
    if (!(await store.get("share_links", l2))) throw new Error("missing");
    await store.delete("share_links", l2);
  });

  console.log("\nEverything the app writes is still allowed");
  const sample = (id: string) => ({ id, docId: docs[0] }) as unknown as HealthEvent;
  await allowed("events from a document", () => repo.replaceEventsForDoc(carol.uid, docs[0], [sample(`ev-${run}`)]));
  await allowed("an event added by hand", () => repo.insertManualEvent(carol.uid, sample(`mn-${run}`)));
  await allowed("settings, profile and cached analysis", async () => {
    await repo.updateSettings(carol.uid, { consentExternalAi: true, language: "Hindi" });
    await repo.saveProfile(carol.uid, repo.EMPTY_PROFILE);
    await repo.saveAnalysis(carol.uid, "timeline", "hash", "rules", { a: 1 });
    await repo.saveAnalysis(carol.uid, "timeline", "hash2", "rules", { a: 2 });
  });
  await allowed("AI log entry", async () => {
    await repo.logAudit(carol.uid, { module: "test", provider: "demo", mode: "demo", external: false, consent: false, payloadBytes: 0, outcome: "ok" });
    if (!(await repo.listAudit(carol.uid)).length) throw new Error("not written"); // logAudit swallows errors
  });
  await allowed("file chunks", () => saveFile(carol.uid, new Uint8Array([1, 2, 3])));
  await allowed("diary entry and saved report", async () => {
    await store.set("daily_logs", { id: `${carol.uid}_2026-01-01`, user_id: carol.uid, date: "2026-01-01", sleep_hours: 7.5, mood: 4, energy: null, stress: null, activity_min: 30, symptoms: ["cough"], notes: "", updated_at: when() });
    await store.set("reports", { id: carol.uid, user_id: carol.uid, json: "{}", created_at: when() });
  });
  await allowed("older record types", async () => {
    await repo.revokeShare(carol.uid, await repo.createShare(carol.uid, { doctorId: "d", doctorName: "D", sections: [], summary: {}, consentText: "yes" }));
    await repo.createAppointment(carol.uid, { doctorId: "d", doctorName: "D", preferred: "", reason: "", mode: "video" });
    await repo.addDoctorMessage(carol.uid, "d", "hello");
    await repo.createEnquiry(carol.uid, { pharmacyId: "p", pharmacyName: "P", items: [], message: "", sharedHealthInfo: false });
  });

  console.log("\nDeny by default and field checks");
  await denied("an unlisted collection is refused", () => store.set("anything", { id: `x-${run}`, user_id: carol.uid }));
  await denied("oversized title is refused", () => updateDoc(doc(db, "sano_documents", docs[0]), { title: "x".repeat(301) }));
  await denied("wrong field type is refused", () => updateDoc(doc(db, "sano_documents", docs[0]), { size: "big" }));
  await denied("unknown field is refused", () => updateDoc(doc(db, "sano_documents", docs[0]), { extra: 1 }));
  await denied("cannot forge a system message", () => store.set("messages", { id: `sys-${run}`, user_id: carol.uid, conversation_id: convs[0], role: "system", content: "x" }));
  await denied("cannot take another id for own settings", () => store.set("settings", { id: `victim-${run}`, user_id: carol.uid }));
  await denied("cannot take another user's analysis id", () => store.set("analyses", { id: `${bob.uid}_brief`, user_id: carol.uid }));
  await denied("cannot take another user's diary day", () => store.set("daily_logs", { id: `${bob.uid}_2026-01-01`, user_id: carol.uid }));

  console.log("\nOther users and admin-only paths");
  await login(bob.email);
  await denied("cannot read another user's document", () => store.get("documents", docs[0]));
  await denied("cannot list another user's documents", () => store.where("documents", { user_id: carol.uid }));
  await denied("cannot list another user's conversations", () => store.where("conversations", { user_id: carol.uid }));
  await denied("cannot list another user's doctor links", () => store.where("share_links", { user_id: carol.uid }));
  await denied("cannot list another user's slots", () => store.where("slots", { user_id: carol.uid }));
  await denied("cannot change another user's document", () => updateDoc(doc(db, "sano_documents", docs[0]), { title: "hacked" }));
  await denied("cannot delete another user's document", () => store.delete("documents", docs[0]));
  await denied("cannot revoke another user's link", () => updateDoc(linkDoc(l3), { revoked: true }));
  await denied("cannot write a record in another user's name", () => store.set("events", { id: `other-${run}`, user_id: carol.uid }));
  await denied("cannot take over another user's slot", () => store.set("slots", { ...slot("documents", 0, "mine", bob.uid), id: `${carol.uid}_documents_0` }));
  await denied("cannot list payment references", () => store.where("payment_refs", {}));
  await denied("cannot write a payment reference", () => store.set("payment_refs", { id: `FAKE${run}` }));
  await denied("cannot change a sponsor code's plan", () => updateDoc(doc(db, "sano_codes", code), { plan: "pro", redeemed_by: null }));
  await denied("cannot change another user's plan", () => updateDoc(doc(db, "sano_users", carol.uid), { plan: "pro" }));
  await login(admin.email);
  await denied("admin cannot read a user's documents", () => store.get("documents", docs[0]));
  await denied("admin cannot list a user's doctor links", () => store.where("share_links", { user_id: carol.uid }));

  console.log("\nAccount deletion with slots");
  await login(carol.email);
  await allowed("deleting the account removes items and then their slots", async () => {
    await repo.deleteAccount(carol.uid);
    if ((await store.where("slots", { user_id: carol.uid })).length) throw new Error("slots remain");
    if ((await store.where("documents", { user_id: carol.uid })).length) throw new Error("documents remain");
  });
  await signOut(auth);

  console.log(`\n${passed}/${passed + failed} security checks passed`);
  await terminate(db);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
