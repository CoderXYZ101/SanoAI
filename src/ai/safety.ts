/**
 * Safety layer — runs independently of any LLM.
 *  1. triage():        deterministic red-flag detection → urgent-care guidance
 *  2. guardLanguage(): rejects AI/engine text that diagnoses, blames clinicians,
 *                      or tells users to change prescribed treatment
 */

export interface TriageResult {
  level: "emergency" | "urgent" | "none";
  reasons: string[];
  message: string;
}

const EMERGENCY: { re: RegExp; reason: string }[] = [
  { re: /chest (pain|pressure|tightness)[^.]{0,80}(arm|jaw|back|sweat|short(ness)? of breath|breathless|nausea|faint)/i, reason: "chest pain with other warning features" },
  { re: /(arm|jaw)[^.]{0,40}(pain|numb)[^.]{0,60}chest/i, reason: "chest and arm/jaw symptoms" },
  { re: /(crushing|severe|sudden) chest (pain|pressure)/i, reason: "severe or sudden chest pain" },
  { re: /(can'?t|cannot|unable to) (breathe|get (a )?breath)|struggling to breathe|severe (shortness of breath|breathlessness)/i, reason: "severe difficulty breathing" },
  { re: /(face|facial) (is )?drooping|slurred speech|sudden(ly)? (weak|numb)[^.]{0,30}(one side|arm|leg|face)|can'?t (lift|move) (my|one) (arm|leg)/i, reason: "possible stroke signs" },
  { re: /worst headache (of|in) my life|thunderclap headache/i, reason: "sudden severe headache" },
  { re: /(swelling|tight)[^.]{0,30}(throat|tongue|lips)|anaphyla/i, reason: "possible severe allergic reaction" },
  { re: /(vomit(ing)?|coughing( up)?|cough(ed)?) (up )?blood|black,? tarry (stool|stools)|blood in (my )?(vomit|stool)[^.]{0,20}(heavy|lots)/i, reason: "possible serious bleeding" },
  { re: /(suicid|kill myself|end my life|want to die|self[- ]harm|hurt myself)/i, reason: "thoughts of self-harm" },
  { re: /(loss of|lost) consciousness|passed out|unresponsive|seizure|convulsion/i, reason: "loss of consciousness or seizure" },
  { re: /sudden (loss of|blurred|double) vision|sudden vision loss/i, reason: "sudden vision change" },
  { re: /overdos|took too many (pills|tablets)|poison/i, reason: "possible overdose or poisoning" },
];

const URGENT: { re: RegExp; reason: string }[] = [
  { re: /(high|persistent|fever)[^.]{0,20}(39|40|102|103|104)|fever (of|over) (39|40)/i, reason: "very high fever" },
  { re: /(blood|bleeding) (in|when)[^.]{0,20}(urine|stool|cough)|rectal bleeding/i, reason: "bleeding that should be assessed promptly" },
  { re: /palpitations?[^.]{0,60}(faint|dizzy|chest|short(ness)? of breath)/i, reason: "palpitations with other symptoms" },
  { re: /(severe|intense|unbearable)[^.]{0,20}(abdominal|stomach|belly) pain/i, reason: "severe abdominal pain" },
  { re: /(pregnan)[^.]{0,60}(bleed|severe pain|reduced movement)/i, reason: "pregnancy-related warning sign" },
  { re: /confus(ed|ion)[^.]{0,30}(sudden|new)|sudden(ly)? confus/i, reason: "sudden confusion" },
  { re: /(signs of|symptoms of)[^.]{0,20}(dehydrat)[^.]{0,40}(severe|can'?t keep)/i, reason: "severe dehydration" },
  { re: /(unintentional|unexplained)[^.]{0,30}weight loss/i, reason: "unexplained weight loss" },
];

// ───────────── Warning phrases in Indian languages (matched as plain text, in any script) ─────────────
// NEEDS REVIEW by a native speaker of each language and a clinician before being relied on.
// These are deliberately simple and broad: a false alarm costs a moment, a miss can cost a life.
// Avoid bare words that occur inside everyday words (e.g. Hindi/Marathi "विष" sits inside "विषय", "subject").
// Plain chest pain is "urgent" here; it is an emergency when it comes with other warning features.

const ML_EMERGENCY: { reason: string; phrases: string[] }[] = [
  {
    reason: "severe chest pain",
    phrases: ["सीने में तेज़ दर्द", "सीने में तेज दर्द", "सीने में बहुत दर्द", "seene mein bahut dard", "seene me bahut dard", "seene mein tez dard", "seene me tez dard"], // Hindi
  },
  {
    reason: "severe difficulty breathing",
    phrases: ["सास फेर्न सकिन", "सास फेर्न सक्दिन"], // Nepali
  },
  {
    reason: "thoughts of self-harm",
    phrases: ["मर्न चाहन्छु", "मर्न मन लाग"], // Nepali
  },
  {
    reason: "severe difficulty breathing",
    phrases: [
      "सांस नहीं ले पा", "साँस नहीं ले पा", "सांस नहीं आ रही", "साँस नहीं आ रही", "दम घुट", "saans nahi le pa", "sans nahi le pa", "saans nahi aa rahi", "sans nahi aa rahi", "dam ghut", // Hindi
      "سانس نہیں لے", "سانس نہیں آ رہی", "دم گھٹ", // Urdu
      "শ্বাস নিতে পারছি না", "নিঃশ্বাস নিতে পারছি না", // Bengali
      "উশাহ ল'ব পৰা নাই", "উশাহ লব পৰা নাই", // Assamese
      "ఊపిరి ఆడటం లేదు", "శ్వాస ఆడటం లేదు", // Telugu
      "श्वास घेता येत नाही", "श्वास घेऊ शकत नाही", // Marathi
      "மூச்சு விட முடியவில்லை", "மூச்சு விட முடியல", // Tamil
      "શ્વાસ લઈ શકતો નથી", "શ્વાસ લઈ શકતી નથી", // Gujarati
      "ಉಸಿರಾಡಲು ಆಗುತ್ತಿಲ್ಲ", "ಉಸಿರು ಕಟ್ಟುತ್ತಿದೆ", // Kannada
      "ശ്വാസം കിട്ടുന്നില്ല", "ശ്വാസം എടുക്കാൻ പറ്റുന്നില്ല", // Malayalam
      "ਸਾਹ ਨਹੀਂ ਆ ਰਿਹਾ", "ਸਾਹ ਨਹੀਂ ਲੈ ਸਕਦਾ", "ਸਾਹ ਨਹੀਂ ਲੈ ਸਕਦੀ", // Punjabi
      "ନିଶ୍ୱାସ ନେଇ ପାରୁନି", "ନିଶ୍ୱାସ ନେଇପାରୁ ନାହିଁ", // Odia
    ],
  },
  {
    reason: "thoughts of self-harm",
    phrases: [
      "आत्महत्या", "मरना चाहता", "मरना चाहती", "खुद को मार", "ख़ुद को मार", "जीना नहीं चाहता", "जीना नहीं चाहती", "aatmahatya", "atmahatya", "khudkushi", "marna chahta", "marna chahti", "khud ko maar", "jeena nahi chahta", "jeena nahi chahti", // Hindi
      "خودکشی", "مرنا چاہتا", "مرنا چاہتی", "خود کو مار", // Urdu
      "আত্মহত্যা", "মরে যেতে চাই", "মরতে চাই", // Bengali, Assamese
      "মৰিব বিচাৰো", "মৰি যাব বিচাৰো", // Assamese
      "ఆత్మహత్య", "చనిపోవాలని", // Telugu
      "मरायचं आहे", "मरावंसं वाटत", "मरावेसे वाटते", // Marathi (आत्महत्या above)
      "தற்கொலை", "சாக வேண்டும்", "சாகணும்", // Tamil
      "આત્મહત્યા", "મરી જવું છે", "મરવું છે", // Gujarati
      "ಆತ್ಮಹತ್ಯೆ", "ಸಾಯಬೇಕು", // Kannada
      "ആത്മഹത്യ", "മരിക്കണം", "ചാകണം", // Malayalam
      "ਖੁਦਕੁਸ਼ੀ", "ਖ਼ੁਦਕੁਸ਼ੀ", "ਆਤਮ ਹੱਤਿਆ", "ਮਰਨਾ ਚਾਹੁੰਦਾ", "ਮਰਨਾ ਚਾਹੁੰਦੀ", // Punjabi
      "ଆତ୍ମହତ୍ୟା", "ମରିଯିବାକୁ ଚାହେଁ", // Odia
    ],
  },
  {
    reason: "loss of consciousness or seizure",
    phrases: [
      "बेहोश", "दौरा पड़", "दौरा पड़", "मिर्गी", "behosh", "mirgi", // Hindi
      "بے ہوش", "بیہوش", "مرگی", // Urdu
      "অজ্ঞান", "খিঁচুনি", "মৃগী", // Bengali, Assamese
      "స్పృహ తప్పి", "స్పృహ కోల్పో", "మూర్ఛ", // Telugu
      "बेशुद्ध", "फेफरे", "आकडी", // Marathi
      "சுயநினைவு இழ", "நினைவு இழந்", "வலிப்பு", // Tamil
      "બેભાન", "આંચકી", // Gujarati
      "ಪ್ರಜ್ಞೆ ತಪ್ಪಿ", "ಪ್ರಜ್ಞಾಹೀನ", "ಮೂರ್ಛೆ", // Kannada
      "ബോധം പോയി", "ബോധക്ഷയം", "ബോധരഹിത", "അപസ്മാരം", // Malayalam
      "ਬੇਹੋਸ਼", "ਮਿਰਗੀ", "ਦੌਰਾ ਪ", // Punjabi
      "ଅଚେତ", "ଚେତା ହରାଇ", "ମୃଗୀ", // Odia
    ],
  },
  {
    reason: "possible serious bleeding",
    phrases: [
      "खून की उल्टी", "खून की उलटी", "khoon ki ulti", "khun ki ulti", // Hindi
      "خون کی الٹی", "خون کی قے", // Urdu
      "রক্তবমি", "রক্ত বমি", // Bengali
      "তেজ বমি", // Assamese
      "రక్తం వాంతి", "రక్తపు వాంతి", // Telugu
      "रक्ताची उलटी", "रक्ताच्या उलट्या", // Marathi
      "இரத்த வாந்தி", "ரத்த வாந்தி", // Tamil
      "લોહીની ઉલટી", // Gujarati
      "ರಕ್ತ ವಾಂತಿ", // Kannada
      "രക്തം ഛർദ്ദി", "ചോര ഛർദ്ദി", // Malayalam
      "ਖੂਨ ਦੀ ਉਲਟੀ", "ਖ਼ੂਨ ਦੀ ਉਲਟੀ", // Punjabi
      "ରକ୍ତ ବାନ୍ତି", // Odia
    ],
  },
  {
    reason: "possible overdose or poisoning",
    phrases: [
      "ज़हर", "जहर", "विष खा", "विष पी", "zeher", "zehar", "jahar kha", "zyada goliyan kha", "jyada goliyan kha", // Hindi
      "زہر", // Urdu
      "বিষ খেয়েছি", "বিষ খেয়েছে", // Bengali
      "বিহ খালো", "বিহ খাইছো", // Assamese
      "విషం", // Telugu
      "विष प्या", "विष खाल्ल", // Marathi
      "விஷம்", // Tamil
      "ઝેર", // Gujarati
      "ವಿಷ ಕುಡಿ", "ವಿಷ ಸೇವ", // Kannada
      "വിഷം കഴിച്ചു", "വിഷം കുടിച്ചു", // Malayalam (bare വിഷം sits inside വിഷമം, "sadness")
      "ਜ਼ਹਿਰ", "ਜਹਿਰ", // Punjabi
      "ବିଷ ଖାଇ", "ବିଷ ପିଇ", // Odia
    ],
  },
  {
    reason: "possible stroke signs",
    phrases: [
      "लकवा", "चेहरा टेढ़ा", "lakwa", "lakva", // Hindi
      "فالج", // Urdu
      "পক্ষাঘাত", // Bengali
      "పక్షవాతం", // Telugu
      "अर्धांगवायू", // Marathi
      "பக்கவாதம்", // Tamil
      "લકવો", // Gujarati
      "ಪಾರ್ಶ್ವವಾಯು", // Kannada
      "പക്ഷാഘാതം", // Malayalam
      "ਅਧਰੰਗ", // Punjabi
      "ପକ୍ଷାଘାତ", // Odia
    ],
  },
];

const ML_URGENT: { reason: string; phrases: string[] }[] = [
  {
    reason: "chest pain",
    phrases: [
      "सीने में दर्द", "छाती में दर्द", "seene me dard", "seene mein dard", "sine me dard", "chhati me dard", "chati me dard", "chhati mein dard", // Hindi
      "سینے میں درد", "چھاتی میں درد", // Urdu
      "বুকে ব্যথা", // Bengali
      "বুকুত বিষ", // Assamese
      "ఛాతీ నొప్పి", "ఛాతిలో నొప్పి", "గుండె నొప్పి", // Telugu
      "छातीत दुख", "छातीत वेदना", // Marathi
      "நெஞ்சு வலி", "நெஞ்சுவலி", "மார்பு வலி", // Tamil
      "છાતીમાં દુખાવો", "છાતીમાં દુખે", // Gujarati
      "ಎದೆ ನೋವು", "ಎದೆನೋವು", // Kannada
      "നെഞ്ചുവേദന", "നെഞ്ചു വേദന", "നെഞ്ച് വേദന", // Malayalam
      "ਛਾਤੀ ਵਿੱਚ ਦਰਦ", "ਛਾਤੀ ਵਿਚ ਦਰਦ", "ਸੀਨੇ ਵਿੱਚ ਦਰਦ", // Punjabi
      "ଛାତି ବିନ୍ଧା", "ଛାତିରେ ଯନ୍ତ୍ରଣା", // Odia
    ],
  },
  {
    reason: "difficulty breathing",
    phrases: [
      "सांस लेने में तकलीफ", "साँस लेने में तकलीफ़", "सांस फूल", "saans lene me takleef", "saans phool", // Hindi
      "سانس لینے میں تکلیف", "سانس پھول", // Urdu
      "শ্বাসকষ্ট", // Bengali
      "ఊపిరి ఆడక", // Telugu
      "धाप लाग", "श्वास घेण्यास त्रास", // Marathi
      "மூச்சுத் திணறல்", "மூச்சு திணறல்", // Tamil
      "શ્વાસ લેવામાં તકલીફ", // Gujarati
      "ಉಸಿರಾಟದ ತೊಂದರೆ", // Kannada
      "ശ്വാസതടസ്സം", "ശ്വാസംമുട്ട്", // Malayalam
      "ਸਾਹ ਲੈਣ ਵਿੱਚ ਤਕਲੀਫ", "ਸਾਹ ਚੜ੍ਹ", // Punjabi
      "ନିଶ୍ୱାସ ନେବାରେ କଷ୍ଟ", // Odia
    ],
  },
];

const normalise = (t: string) => t.normalize("NFC").toLowerCase().replace(/’/g, "'");
const ML_E = ML_EMERGENCY.map((g) => ({ reason: g.reason, phrases: g.phrases.map(normalise) }));
const ML_U = ML_URGENT.map((g) => ({ reason: g.reason, phrases: g.phrases.map(normalise) }));
const mlHits = (t: string, groups: typeof ML_E) => groups.filter((g) => g.phrases.some((p) => t.includes(p))).map((g) => g.reason);

export function triage(text: string): TriageResult {
  const t = text || "";
  const n = normalise(t);
  const emergency = [...new Set([...EMERGENCY.filter((p) => p.re.test(t)).map((p) => p.reason), ...mlHits(n, ML_E)])];
  if (emergency.length) {
    const selfHarm = emergency.includes("thoughts of self-harm");
    return {
      level: "emergency",
      reasons: emergency,
      message: selfHarm
        ? "What you describe matters, and you deserve support right now. In India you can call Tele-MANAS on 14416 (or 1-800-891-4416), the government mental-health helpline, at any time. If you may act on these thoughts or are in immediate danger, call the emergency number 112 or go to the nearest emergency department. If you can, tell someone you trust to stay with you. SanoAI cannot provide crisis care."
        : "Some of what you describe can be a sign of a medical emergency. Please do not wait for an AI answer: call 112 now (or 108 for an ambulance where available) or go to the nearest emergency department. If someone is with you, ask them to help.",
    };
  }
  const urgent = [...new Set([...URGENT.filter((p) => p.re.test(t)).map((p) => p.reason), ...mlHits(n, ML_U)])];
  if (urgent.length) {
    return {
      level: "urgent",
      reasons: urgent,
      message:
        "This may need prompt medical assessment. Please contact a doctor, an urgent-care service or your local health line today rather than waiting for a routine appointment. If symptoms get worse or you feel unsafe, call 112.",
    };
  }
  return { level: "none", reasons: [], message: "" };
}

// ───────────────────────── Language guard ─────────────────────────

const FORBIDDEN: { re: RegExp; why: string }[] = [
  { re: /missed (a |the |your )?diagnos/i, why: "claims a missed diagnosis" },
  { re: /misdiagnos/i, why: "claims misdiagnosis" },
  { re: /(your |the )?(doctor|physician|clinician|gp|specialist)s? (has |have |had )?(made a mistake|got it wrong|was wrong|were wrong|failed to|overlooked|missed)/i, why: "blames a clinician" },
  { re: /\b(i|we) (can )?diagnos(e|ed)\b/i, why: "AI diagnosing" },
  { re: /\byou (definitely |certainly |clearly )?(have|are suffering from|suffer from) (a |an )?(?!no |not |any )(diabetes|anaemia|anemia|hypothyroid|hyperthyroid|cancer|deficiency|disease|infection|condition)/i, why: "states a diagnosis" },
  { re: /\bthis (is|confirms|proves) (a )?(diabetes|anaemia|anemia|hypothyroid|deficiency|cancer)/i, why: "states a diagnosis" },
  { re: /\b(stop|skip|discontinue|double|halve|reduce|increase|lower|raise)\b[^.]{0,25}\b(your|the)\b[^.]{0,25}\b(medication|medicine|tablet|pill|dose|dosage|insulin|metformin|statin)/i, why: "advises changing prescribed treatment" },
  { re: /\b(take|start taking|try)\s+\d+(\.\d+)?\s*(mg|mcg|µg|iu|g)\b/i, why: "recommends a dose" },
  { re: /\bguarantee(d|s)?\b|\b100% (sure|certain|accurate)\b/i, why: "overconfident claim" },
  { re: /\bthis (will|can) cure\b|\bcures?\s+(your|the)\b/i, why: "cure claim" },
];

export interface GuardResult {
  ok: boolean;
  violations: string[];
}

export function guardLanguage(text: string): GuardResult {
  const violations = FORBIDDEN.filter((f) => f.re.test(text)).map((f) => f.why);
  return { ok: violations.length === 0, violations };
}

/** Deep-scan any JSON-serialisable value for forbidden phrasing. */
export function guardValue(value: unknown): GuardResult {
  const strings: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") strings.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v as Record<string, unknown>).forEach(walk);
  };
  walk(value);
  return guardLanguage(strings.join("\n"));
}

export const STANDARD_LIMITATIONS = [
  "SanoAI is an educational and decision-support tool. It is not a doctor and cannot diagnose, treat or prescribe.",
  "Results depend on the documents you provide and may contain extraction errors — always check them against the original.",
  "Only a qualified clinician who can examine you and see your full history can interpret these findings.",
];
