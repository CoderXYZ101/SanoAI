# SanoAI – Demo-day checklist (IIT Bombay finals, 16–18 Dec 2026)

## A. Before you travel (do once, at home, with Wi-Fi)
1. Open https://sanoai-india.web.app on your phone AND laptop. Sign in with the DEMO account (create it now, verify the email).
2. Click **Load sample patient**. Check: timeline, blind spots, languages, doctor brief, share link all open.
3. Turn on **SanoAI AI** in Settings, ask one question in the chatbot, confirm a real answer comes back.
4. Voice typing: click the mic, say one sentence in Hindi, confirm text appears.
5. Open `submission/deck/SanoAI-Pitch-short.pptx` and play it once with sound. Check the music plays and no slide is cut off.
6. Print or save to phone: the Code Walkthrough PDF, Review Sheets PDF, Script PDF, Bill of Materials (slide 27).
7. Record a 2-minute screen video of the whole demo working. If everything fails, play this video.

## B. Backup if venue Wi-Fi is bad (offline copy on the laptop)
Run these once at home to check they work, then again at the venue.

```powershell
npm run emulators
```
In a second terminal, in the project folder:
```powershell
$env:NEXT_PUBLIC_USE_EMULATORS = "true"; npm run dev
```
Open http://localhost:3000, create an account. The email "verify" link prints in the emulator terminal; paste it into the browser. Then click **Load sample patient**.
Offline, the built-in rule engines still read reports and flag results; only the AI-written answers need the internet (use your phone hotspot for those).

## C. On the day
- Charge laptop + take charger. Phone hotspot ready.
- Log in BEFORE your slot and keep the dashboard open in a tab.
- Use only the fictional sample patient. Never show real records.
- Say the limits yourselves before judges ask: accuracy was measured on our own fictional reports; no doctor review yet; plan limits are browser-side.
- Judges asked about "external AI tools"? Say: the AI is part of the product we built (SanoAI calls AI through our own relay and shows every call in the user's AI log); we did not use outside AI tools during the live round.

## D. Who answers what
Four members, four areas – see the Code Walkthrough PDF. Each person should read their own page twice.
