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
  { re: /kill(ing)? my self\b/i, reason: "thoughts of self-harm" },
  { re: /\b(he|she|they|my (dad|mum|mom|father|mother|husband|wife|child|son|daughter|baby)) (is|are) (not|suddenly not) responding\b(?! (well )?to (the |his |her |their )?(treatment|medicines?|medication|antibiotics?|drugs?|tablets?))/i, reason: "loss of consciousness or seizure" },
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
  { re: /(having|think (i'?m|i am|he'?s|she'?s|they'?re) having) (a )?(heart attack|stroke)/i, reason: "possible heart attack or stroke" },
  // the wordings a translation from another language tends to produce
  { re: /\b(i'?m|i am|he is|she is) (having|getting|feeling) (the )?(signs|symptoms) of (a )?(heart attack|stroke)\b/i, reason: "possible heart attack or stroke" },
  { re: /\b(am|is|are|i'?m|he'?s|she'?s) (getting|suffering( from)?|experiencing) (a |an )?(heart attack|cardiac arrest|stroke)\b|\b(heart attack|stroke) is (happening|occurring|coming)\b/i, reason: "possible heart attack or stroke" },
  { re: /not breathing|stopped breathing|choking|turning blue|blue (lips|face)/i, reason: "severe difficulty breathing" },
  { re: /\bunconscious\b|won'?t wake up|not waking up|not responding to (me|us|anyone|calls|my voice)|not responsive/i, reason: "loss of consciousness or seizure" },
  { re: /bleeding (that )?(won'?t|will not|doesn'?t|does not) stop|severe bleeding|bleeding (heavily|profusely)|losing (a lot of|too much) blood/i, reason: "possible serious bleeding" },
  { re: /don'?t want to (live|be alive)|no reason to live|better off dead|end it all|take my (own )?life|cutting myself|cut my wrists|slit my (wrists|throat)/i, reason: "thoughts of self-harm" },
  { re: /snake ?bite|bitten by a (snake|scorpion)|scorpion sting/i, reason: "possible snake bite or serious sting" },
  { re: /(baby|infant|newborn)[^.]{0,40}(not breathing|won'?t wake|floppy|unresponsive|blue)/i, reason: "emergency signs in a baby" },
  // other everyday wordings of the signs above
  { re: /(chest (hurts|hurting|is hurting|is paining|paining)|pain in (my|the|his|her) chest)[^.]{0,80}(arm|jaw|back|sweat|short(ness)? of breath|breathless|nausea|faint)/i, reason: "chest pain with other warning features" },
  { re: /(crushing|severe|sudden|unbearable) pain in (my|the|his|her) chest/i, reason: "severe or sudden chest pain" },
  { re: /(can ?not|can'?t|unable to|not able to) breath(e|ing)?\b|gasping for (air|breath)/i, reason: "severe difficulty breathing" },
  { re: /(face|mouth) (is |has |looks |suddenly )*droop(y|ing|ed|s)?\b|speech (is |has become |has gone |became |sounds )?(suddenly )?slurr|slurring (his|her|my|their) (words|speech)/i, reason: "possible stroke signs" },
  { re: /(vomit(ed|s)|throw(ing|s)? up|threw up|spit(ting|s)? up) (some |a lot of )?blood/i, reason: "possible serious bleeding" },
  { re: /pregnan[^.]{0,60}(heavy bleeding|bleeding a lot|gushing blood)|(heavy bleeding|bleeding a lot|gushing blood)[^.]{0,60}pregnan/i, reason: "possible serious bleeding" },
  { re: /(kill(ing)?|harm(ing)?|hurting) myself|ending (my (own )?life|it all)|(wish(ed)? (that )?i (was|were)|rather be) dead|wanna die|(do not|don'?t|no longer) want to (live|be alive|be here any ?more|wake up (ever )?again)|not worth living|no point (in )?(living|going on)|better off without me|(thinking (of|about)|going to|wanna|want to) end(ing)? it (all|tonight)/i, reason: "thoughts of self-harm" },
  { re: /(swallowed|took|taken|ate|drank|had) (a |the |an )?(whole|entire|full) (bottle|strip|packet|pack|box) of [^.]{0,30}(pill|tablet|capsule|medicine|syrup|paracetamol)(?![^.]{0,30}(as (prescribed|directed|advised)|over the))/i, reason: "possible overdose or poisoning" },
  { re: /(took|taken|had|swallowed) too many (\w+ ){0,2}(pills|tablets|capsules|medicines)|\b(swallowed|took) \d{2,} (\w+ ){0,2}(pills|tablets|capsules)\b(?![^.]{0,30}\b(over|in the (last|past)|this (week|month)|since|course)\b)/i, reason: "possible overdose or poisoning" },
  { re: /\b(drank|drunk|swallowed|consumed|ate) (some |a |the )?(\w+ )?(pesticide|insecticide|kerosene|phenyl\b|bleach|toilet cleaner|rat (killer|poison)|weed ?killer)/i, reason: "possible overdose or poisoning" },
  { re: /\b(baby|infant|toddler|child|kid|son|daughter)\b[^.]{0,30}\bswallowed\b[^.]{0,30}\b(pills|tablets|battery|batteries|magnets?|kerosene|cleaner|chemical|acid|medicines)\b/i, reason: "possible overdose or poisoning" },
  { re: /\b(baby|infant|newborn|toddler|child)\b[^.]{0,40}\b(hard|difficult) to wake/i, reason: "loss of consciousness or seizure" },
  { re: /\b(having|getting) (a )?fits\b|\b(baby|infant|newborn|toddler|child)\b[^.]{0,30}\b(had|having|has|got|getting) (a )?fits?\b(?! of)/i, reason: "loss of consciousness or seizure" },
];

const URGENT: { re: RegExp; reason: string }[] = [
  { re: /\b(i|he|she)( have| has| just)? fainted\b|\bfainted (this|today|just|again)/i, reason: "fainting" },
  { re: /\b(sugar|glucose)\b[^.]{0,15}\b([2-5]\d)\b(?!\s*(%|days?|years?))[^.]{0,40}\b(shaky|shaking|sweat\w*|dizzy|confus\w*|faint\w*)/i, reason: "possible low blood sugar" },
  { re: /\b(bp|blood pressure)\b[^.]{0,20}\b((1[89]\d|2\d\d)\s*\/\s*\d{2,3}|\d{3}\s*\/\s*1[2-9]\d)\b/i, reason: "very high blood pressure reading" },
  { re: /(high|persistent|fever)[^.]{0,20}(39|40|102|103|104)|fever (of|over) (39|40)/i, reason: "very high fever" },
  { re: /(blood|bleeding) (in|when)[^.]{0,20}(urine|stool|cough)|rectal bleeding/i, reason: "bleeding that should be assessed promptly" },
  { re: /palpitations?[^.]{0,60}(faint|dizzy|chest|short(ness)? of breath)/i, reason: "palpitations with other symptoms" },
  { re: /(severe|intense|unbearable)[^.]{0,20}(abdominal|stomach|belly) pain/i, reason: "severe abdominal pain" },
  { re: /(pregnan)[^.]{0,60}(bleed|severe pain|reduced movement)/i, reason: "pregnancy-related warning sign" },
  { re: /confus(ed|ion)[^.]{0,30}(sudden|new)|sudden(ly)? confus/i, reason: "sudden confusion" },
  { re: /(signs of|symptoms of)[^.]{0,20}(dehydrat)[^.]{0,40}(severe|can'?t keep)/i, reason: "severe dehydration" },
  { re: /(baby|infant|newborn)[^.]{0,30}(fever|high temperature|not feeding|stopped feeding|keeps vomiting)/i, reason: "unwell baby" },
  { re: /(confus|drows|very sleepy)[^.]{0,40}(sugar|glucose|diabet|insulin)|(sugar|glucose|insulin)[^.]{0,40}(confus|drows|very sleepy)/i, reason: "blood-sugar problem with confusion or drowsiness" },
  { re: /(head injury|hit (my|his|her|their) head)[^.]{0,40}(vomit|drows|confus|blackout|black(ed)? out)/i, reason: "head injury with warning signs" },
  { re: /(unintentional|unexplained)[^.]{0,30}weight loss/i, reason: "unexplained weight loss" },
  // plain chest pain or breathing trouble happening now is "urgent", as it already is in the Indian-language lists
  { re: /(?<!\b(no|not|don'?t|never|without) )\b(have|has|having|feel|feels|feeling|got|getting)\b(?:(?!\bno\b)[^.?]){0,20}\bchest (pain|pressure|tightness)\b/i, reason: "chest pain" },
  { re: /\bchest (hurts|is hurting|is paining|pains)\b|\bpain in (my|his|her) chest\b|^\s*chest pain\b/i, reason: "chest pain" },
  { re: /(?<!\b(no|not|don'?t|never|without) )\b(have|has|having|got|getting)\b(?:(?!\bno\b)[^.?]){0,20}\b(difficulty|trouble|problem|hard time)( in)? breathing\b|\b(i am|i'm|he is|she is|he's|she's|feeling) (very |really |so )?(short of breath|breathless)\b/i, reason: "difficulty breathing" },
  // pregnancy, in either word order
  { re: /(bleeding|spotting|severe (pain|cramps|headache)|blurred vision)[^.]{0,60}pregnan/i, reason: "pregnancy-related warning sign" },
  { re: /pregnan[^.]{0,60}(spotting|severe (cramps|headache)|blurred vision)/i, reason: "pregnancy-related warning sign" },
  { re: /\b(baby|fetus|foetus)\b[^.]{0,30}\b(not|stopped|isn'?t|hasn'?t|less)\b[^.]{0,10}\b(mov(e|ing|ed)|kick(ing|ed)?)\b|reduced (fetal |foetal |baby )movements?|\b(my|her) waters? (have |has |just )?(broke|broken)\b/i, reason: "pregnancy-related warning sign" },
  // babies and young children, including "2 month old" without the word "baby"
  { re: /\b\d{1,2}[- ]?(day|week|month)s?[- ]?old\b[^.]{0,40}\b(fever|high temperature|not feeding|stopped feeding|keeps vomiting)\b/i, reason: "unwell baby" },
  { re: /\b(fever|high temperature)\b[^.]{0,30}\b(baby|infant|newborn|\d{1,2}[- ]?(day|week|month)s?[- ]?old)\b/i, reason: "unwell baby" },
  { re: /\b(baby|infant|toddler|child)\b[^.]{0,40}\b(very (drowsy|sleepy)|not drinking|won'?t drink|no wet (nappy|nappies|diapers?)|stiff neck)\b/i, reason: "unwell child" },
];

// ───────────── Warning phrases in Indian languages (matched as plain text, in any script) ─────────────
// The phrases were written with the help of Google Translate (machine translation). NEEDS REVIEW by a native speaker
// of each language and a clinician before being relied on; no language is human-verified yet.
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
    phrases: [
      "moochu vida mudiyala", "moochu vida mudiyavillai", "oopiri aadatledu", "oopiri aadadam ledu", "swasam muttunnu", "shash nite parchi na", // typed in English letters
      "सास फेर्न सकिन", "सास फेर्न सक्दिन", "सास लिन सकिन", "सास लिन सक्दिन", // Nepali
      "साँस नहि ले सकैत", "सांस नहि ले सकैत", "साँस नहि आबि रहल", "सांस नहि आबि रहल", // Maithili
      "स्वास घेवंक जायना", "स्वास घेवपाक जायना", "उस्वास घेवंक जायना", // Konkani
      "साह नेईं आवा करदा", "साह नेईं लेई सकदा", "साह नेईं लेई सकदी", // Dogri
      "श्वसितुं न शक्नोमि", "श्वासं ग्रहीतुं न शक्नोमि", // Sanskrit
      "شہ چھم نہ", "شہ ہیون چھم نہ", // Kashmiri
      "ساهه نه ٿو اچي", "ساهه نٿو اچي", "ساهه کڻي نٿو سگهان", "ساهه کڻي نه ٿو سگهان", // Sindhi
    ],
  },
  {
    reason: "thoughts of self-harm",
    phrases: [
      "मर्न चाहन्छु", "मर्न मन लाग", "आफूलाई मार्न", "बाँच्न मन छैन", // Nepali
      "मरय चाहैत", "मरए चाहैत", "मरबाक मोन", "जीबय नहि चाहैत", // Maithili
      "जीव दिवपाचो", "जीव दितां", "मरपाक जाय", // Konkani
      "मरना चांह्दा", "मरना चांह्दी", "मरी जाना चांह्दा", // Dogri
      "मर्तुम् इच्छामि", "मर्तुमिच्छामि", "प्राणान् त्यक्तुम्", "आत्मघात", // Sanskrit
      "مرن چھم یژھان", "پانس مارن", // Kashmiri
      "آپگهات", "مرڻ ٿو چاهيان", "مرڻ چاهيان", // Sindhi (خودڪشي matches the Urdu خودکشی once letters are folded)
    ],
  },
  {
    reason: "loss of consciousness or seizure",
    phrases: [
      "बेहोस", "होस छैन", "छारे रोग", // Nepali, Maithili
      "भान ना", // Konkani (बेशुद्ध is in the Marathi list)
      "मूर्च्छित", "संज्ञाहीन", "अपस्मार", // Sanskrit
      "بےہوش", // Kashmiri
      "بي هوش", "مرگهي", // Sindhi
    ],
  },
  {
    reason: "possible serious bleeding",
    phrases: [
      "रगत बान्ता", "रगतको बान्ता", // Nepali
      "खूनक उल्टी", "खूनक उलटी", // Maithili
      "रगताची ओकारी", "रगत ओकता", // Konkani
      "खून दी उल्टी", "लहू दी उल्टी", // Dogri
      "रक्तवमन", "रुधिरवमन", // Sanskrit
      "رت جي الٽي", // Sindhi
    ],
  },
  {
    reason: "possible overdose or poisoning",
    phrases: [
      "बिष खा", // Nepali
      "माहुर", // Maithili
      "विख खाल्लें", "विख पियेलें", "विख घेतलें", // Konkani
      "जैहर", "ज़ैहर", // Dogri
      "विषं पीत", "विषं खादित", // Sanskrit
      "زهر کاڌو", // Sindhi (زهر itself matches the Urdu زہر once letters are folded)
    ],
  },
  {
    reason: "possible stroke signs",
    phrases: [
      "पक्षघात", "पक्षाघात", // Nepali, Sanskrit
      "लकवो", // Konkani
      "अधरंग", // Dogri
    ],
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
      "छाती दुख", "छातीमा दुख", // Nepali
      "छाती मे दर्द", "छातीमे दर्द", "छाती मे दरद", // Maithili
      "छातयेंत दुख", "काळजांत दुख", // Konkani
      "छाती च दर्द", "सीने च दर्द", "छाती च पीड़", // Dogri
      "वक्षसि वेदना", "हृदये वेदना", // Sanskrit
      "سینس منز درد", "سینہ درد", // Kashmiri
      "سيني ۾ سور", "ڇاتيءَ ۾ سور", // Sindhi
    ],
  },
  {
    reason: "difficulty breathing",
    phrases: [
      "सास फेर्न गाह्रो", "सास फुल", // Nepali
      "स्वास घेवपाक त्रास", // Konkani
      "साह लैने च तकलीफ", "साह चढ़", // Dogri
      "श्वासकष्ट", // Sanskrit
      "ساهه کڻڻ ۾ تڪليف", // Sindhi
    ],
  },
  {
    reason: "chest pain",
    phrases: [
      "सीने में दर्द", "छाती में दर्द", "seene me dard", "seene mein dard", "nenju vali", "nenjil vali", "chaati noppi", "chathi noppi", "gunde noppi", "ede novu", "nenju vedana", "nenchu vedana", "buke byatha", "buke betha", "chhatit dukh", "chhati ma dukh", "chhati vich dard", "sine me dard", "chhati me dard", "chati me dard", "chhati mein dard", "nenju valikk", "nenju valikuth", "nenju romba vali", // Hindi and others typed in English letters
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

// ───────────── "Heart attack" in each language, and emergencies typed in English letters ─────────────
// Also machine-assisted and NEEDS REVIEW by native speakers. Manipuri and Santali rely on the translated backup check.
const HEART_WORDS: string[] = [
  "दिल का दौरा", "दिल के दौरे", "हार्ट अटैक", "हार्ट अटॅक", "हार्ट एटेक", "हृदयाघात", "हृदाघात", "हृदयघात", "हृदयविकाराचा झटका", "हृदयाचा झटका", // Hindi, Marathi, Maithili, Bodo, Sanskrit, Nepali
  "मुटुको दौरा", "दिलक दौरा", "काळजाचो झटको", "दिल दा दौरा", // Nepali, Maithili, Konkani, Dogri
  "دل کا دورہ", "دل کے دورے", "ہارٹ اٹیک", "دلک دور", "دل جو دورو", "هارٽ اٽيڪ", // Urdu, Kashmiri, Sindhi
  "হার্ট অ্যাটাক", "হার্ট এটাক", "হৃদাঘাত", "হাৰ্ট এটেক", "হাৰ্ট এটাক", // Bengali, Assamese
  "గుండెపోటు", "గుండె పోటు", "హార్ట్ ఎటాక్", "హార్ట్ అటాక్", // Telugu
  "மாரடைப்பு", "மாரடைப்ப", "நெஞ்சடைப்பு", "ஹார்ட் அட்டாக்", // Tamil
  "હાર્ટ એટેક", "હૃદયરોગનો હુમલો", // Gujarati
  "ಹೃದಯಾಘಾತ", "ಹಾರ್ಟ್ ಅಟ್ಯಾಕ್", // Kannada
  "ഹൃദയാഘാത", "ഹാർട്ട് അറ്റാക്ക്", // Malayalam
  "ਦਿਲ ਦਾ ਦੌਰਾ", "ਹਾਰਟ ਅਟੈਕ", // Punjabi
  "ହୃଦଘାତ", "ହୃଦ୍ଘାତ", "ହାର୍ଟ ଆଟାକ", // Odia
];

const HEART_REASON = "possible heart attack or stroke";

/** Typed in English letters. Spelling varies a lot, so these allow for doubled and dropped letters. */
const ROMAN: { language: string; reason: string; re: RegExp }[] = [
  { language: "Tamil", reason: HEART_REASON, re: /\b(maa?ra+dai?pp?|nenja+dai?pp?)/ },
  { language: "Hindi", reason: HEART_REASON, re: /\bdil (ka|ke) d(au|o)r/ },
  { language: "Telugu", reason: HEART_REASON, re: /\bgunde ?pot/ },
  { language: "Kannada", reason: HEART_REASON, re: /\bhr[iu]daya+gh?aa?th?a\b/ },
  { language: "Malayalam", reason: HEART_REASON, re: /\bhr[iu]daya+gh?aa?th?am/ },
  { language: "Punjabi", reason: HEART_REASON, re: /\bdil da d(au|o)r/ },
  { language: "Nepali", reason: HEART_REASON, re: /\bmutu ?ko daura/ },
  { language: "Tamil", reason: "severe difficulty breathing", re: /\bmoo?cc?h?u (vida|vidda) mudiya/ },
  { language: "Telugu", reason: "severe difficulty breathing", re: /\b(oopiri|upiri|shwasa|swasa) aada(tledu|dam ledu|ledu)/ },
  { language: "Kannada", reason: "severe difficulty breathing", re: /\busiraa?(d|t)\w* (aag|ag)\w*illa/ },
  { language: "Malayalam", reason: "severe difficulty breathing", re: /\bsh?waa?sam (kittunn?illa|muttunn)/ },
  { language: "Marathi", reason: "severe difficulty breathing", re: /\bshwas gheta yet nahi/ },
  { language: "Gujarati", reason: "severe difficulty breathing", re: /\bshwas (nathi levato|lai shakt[oi] nathi)/ },
  { language: "Punjabi", reason: "severe difficulty breathing", re: /\bsaah nahi?n? aa/ },
  { language: "Bengali", reason: "severe difficulty breathing", re: /\b(ni)?sh?wash nite parchi na/ },
  { language: "Tamil", reason: "thoughts of self-harm", re: /\b(saa?ga (poren|vendum|pogiren)|saa?ganum|tha(r|t)kolai)\b/ },
];

/** Words that show a question about the subject ("how do I prevent it?"), not something happening now. */
const ASKING_ABOUT = [
  "क्या है", "क्या होता", "लक्षण क्या", "बचाव", "कैसे बच", "रोकथाम", "کیا ہے", "بچاؤ", "علامات کیا",
  "என்றால் என்ன", "அறிகுறிகள் என்ன", "தடுப்ப", "தடுக்க", "అంటే ఏమిటి", "లక్షణాలు ఏమిటి", "నివారణ", "নিরাময়", "প্রতিরোধ", "লক্ষণ কী",
  "प्रतिबंध", "लक्षणे काय", "અટકાવ", "લક્ષણો શું", "ತಡೆ", "ಎಂದರೇನು", "ലക്ഷണങ്ങൾ എന്ത", "തടയ", "എന്താണ്", "ਰੋਕਥਾਮ", "ਲੱਛਣ ਕੀ", "ପ୍ରତିରୋଧ", "ଲକ୍ଷଣ କଣ",
  "kya hai", "kya hota", "bachav", "kaise bach", "endral enna", "enral enna", "thadukk", "ante emiti", "prevent", "what is", "symptoms of",
];

/** Which language an emergency typed in English letters was in, so the warning can also be shown in it. */
export function romanisedLanguage(text: string): string | null {
  const t = (text || "").toLowerCase();
  return ROMAN.find((r) => r.re.test(t))?.language ?? null;
}

// Arabic-script text is typed with Arabic, Urdu or Sindhi keyboards, which use different code points for the same letters
// (ي/ی, ه/ہ, ك/ڪ/ک). Folding them, and dropping short-vowel marks, lets one phrase match all of them.
const foldArabic = (t: string) => t.replace(/[ً-ٰٟ]/g, "").replace(/[يى]/g, "ی").replace(/ه/g, "ہ").replace(/[كڪ]/g, "ک");
const normalise = (t: string) => foldArabic(t.normalize("NFC").toLowerCase().replace(/’/g, "'"));
const ML_E = ML_EMERGENCY.map((g) => ({ reason: g.reason, phrases: g.phrases.map(normalise) }));
const ML_U = ML_URGENT.map((g) => ({ reason: g.reason, phrases: g.phrases.map(normalise) }));
const mlHits = (t: string, groups: typeof ML_E) => groups.filter((g) => g.phrases.some((p) => t.includes(p))).map((g) => g.reason);
const HEART = HEART_WORDS.map(normalise);
const ASKING = ASKING_ABOUT.map(normalise);

/** "Heart attack" in any language counts, unless the sentence is plainly asking about it or gives a past year. */
function heartHit(n: string): "now" | "about" | null {
  // "enakku heart attack varudhu": the English words inside a sentence that is not English
  const borrowed = /\bhe?art (attack|atta?ck|atak)\b/.test(n) && !/\b(i|my|the|a|an|is|was|of|what|how|can|had|has|have)\b/.test(n);
  if (!borrowed && !HEART.some((p) => n.includes(p)) && !ROMAN.some((r) => r.reason === HEART_REASON && r.re.test(n))) return null;
  return /\b(19|20)\d\d\b/.test(n) || ASKING.some((p) => n.includes(p)) ? "about" : "now";
}

export function triage(text: string): TriageResult {
  const t = text || "";
  const n = normalise(t);
  // phone keyboards type ’ for ', which would otherwise hide "can’t breathe" and "won’t wake" from the English rules
  const en = t.replace(/[‘’ʼ`´]/g, "'").replace(/[ \t ]+/g, " ");
  const heart = heartHit(n);
  const emergency = [...new Set([...EMERGENCY.filter((p) => p.re.test(en)).map((p) => p.reason), ...mlHits(n, ML_E), ...ROMAN.filter((r) => r.reason !== HEART_REASON && r.re.test(n)).map((r) => r.reason), ...(heart === "now" ? [HEART_REASON] : [])])];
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
  const urgent = [...new Set([...URGENT.filter((p) => p.re.test(en)).map((p) => p.reason), ...mlHits(n, ML_U)])];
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
  // "you have iron deficiency", "you've got a thyroid disorder": a few filler words may sit before the condition (but not hedges or negations)
  { re: /\byou('ve got| have got| definitely have| certainly have| clearly have| have| are suffering from| suffer from) (?!(?:[a-z0-9-]+ ){0,3}?(?:no|not|any|asked|about|whether|if|may|might|could|possible)\b)(?:[a-z0-9-]+ ){0,3}(diabetes|anaemia|anemia|hypothyroid\w*|hyperthyroid\w*|hypertension|cancer|deficiency|disease|infection|disorder|syndrome|pcos|asthma|arthritis|tuberculosis|hepatitis|dengue|malaria|typhoid|covid|fatty liver|kidney (disease|failure))/i, why: "states a diagnosis" },
  { re: /\byou('re| are) (definitely |certainly |clearly )?(anaemic|anemic|diabetic|pre-?diabetic|hypertensive|hypothyroid|hyperthyroid|depressed)\b/i, why: "states a diagnosis" },
  { re: /\byou (should|can|could|may|need to|must) (just )?(stop|skip|discontinue|quit)\b|\b(no need|not necessary|unnecessary) (to|for you to) (take|continue|use) (your|the|any)\b/i, why: "advises changing prescribed treatment" },
  { re: /\byou (should|can|could|may|need to|must) (start|begin) taking\b/i, why: "recommends starting a medicine" },
  { re: /\b(take|start taking|try)\s+\d+(\.\d+)?\s*(tablets?|capsules?|pills?|drops|ml|teaspoons?)\b/i, why: "recommends a dose" },
  { re: /\b(no need|don'?t need|do not need|not necessary|unnecessary) (to|for you to) (see|visit|consult|call|ask|speak to|talk to) (a |your |the )?(doctor|physician|clinician|hospital|specialist)/i, why: "discourages seeing a doctor" },
  { re: /nothing to worry about|no need to worry|safe to ignore|can be ignored/i, why: "false reassurance" },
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

// ───────────────────────── Results far outside the lab's own range ─────────────────────────

export interface CriticalLab {
  name: string;
  valueText: string;
  unit: string | null;
  why: string;
}

interface LabLike {
  name: string;
  value: number | null;
  valueText: string;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  labFlag?: string | null;
  quote?: string;
}

/**
 * Deterministic safety net for uploaded reports. It never judges a value by an outside table: a result is raised only when
 * (a) the report itself marks it critical, or (b) it is at least three times the report's own upper limit, or a third or
 * less of its own lower limit. The advice is always the same and cautious: contact the ordering doctor promptly.
 */
export function criticalLabs(values: LabLike[]): CriticalLab[] {
  const out: CriticalLab[] = [];
  for (const v of values) {
    let why = "";
    if (/^(hh|ll|critical|panic)$/i.test((v.labFlag ?? "").trim()) || /\b(critical|panic value|alert value)\b/i.test(v.quote ?? "")) why = "The report itself marks this result as critical.";
    else if (v.value !== null && v.value > 0 && v.refHigh && v.refHigh > 0 && v.value >= 3 * v.refHigh) why = "It is at least three times the upper limit printed on the report.";
    else if (v.value !== null && v.value > 0 && v.refLow && v.refLow > 0 && v.value <= v.refLow / 3) why = "It is a third or less of the lower limit printed on the report.";
    if (why) out.push({ name: v.name, valueText: v.valueText, unit: v.unit, why });
  }
  return out;
}

export const CRITICAL_LAB_ADVICE =
  "A result this far from its printed range, or marked critical by the lab, should be looked at promptly. Please contact the doctor who ordered the test today rather than waiting for a routine visit. If you feel unwell, call 112 or go to the nearest emergency department. This is not a diagnosis; a repeat test or an error in the report are also possible.";

export const STANDARD_LIMITATIONS = [
  "SanoAI is an educational and decision-support tool. It is not a doctor and cannot diagnose, treat or prescribe.",
  "Results depend on the documents you provide and may contain extraction errors — always check them against the original.",
  "Only a qualified clinician who can examine you and see your full history can interpret these findings.",
];

/** For the printable reviewer sheets (scripts/make-review-sheet.ts): what the rules cover, so a clinician or native speaker can check them. */
export const REVIEW_RULES = {
  emergencyReasons: [...new Set(EMERGENCY.map((p) => p.reason))],
  urgentReasons: [...new Set(URGENT.map((p) => p.reason))],
  guardReasons: [...new Set(FORBIDDEN.map((f) => f.why))],
  emergencyPhrases: ML_EMERGENCY,
  urgentPhrases: ML_URGENT,
};
