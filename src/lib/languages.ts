/**
 * Languages SanoAI can chat in, with short fixed phrases for the moments that must not depend on an AI model.
 * The phrases are machine translations (Google Translate) that must be checked by native speakers before real-world use;
 * no language is human-verified yet.
 */
export interface Language {
  name: string; // English name, used when instructing a model
  native: string; // shown to the user
  code: string; // BCP-47, for the browser's speech recognition and voices
  heading: string;
  emergency: string;
  urgent: string;
  englishOnly: string;
  disclaimer: string;
  placeholder: string;
}

/** A language whose fixed phrases reuse a widely read neighbour's (we don't invent translations we can't check). */
const like = (base: Language, name: string, native: string, code: string): Language => ({ ...base, name, native, code });

const L = (name: string, native: string, code: string, heading: string, emergency: string, urgent: string, englishOnly: string, disclaimer: string, placeholder: string): Language => ({ name, native, code, heading, emergency, urgent, englishOnly, disclaimer, placeholder });

export const ENGLISH = L("English", "English", "en-IN", "Please seek urgent help now", "Call 112 now (108 for an ambulance) or go to the nearest hospital.", "Please see a doctor soon. Call 112 if it gets worse.", "", "SanoAI shares general information, not a diagnosis. Please talk to a doctor.", "Type or speak your question…");

