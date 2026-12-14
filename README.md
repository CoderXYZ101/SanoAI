# SanoAI

**Understand your health. Connect the dots.** (“Sano” — Latin for *to heal*.) Built for Spark X Tech Fest — Generative AI, Theme S2: HealGen.

A Generative-AI healthcare intelligence platform that reconstructs your medical history from your own documents, shows what the records **don't** say, communicates uncertainty explicitly, links findings across specialties on an interactive 3D body map, and helps you talk to clinicians. It is an information tool — it cannot diagnose, treat or prescribe.

## Architecture (free, no server)
`GitHub (code) → Firebase Hosting (static app) + Firebase Auth + Cloud Firestore`. All analysis engines run **in the browser**; Firestore security rules are the security boundary. AI is optional: with the proxy set up, users choose **Sano AI** (the owner's key, never visible to them) or **Built-in rules**; a local Ollama model is also supported. See **FIREBASE.md** (deploy), **AI-SETUP.md** (AI) and **BILLING.md** (plans).

## Run it
```bash
npm install
cp .env.example .env.local        # Firebase web config, or use emulators
npm run emulators                 # terminal 1 (Auth + Firestore)
NEXT_PUBLIC_USE_EMULATORS=true NEXT_PUBLIC_DEMO_BILLING=true npm run dev   # terminal 2
```
Register, verify the email (with emulators, open the link printed in the emulator terminal), then **Load synthetic demo records**. `npm run eval` runs 107 offline checks of the AI engines and safety layer; `npm run test:rules` and `npm run test:ai` check the security rules and the AI proxy against the running emulators.

## Features
Medical Timeline reconstruction (source-linked, uncertain dates flagged) · Blind-Spot Detector · Uncertainty Engine · Cross-Specialty map (3D) · Deficiency Finder · AI Health Assistant with citations, voice and safety triage · **Health Diary** with trends · **Secure doctor links** (expiring, revocable) · Doctor Brief · Real nearby pharmacies, hospitals and clinics (OpenStreetMap) · medicine and label tools · Free/Plus/Pro plans · AI transparency ledger · data export and account deletion · Google sign-in and email verification · UPI payment claims with an admin approval page.

## Honest status
- Verified in a real browser against the Firebase **emulators**: register, email verification, login, demo records, all modules, plan limits, share links, a UPI claim and its admin approval. `test:rules` covers the security rules (other-user, self-upgrade, self-approval and reference reuse are denied).
- Google sign-in is checked only at the account/rules level on the emulator; the popup itself, real verification emails and a real UPI payment have not been tried.
- Deployed to Firebase Hosting with the AI relay on Cloudflare. Signed-in features and live AI answers on the deployed site still need a full manual check. The Razorpay webhook worker has not been run.
- Find care and pharmacies use real OpenStreetMap places (no booking or stock data). The knowledge base is a short summary of public sources and needs clinical review before real use.
- A previous server-based version lives in `../SanoAI-server-edition`.

## Known limits (be upfront with judges)
- Plan limits for documents, conversations and share links are enforced in the browser; only the AI allowance is enforced server-side (Cloudflare relay + Firestore rules). A technical user could bypass the others.
- Emergency and warning phrases for Indian languages were machine-translated (Google Translate) and are unreviewed by native speakers or clinicians, so no language counts as human-verified; coverage is not complete for all 22 languages.
- The "far outside the lab's own range" notice uses only the range printed on the report (3x the upper limit, a third of the lower limit, or a "critical" mark). It is a safety net, not clinical decision support, and misses values that are dangerous but close to the range.
- The free AI providers can rate-limit; the app then falls back to the built-in rule engines and says so on screen.
- File types: PDF (text layer or scanned), photos (PNG/JPG/WebP), Word (.docx), web pages (.html) and text. With no AI, photos and scanned PDFs are read on the device by Tesseract OCR (English), which is less accurate than AI vision and is not yet measured on real photos; the app tells the user to check the numbers. iPhone HEIC photos are not supported. Run `npx tsx scripts/test-real-reports.ts` to measure it on redacted real files.

## Measured accuracy (fictional reports, rule-based reader)
`npx tsx scripts/measure-extraction.ts` generates 36 fictional lab reports in 11 layouts (five of them hard), plus prescription lines and symptom notes, and checks the reader against known answers: 275 of 277 lab values read, every flag right, no wrong or invented values, 18/18 medicines, 6/6 symptoms, 0/6 denied symptoms picked up. These are our own generated reports, so this is not real-world accuracy; scans and photos will do worse, and the AI-assisted reader is not measured. `npx tsx scripts/make-review-sheet.ts` prints review sheets for a clinician and native speakers. No review has happened yet.

## SanoAI Bill of Materials

Main components and costs for https://sanoai-india.web.app, against a budget of ₹5,000.

Component	What it is	Cost (₹)	Note
Website code	Next.js, React, TypeScript, Tailwind	0.00	Free, open source
Hosting	Firebase Hosting	0.00	Free Spark plan
Login and database	Firebase Auth + Firestore	0.00	Free daily quota (20,000 writes, 50,000 reads)
AI relay	Cloudflare Worker	0.00	Free plan, 100,000 requests per day