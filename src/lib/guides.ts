/**
 * Public guides for search engines and readers. Rules for adding one: plain words, no dose or treatment advice, sources
 * that were actually read, and say "not medically reviewed" until a named reviewer has really reviewed it.
 * Add each new slug to public/sitemap.xml too.
 */
export interface Guide {
  slug: string;
  lang: "en-IN" | "hi-Latn";
  /** Page heading. */
  title: string;
  /** Browser and search title, under 60 characters. */
  metaTitle: string;
  /** Search snippet, under 155 characters. */
  description: string;
  updated: string;
  intro: string;
  sections: { h: string; p?: string; items?: string[] }[];
  sources: { label: string; url: string }[];
  related: string[];
}

const UPDATED = "2026-12-12";

const LAB_RESULTS = { label: "How to Understand Your Lab Results, MedlinePlus (US National Library of Medicine)", url: "https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/" };
const TALKING = { label: "Talking With Your Doctor, MedlinePlus", url: "https://medlineplus.gov/talkingwithyourdoctor.html" };
const PERSONAL_RECORDS = { label: "Personal Health Records, MedlinePlus", url: "https://medlineplus.gov/personalhealthrecords.html" };

export const GUIDES: Guide[] = [
  {
    slug: "read-blood-test-report",
    lang: "en-IN",
    title: "How to read a blood test report",
    metaTitle: "How to Read a Blood Test Report, Step by Step",
    description: "What the value, unit, reference range and H or L mark on your blood test report mean, and what to ask your doctor next.",
    updated: UPDATED,
    intro: "A blood report looks like a wall of numbers. Each line usually answers four questions: what was tested, what your result was, in which unit, and what range this lab expects.",
    sections: [
      {
        h: "The parts of one line",
        items: [
          "Test name: for example haemoglobin, TSH or fasting glucose.",
          "Result: the number (or word, such as “negative”) measured in your sample.",
          "Unit: such as g/dL or mIU/L. A number means nothing without it.",
          "Reference range: the range this lab treats as usual for this test.",
          "Flag: many labs print H (high), L (low) or an asterisk beside results outside the range.",
        ],
      },
      {
        h: "What “outside the range” does and does not mean",
        p: "A result higher or lower than the range may or may not be a sign of a health problem, and healthy people sometimes have results outside it. A result inside the range is also not a guarantee of good health. Your doctor reads it together with your symptoms, history and other tests.",
      },
      {
        h: "Use the range printed on your own report",
        p: "Laboratories use different methods, so their ranges differ. Compare your result with the range on the same report, not with a table found online.",
      },
      {
        h: "Before you see the doctor",
        items: [
          "Mark every result that has a flag, and note its unit and range.",
          "Find earlier reports of the same test and write the values with their dates.",
          "List your medicines and supplements, and whether you were fasting.",
          "Write your three most important questions.",
        ],
      },
      {
        h: "When not to wait",
        p: "If a report is marked critical, or you have severe or sudden symptoms such as chest pain, trouble breathing, fainting or confusion, contact a doctor at once or call 112.",
      },
    ],
    sources: [LAB_RESULTS, TALKING],
    related: ["lab-reference-ranges", "questions-for-your-doctor", "blood-report-kaise-padhe"],
  },
  {
    slug: "blood-report-kaise-padhe",
    lang: "hi-Latn",
    title: "Blood test report kaise padhe",
    metaTitle: "Blood Test Report Kaise Padhe: Aasaan Tarika",
    description: "Report mein value, unit, reference range aur H ya L ka kya matlab hai, aur doctor se kya poochna chahiye. Aasaan Hinglish mein.",
    updated: UPDATED,
    intro: "Blood report mein bahut saare numbers hote hain. Har line mein aam taur par chaar cheezein hoti hain: kaunsa test hua, aapka result, uska unit, aur us lab ki normal range.",
    sections: [
      {
        h: "Ek line ke hisse",
        items: [
          "Test ka naam: jaise haemoglobin, TSH ya fasting glucose.",
          "Result: aapke sample mein jo number (ya shabd, jaise “negative”) aaya.",
          "Unit: jaise g/dL ya mIU/L. Unit ke bina number ka matlab nahi banta.",
          "Reference range: is lab ke hisaab se is test ki aam range.",
          "Flag: kai lab range se bahar wale result ke aage H (high), L (low) ya star lagati hain.",
        ],
      },
      {
        h: "Range se bahar hona kya batata hai",
        p: "Range se upar ya neeche ka result beemari ka sanket ho bhi sakta hai aur nahi bhi. Range ke andar hona bhi poori sehat ki guarantee nahi hai. Doctor ise aapke symptoms, history aur baaki tests ke saath dekhte hain.",
      },
      {
        h: "Apni report ki range hi dekhiye",
        p: "Alag lab alag tareeke se test karti hain, isliye unki range alag ho sakti hai. Internet ki table se nahi, usi report par likhi range se tulna kijiye.",
      },
      {
        h: "Doctor ke paas jaane se pehle",
        items: [
          "Jis result par flag hai, use mark kijiye, unit aur range ke saath.",
          "Usi test ki purani reports dhoondhiye aur tareekh ke saath value likhiye.",
          "Apni dawaiyan aur supplements likhiye, aur yeh ki aap fasting mein the ya nahi.",
          "Apne teen sabse zaroori sawaal likh lijiye.",
        ],
      },
      {
        h: "Kab intezaar nahi karna",
        p: "Agar report par critical likha ho, ya seene mein dard, saans lene mein dikkat, behoshi ya confusion jaisi tez ya achanak pareshani ho, to turant doctor se miliye ya 112 par call kijiye.",
      },
    ],
    sources: [LAB_RESULTS, TALKING],
    related: ["read-blood-test-report", "lab-reference-ranges", "questions-for-your-doctor"],
  },
  {
    slug: "lab-reference-ranges",
    lang: "en-IN",
    title: "Why two labs give different normal ranges",
    metaTitle: "Why Do Lab Reference Ranges Differ? Explained",
    description: "Two labs, two normal ranges for the same test. Why it happens, how units change the numbers, and how to compare reports safely.",
    updated: UPDATED,
    intro: "You repeat a test at another lab and the normal range is not the same. That is expected, and it is why a result only makes sense next to its own lab's range.",
    sections: [
      {
        h: "Why ranges differ",
        items: [
          "Labs use different testing methods and equipment.",
          "A range is based on results from a group of healthy people, and groups differ.",
          "Some ranges depend on age, sex and other factors such as pregnancy.",
        ],
      },
      {
        h: "Check the unit first",
        p: "The same result can be written in different units. A fasting glucose of 5.5 mmol/L is about 99 mg/dL. The two numbers look far apart but describe almost the same level. Never compare numbers until the units match.",
      },
      {
        h: "Comparing results over time",
        items: [
          "Try to use the same lab for tests you repeat.",
          "Write down the date, value, unit and range together.",
          "If the lab changed, tell your doctor before reading a rise or fall as a real change.",
        ],
      },
      {
        h: "What “normal” cannot tell you",
        p: "A result outside the range may or may not mean a problem, and a result inside it does not rule one out. Your doctor decides what it means for you.",
      },
    ],
    sources: [LAB_RESULTS],
    related: ["read-blood-test-report", "organise-medical-records"],
  },
  {
    slug: "organise-medical-records",
    lang: "en-IN",
    title: "How to organise your family's medical records",
    metaTitle: "How to Organise Family Medical Records in India",
    description: "What to keep, how to name files, and how to make a one-page medical history for each family member before the next doctor visit.",
    updated: UPDATED,
    intro: "Reports end up in email, WhatsApp, a drawer and a lab's app. An hour of sorting means you can answer “when was this last tested?” in seconds.",
    sections: [
      {
        h: "What to keep",
        items: [
          "Lab reports and scan reports.",
          "Prescriptions and discharge summaries.",
          "A list of current medicines, with who prescribed each.",
          "Allergies, long-term conditions, surgeries and vaccinations.",
        ],
      },
      {
        h: "Name files so they sort themselves",
        p: "Use date, test and place, in that order: 2026-11-19_blood-count_city-lab.pdf. Writing the year first keeps files in time order. Make one folder for each person.",
      },
      {
        h: "Make a one-page history",
        items: [
          "Name, age, blood group if known, and an emergency contact.",
          "Allergies at the top, where nobody can miss them.",
          "Current medicines and long-term conditions.",
          "Major events with their year.",
        ],
      },
      {
        h: "Keep it safe",
        items: [
          "Keep the original files, even after typing out the details.",
          "Back up to a second place.",
          "Ask before storing or sharing another adult's records.",
          "Share only what a doctor needs, and remove shared links afterwards.",
        ],
      },
      {
        h: "Where SanoAI helps",
        p: "SanoAI reads the reports you upload and arranges them on a timeline, showing the line each fact came from. One account holds one person's records today, so it is not a shared family locker.",
      },
    ],
    sources: [PERSONAL_RECORDS],
    related: ["questions-for-your-doctor", "safe-to-upload-medical-reports"],
  },
  {
    slug: "safe-to-upload-medical-reports",
    lang: "en-IN",
    title: "Is it safe to upload medical reports to an AI app in India?",
    metaTitle: "Is It Safe to Upload Medical Reports to AI Apps?",
    description: "A checklist before you upload a medical report to any AI app in India, with SanoAI's own honest answers, including the limits.",
    updated: UPDATED,
    intro: "It depends on the app. A medical report holds your name, age and health details, so ask these questions before uploading one anywhere, including to us.",
    sections: [
      {
        h: "Questions to ask any app",
        items: [
          "Who runs it, and how can you contact them?",
          "Where are your files stored, and who can open them?",
          "Is anything sent to an outside AI service? Are you asked first?",
          "Can that AI provider keep or learn from what is sent?",
          "Can you delete and export everything yourself?",
          "If you share a link with a doctor, does it expire, and can you cancel it?",
        ],
      },
      {
        h: "SanoAI's answers",
        items: [
          "SanoAI is a student prototype. Please try it with sample records, not real sensitive health data.",
          "Accounts and records are kept in Google Firebase. Security rules let each signed-in account read only its own records, but the people who own the project can technically access the database.",
          "The built-in reader runs in your browser. Nothing goes to an AI service until you allow it.",
          "If you allow AI, the details needed to answer pass through our relay to a third-party provider. Providers, especially on free tiers, may keep what is sent.",
          "You can delete documents, export your data or delete your account. A monthly AI request count and a record of an approved payment reference may remain.",
          "A doctor link can be opened by anyone who has it, until it expires or you revoke it.",
        ],
      },
      {
        h: "What the law says",
        p: "India's Digital Personal Data Protection Act, 2023 and the Rules notified in November 2025 set duties for apps that handle personal data. Most of those duties apply only from May 2027, so do not take “we follow the law” as a full answer yet. Ask the questions above.",
      },
      {
        h: "Simple ways to share less",
        items: [
          "Try the app with a sample first.",
          "Cover your name, address, phone number and ID numbers before uploading a photo.",
          "Never upload Aadhaar or payment details with a report.",
        ],
      },
    ],
    sources: [{ label: "Digital Personal Data Protection Rules, 2025: Press Information Bureau, Government of India", url: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf" }],
    related: ["organise-medical-records", "read-blood-test-report"],
  },
  {
    slug: "questions-for-your-doctor",
    lang: "en-IN",
    title: "Questions to ask your doctor about your reports",
    metaTitle: "10 Questions to Ask Your Doctor About Your Reports",
    description: "Ten clear questions about your test results, and how to prepare a short medical history for a first or second opinion.",
    updated: UPDATED,
    intro: "Appointments are short. Bring your history on one page and your questions written down, with the most important first.",
    sections: [
      {
        h: "Ten questions about your results",
        items: [
          "Which of these results matter most, and why?",
          "What could explain a result outside the range?",
          "Could any of my medicines or supplements affect it?",
          "Does it need to be repeated, and when?",
          "Is any other test needed to understand it?",
          "How does it compare with my earlier results?",
          "What should I watch for, and when should I come back?",
          "What happens if we wait?",
          "Should I see a specialist?",
          "Can you write down the plan?",
        ],
      },
      {
        h: "What to carry",
        items: [
          "Your one-page history, with allergies at the top.",
          "All current medicines, or photos of the labels.",
          "The reports, plus earlier ones for the same tests.",
          "Your symptoms: when they started and what changes them.",
        ],
      },
      {
        h: "Asking for a second opinion",
        p: "A second opinion is a normal request, especially before a big decision. Take the original reports and say what you were already advised, so the second doctor can respond to it.",
      },
    ],
    sources: [TALKING],
    related: ["read-blood-test-report", "organise-medical-records"],
  },
];

export const GUIDE_BY_SLUG = Object.fromEntries(GUIDES.map((g) => [g.slug, g])) as Record<string, Guide | undefined>;