const BASE: Language[] = [
  ENGLISH,
  L("Hindi", "हिन्दी", "hi-IN", "तुरंत मदद लें", "यह आपात स्थिति हो सकती है। अभी 112 पर कॉल करें (एम्बुलेंस के लिए 108) या नज़दीकी अस्पताल जाएँ। अगर खुद को नुकसान पहुँचाने के विचार आएँ, तो Tele-MANAS 14416 पर कॉल करें।", "आपको जल्द डॉक्टर को दिखाना चाहिए। हालत बिगड़े तो 112 पर कॉल करें।", "अभी AI उपलब्ध नहीं है, इसलिए यह जवाब अंग्रेज़ी में है।", "SanoAI सामान्य जानकारी देता है, निदान नहीं। अपने डॉक्टर से सलाह लें।", "अपना सवाल लिखें या बोलें…"),
  L("Bengali", "বাংলা", "bn-IN", "এখনই সাহায্য নিন", "এটি জরুরি অবস্থা হতে পারে। এখনই 112 নম্বরে কল করুন (অ্যাম্বুলেন্সের জন্য 108) অথবা নিকটতম হাসপাতালে যান। নিজের ক্ষতি করার চিন্তা এলে Tele-MANAS 14416 নম্বরে কল করুন।", "আপনার দ্রুত ডাক্তার দেখানো উচিত। অবস্থা খারাপ হলে 112 নম্বরে কল করুন।", "এই মুহূর্তে AI পাওয়া যাচ্ছে না, তাই উত্তরটি ইংরেজিতে।", "SanoAI সাধারণ তথ্য দেয়, রোগ নির্ণয় নয়। আপনার ডাক্তারের পরামর্শ নিন।", "আপনার প্রশ্ন লিখুন বা বলুন…"),
  L("Telugu", "తెలుగు", "te-IN", "వెంటనే సహాయం పొందండి", "ఇది అత్యవసర పరిస్థితి కావచ్చు. ఇప్పుడే 112 కు కాల్ చేయండి (అంబులెన్స్ కోసం 108) లేదా దగ్గరలోని ఆసుపత్రికి వెళ్లండి. మీకు మీరే హాని చేసుకోవాలనే ఆలోచనలు ఉంటే Tele-MANAS 14416 కు కాల్ చేయండి.", "మీరు త్వరగా డాక్టర్‌ను కలవాలి. పరిస్థితి విషమిస్తే 112 కు కాల్ చేయండి.", "ప్రస్తుతం AI అందుబాటులో లేదు, కాబట్టి ఈ సమాధానం ఇంగ్లీష్‌లో ఉంది.", "SanoAI సాధారణ సమాచారం ఇస్తుంది, రోగ నిర్ధారణ కాదు. మీ డాక్టర్‌ను సంప్రదించండి.", "మీ ప్రశ్నను టైప్ చేయండి లేదా చెప్పండి…"),
  L("Marathi", "मराठी", "mr-IN", "लगेच मदत घ्या", "ही आपत्कालीन स्थिती असू शकते. आत्ताच 112 वर कॉल करा (रुग्णवाहिकेसाठी 108) किंवा जवळच्या रुग्णालयात जा. स्वतःला इजा करण्याचे विचार येत असल्यास Tele-MANAS 14416 वर कॉल करा.", "तुम्ही लवकर डॉक्टरांना दाखवावे. प्रकृती बिघडल्यास 112 वर कॉल करा.", "सध्या AI उपलब्ध नाही, त्यामुळे हे उत्तर इंग्रजीत आहे.", "SanoAI सामान्य माहिती देते, निदान नाही. तुमच्या डॉक्टरांचा सल्ला घ्या.", "तुमचा प्रश्न लिहा किंवा बोला…"),
  L("Tamil", "தமிழ்", "ta-IN", "உடனே உதவி பெறுங்கள்", "இது அவசர நிலையாக இருக்கலாம். இப்போதே 112 ஐ அழைக்கவும் (ஆம்புலன்ஸுக்கு 108) அல்லது அருகிலுள்ள மருத்துவமனைக்குச் செல்லவும். உங்களுக்கு நீங்களே தீங்கு செய்யும் எண்ணம் இருந்தால் Tele-MANAS 14416 ஐ அழைக்கவும்.", "நீங்கள் விரைவில் மருத்துவரைப் பார்க்க வேண்டும். நிலை மோசமானால் 112 ஐ அழைக்கவும்.", "தற்போது AI கிடைக்கவில்லை, எனவே இந்தப் பதில் ஆங்கிலத்தில் உள்ளது.", "SanoAI பொதுவான தகவல் தருகிறது, நோய் கண்டறிதல் அல்ல. உங்கள் மருத்துவரை அணுகவும்.", "உங்கள் கேள்வியைத் தட்டச்சு செய்யுங்கள் அல்லது பேசுங்கள்…"),
  L("Gujarati", "ગુજરાતી", "gu-IN", "તરત મદદ લો", "આ કટોકટીની સ્થિતિ હોઈ શકે છે. હમણાં જ 112 પર કૉલ કરો (એમ્બ્યુલન્સ માટે 108) અથવા નજીકની હોસ્પિટલમાં જાઓ. પોતાને નુકસાન પહોંચાડવાના વિચારો આવે તો Tele-MANAS 14416 પર કૉલ કરો.", "તમારે જલદી ડૉક્ટરને બતાવવું જોઈએ. તબિયત બગડે તો 112 પર કૉલ કરો.", "હાલમાં AI ઉપલબ્ધ નથી, તેથી આ જવાબ અંગ્રેજીમાં છે.", "SanoAI સામાન્ય માહિતી આપે છે, નિદાન નહીં. તમારા ડૉક્ટરની સલાહ લો.", "તમારો પ્રશ્ન લખો અથવા બોલો…"),
  L("Kannada", "ಕನ್ನಡ", "kn-IN", "ತಕ್ಷಣ ಸಹಾಯ ಪಡೆಯಿರಿ", "ಇದು ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಾಗಿರಬಹುದು. ಈಗಲೇ 112 ಗೆ ಕರೆ ಮಾಡಿ (ಆಂಬ್ಯುಲೆನ್ಸ್‌ಗೆ 108) ಅಥವಾ ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆಗೆ ಹೋಗಿ. ನಿಮಗೆ ನೀವೇ ಹಾನಿ ಮಾಡಿಕೊಳ್ಳುವ ಯೋಚನೆಗಳಿದ್ದರೆ Tele-MANAS 14416 ಗೆ ಕರೆ ಮಾಡಿ.", "ನೀವು ಬೇಗ ವೈದ್ಯರನ್ನು ಕಾಣಬೇಕು. ಸ್ಥಿತಿ ಹದಗೆಟ್ಟರೆ 112 ಗೆ ಕರೆ ಮಾಡಿ.", "ಸದ್ಯಕ್ಕೆ AI ಲಭ್ಯವಿಲ್ಲ, ಆದ್ದರಿಂದ ಈ ಉತ್ತರ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿದೆ.", "SanoAI ಸಾಮಾನ್ಯ ಮಾಹಿತಿ ನೀಡುತ್ತದೆ, ರೋಗನಿರ್ಣಯವಲ್ಲ. ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.", "ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಹೇಳಿ…"),
  L("Malayalam", "മലയാളം", "ml-IN", "ഉടൻ സഹായം തേടുക", "ഇത് അടിയന്തര സാഹചര്യമാകാം. ഇപ്പോൾ തന്നെ 112 ൽ വിളിക്കുക (ആംബുലൻസിന് 108) അല്ലെങ്കിൽ അടുത്തുള്ള ആശുപത്രിയിൽ പോകുക. സ്വയം ഉപദ്രവിക്കാനുള്ള ചിന്തകളുണ്ടെങ്കിൽ Tele-MANAS 14416 ൽ വിളിക്കുക.", "നിങ്ങൾ വേഗം ഡോക്ടറെ കാണണം. നില വഷളായാൽ 112 ൽ വിളിക്കുക.", "ഇപ്പോൾ AI ലഭ്യമല്ല, അതിനാൽ ഈ മറുപടി ഇംഗ്ലീഷിലാണ്.", "SanoAI പൊതുവായ വിവരങ്ങൾ നൽകുന്നു, രോഗനിർണ്ണയമല്ല. നിങ്ങളുടെ ഡോക്ടറെ സമീപിക്കുക.", "നിങ്ങളുടെ ചോദ്യം ടൈപ്പ് ചെയ്യുകയോ പറയുകയോ ചെയ്യുക…"),
  L("Punjabi", "ਪੰਜਾਬੀ", "pa-IN", "ਤੁਰੰਤ ਮਦਦ ਲਓ", "ਇਹ ਐਮਰਜੈਂਸੀ ਹੋ ਸਕਦੀ ਹੈ। ਹੁਣੇ 112 'ਤੇ ਕਾਲ ਕਰੋ (ਐਂਬੂਲੈਂਸ ਲਈ 108) ਜਾਂ ਨੇੜਲੇ ਹਸਪਤਾਲ ਜਾਓ। ਜੇ ਖੁਦ ਨੂੰ ਨੁਕਸਾਨ ਪਹੁੰਚਾਉਣ ਦੇ ਖਿਆਲ ਆਉਣ, ਤਾਂ Tele-MANAS 14416 'ਤੇ ਕਾਲ ਕਰੋ।", "ਤੁਹਾਨੂੰ ਜਲਦੀ ਡਾਕਟਰ ਨੂੰ ਦਿਖਾਉਣਾ ਚਾਹੀਦਾ ਹੈ। ਹਾਲਤ ਵਿਗੜੇ ਤਾਂ 112 'ਤੇ ਕਾਲ ਕਰੋ।", "ਇਸ ਵੇਲੇ AI ਉਪਲਬਧ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਇਹ ਜਵਾਬ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਹੈ।", "SanoAI ਆਮ ਜਾਣਕਾਰੀ ਦਿੰਦਾ ਹੈ, ਬਿਮਾਰੀ ਦੀ ਪਛਾਣ ਨਹੀਂ। ਆਪਣੇ ਡਾਕਟਰ ਨਾਲ ਸਲਾਹ ਕਰੋ।", "ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ ਜਾਂ ਬੋਲੋ…"),
  L("Odia", "ଓଡ଼ିଆ", "or-IN", "ତୁରନ୍ତ ସାହାଯ୍ୟ ନିଅନ୍ତୁ", "ଏହା ଜରୁରୀକାଳୀନ ପରିସ୍ଥିତି ହୋଇପାରେ। ଏବେ 112 କୁ କଲ କରନ୍ତୁ (ଆମ୍ବୁଲାନ୍ସ ପାଇଁ 108) କିମ୍ବା ନିକଟସ୍ଥ ଡାକ୍ତରଖାନାକୁ ଯାଆନ୍ତୁ। ନିଜକୁ କ୍ଷତି ପହଞ୍ଚାଇବାର ଚିନ୍ତା ଆସିଲେ Tele-MANAS 14416 କୁ କଲ କରନ୍ତୁ।", "ଆପଣ ଶୀଘ୍ର ଡାକ୍ତରଙ୍କୁ ଦେଖାନ୍ତୁ। ଅବସ୍ଥା ଖରାପ ହେଲେ 112 କୁ କଲ କରନ୍ତୁ।", "ବର୍ତ୍ତମାନ AI ଉପଲବ୍ଧ ନାହିଁ, ତେଣୁ ଏହି ଉତ୍ତର ଇଂରାଜୀରେ ଅଛି।", "SanoAI ସାଧାରଣ ସୂଚନା ଦିଏ, ରୋଗ ନିର୍ଣ୍ଣୟ ନୁହେଁ। ଆପଣଙ୍କ ଡାକ୍ତରଙ୍କ ପରାମର୍ଶ ନିଅନ୍ତୁ।", "ଆପଣଙ୍କ ପ୍ରଶ୍ନ ଲେଖନ୍ତୁ କିମ୍ବା କୁହନ୍ତୁ…"),
  L("Assamese", "অসমীয়া", "as-IN", "তৎক্ষণাত সহায় লওক", "এইটো জৰুৰীকালীন অৱস্থা হ'ব পাৰে। এতিয়াই 112 লৈ ফোন কৰক (এম্বুলেন্সৰ বাবে 108) বা ওচৰৰ চিকিৎসালয়লৈ যাওক। নিজৰ ক্ষতি কৰাৰ চিন্তা আহিলে Tele-MANAS 14416 লৈ ফোন কৰক।", "আপুনি সোনকালে চিকিৎসকক দেখুওৱা উচিত। অৱস্থা বেয়া হ'লে 112 লৈ ফোন কৰক।", "এই মুহূৰ্তত AI উপলব্ধ নহয়, সেয়ে উত্তৰটো ইংৰাজীত।", "SanoAI-এ সাধাৰণ তথ্য দিয়ে, ৰোগ নিৰ্ণয় নহয়। আপোনাৰ চিকিৎসকৰ পৰামৰ্শ লওক।", "আপোনাৰ প্ৰশ্ন লিখক বা কওক…"),
  L("Urdu", "اردو", "ur-IN", "فوراً مدد لیں", "یہ ہنگامی صورتحال ہو سکتی ہے۔ ابھی 112 پر کال کریں (ایمبولینس کے لیے 108) یا قریبی ہسپتال جائیں۔ اگر خود کو نقصان پہنچانے کے خیالات آئیں تو Tele-MANAS 14416 پر کال کریں۔", "آپ کو جلد ڈاکٹر کو دکھانا چاہیے۔ حالت بگڑے تو 112 پر کال کریں۔", "اس وقت AI دستیاب نہیں ہے، اس لیے یہ جواب انگریزی میں ہے۔", "SanoAI عمومی معلومات دیتا ہے، تشخیص نہیں۔ اپنے ڈاکٹر سے مشورہ کریں۔", "اپنا سوال لکھیں یا بولیں…"),
];

const byName = (name: string) => BASE.find((l) => l.name === name)!;
const HINDI = byName("Hindi");
const URDU = byName("Urdu");

export const LANGUAGES: Language[] = [
  ...BASE,
  L("Nepali", "नेपाली", "ne-NP", "तुरुन्तै सहयोग लिनुहोस्", "यो आपतकालीन अवस्था हुन सक्छ। नेपालमा हुनुहुन्छ भने एम्बुलेन्सका लागि 102 मा फोन गर्नुहोस्; भारतमा 112 (एम्बुलेन्सका लागि 108)। वा नजिकैको अस्पताल जानुहोस्। आफूलाई हानि पुर्‍याउने विचार आए नेपालमा 1166 (आत्महत्या रोकथाम हेल्पलाइन), भारतमा Tele-MANAS 14416 मा फोन गर्नुहोस्।", "तपाईंले चाँडै डाक्टरलाई देखाउनुपर्छ। अवस्था बिग्रिए नेपालमा 102, भारतमा 112 मा फोन गर्नुहोस्।", "अहिले AI उपलब्ध छैन, त्यसैले यो उत्तर अंग्रेजीमा छ।", "SanoAI सामान्य जानकारी दिन्छ, रोगको निदान होइन। आफ्नो डाक्टरसँग सल्लाह लिनुहोस्।", "आफ्नो प्रश्न लेख्नुहोस् वा बोल्नुहोस्…"),
  like(HINDI, "Maithili", "मैथिली", "mai-IN"),
  like(HINDI, "Konkani", "कोंकणी", "kok-IN"),
  like(HINDI, "Dogri", "डोगरी", "doi-IN"),
  like(HINDI, "Bodo", "बर'", "brx-IN"),
  like(HINDI, "Sanskrit", "संस्कृतम्", "sa-IN"),
  like(URDU, "Kashmiri", "کٲشُر", "ks-IN"),
  like(URDU, "Sindhi", "سنڌي", "sd-IN"),
  like(ENGLISH, "Manipuri", "ꯃꯩꯇꯩꯂꯣꯟ", "mni-IN"),
  like(ENGLISH, "Santali", "ᱥᱟᱱᱛᱟᱲᱤ", "sat-IN"),
  like(HINDI, "Hinglish", "Hinglish", "hi-Latn"),
];

/** Languages the browser's own speech recognition can usually hear. Others need SanoAI AI to listen. */
export const browserCanHear = (l: Language) => ["English", "Hindi", "Bengali", "Telugu", "Marathi", "Tamil", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Urdu", "Nepali"].includes(l.name);

/** Hindi typed in English letters, recognised from a few very common words. */
const HINGLISH = /\b(mujhe|mera|meri|kya|kyu|kyun|kaise|kaisa|nahi|nhi|hai|hain|raha|rahi|dard|bukhar|pet|sir|thakan|kamzori|chakkar|batao|bataye)\b/gi;
export const looksHinglish = (text: string) => new Set((text.match(HINGLISH) ?? []).map((w) => w.toLowerCase())).size >= 2;

export const findLanguage = (value: string | null | undefined): Language | null => LANGUAGES.find((l) => l.name === value || l.native === value || l.code === value) ?? null;

const SCRIPTS: [RegExp, string][] = [
  [/[ऀ-ॿ]/g, "Hindi"],
  [/[ঀ-৿]/g, "Bengali"],
  [/[਀-੿]/g, "Punjabi"],
  [/[઀-૿]/g, "Gujarati"],
  [/[଀-୿]/g, "Odia"],
  [/[஀-௿]/g, "Tamil"],
  [/[ఀ-౿]/g, "Telugu"],
  [/[ಀ-೿]/g, "Kannada"],
  [/[ഀ-ൿ]/g, "Malayalam"],
  [/[؀-ۿ]/g, "Urdu"],
  [/[\uABC0-\uABFF]/g, "Manipuri"],
  [/[\u1C50-\u1C7F]/g, "Santali"],
];

/** The language of text written in an Indian (or Urdu) script; null for English letters. */
export function detectByScript(text: string): Language | null {
  let best: { name: string; count: number } | null = null;
  for (const [re, name] of SCRIPTS) {
    // the danda "।" lives in the Devanagari block but is used by several languages, so it is not counted
    const count = (text.replace(/[।॥]/g, "").match(re) ?? []).length;
    if (count >= 3 && (!best || count > best.count)) best = { name, count };
  }
  if (!best) return null;
  // languages that share a script are told apart by letters or common words
  if (best.name === "Hindi") {
    // Nepali, Maithili, Konkani and Sanskrit are checked by their own common words
    if (/(मलाई|हुन्छ|छैन|भयो|कसरी|तपाईं|दुखेको)/.test(text)) return findLanguage("Nepali");
    if (/(अछि|छैक|हमरा|कियैक|दुखाइत)/.test(text)) return findLanguage("Maithili");
    if (/(म्हाका|म्हजें|कितें|कित्याक)/.test(text)) return findLanguage("Konkani");
    if (/(अस्ति|अस्मि|अहम्|किम्)/.test(text)) return findLanguage("Sanskrit");
    if (/(आहे|आहेत|माझ|मला|नाही|काय)/.test(text)) return findLanguage("Marathi");
  }
  if (best.name === "Bengali" && /[ৰৱ]/.test(text)) return findLanguage("Assamese");
  // Sindhi and Kashmiri use letters Urdu doesn't (ڪ ٽ ڏ ڙ ڳ ڻ ۾ …; ٲ ۆ ۄ and the vowel signs ٕ ٚ)
  if (best.name === "Urdu" && /[ڪٻڀٽٺڄڃڇڏڌڍڙڳڱڻ۾]/.test(text)) return findLanguage("Sindhi");
  if (best.name === "Urdu" && /[ٲۆۄٕٚ]/.test(text)) return findLanguage("Kashmiri");
  return findLanguage(best.name);
}

/**
 * Which language to answer in. What the person actually typed or said wins; otherwise their chosen language.
 * null means "mirror the user's message" (for example English, or Hindi typed in English letters).
 */
export function replyLanguage(preference: string, message: string): Language | null {
  const typed = detectByScript(message);
  const chosen = findLanguage(preference);
  if (typed) {
    // keep an explicit choice between languages that share a script (Hindi/Marathi, Bengali/Assamese)
    const shared = [["Hindi", "Marathi", "Nepali", "Maithili", "Konkani", "Dogri", "Bodo", "Sanskrit"], ["Bengali", "Assamese", "Manipuri"], ["Urdu", "Kashmiri", "Sindhi"]].some((g) => chosen && g.includes(chosen.name) && g.includes(typed.name));
    return shared ? chosen : typed;
  }
  if (!chosen && preference === "auto" && looksHinglish(message)) return findLanguage("Hinglish");
  return chosen;
}
