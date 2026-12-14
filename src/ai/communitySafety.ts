/**
 * Checks on what members write to each other. These run in the writer's browser: they stop honest mistakes, while
 * reporting and administrator removal deal with anyone who works around them. English wording only.
 */

const PHONE = /(\+91[-\s]?)?\b[6-9]\d{4}[-\s]?\d{5}\b/;
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const MEDICINE = "(medicine|medication|meds|tablet|pill|dose|dosage|insulin|metformin|statin|steroid|antibiotic)s?";
const ADVICE = [
  // telling someone else to change or start treatment ("I take 500 mg" is their own story and is fine)
  new RegExp(`\\b(you (should|must|need to|can|could)( just)? |just |please )?(stop|skip|discontinue|quit|double|halve) (taking )?(your|the) (\\w+ ){0,2}${MEDICINE}\\b`, "i"),
  /\byou (should|must|need to|can|could)( just)? (take|try|start)( taking)? (\d+ ?(mg|mcg|ml|iu|tablets?|pills?)\b|(\w+ ){0,2}\d+ ?(mg|mcg|ml|iu)\b)/i,
  /^\s*(take|try) (\w+ )?\d+ ?(mg|mcg|ml|iu)\b/i,
  /\b(cures?|will cure|guaranteed to cure|permanent cure for)\b[^.]{0,30}\b(diabetes|cancer|thyroid|bp|blood pressure|asthma|arthritis|hiv)\b/i,
];

// Abuse and swearing. Body parts and illness words are left alone ("dengue", "breast", "shiitake" must pass).
const SWEARING = [
  /\bf(?:[\s.\-_*]?u)(?:[\s.\-_*]?c)(?:[\s.\-_*]?k)\w*|\bf[*@#$]{1,3}k\w*|\bfck\w*|\b(wtf|stfu)\b|\bsh[*!]t\b/i,
  /\b(motherf\w+|shit(?!ake)\w*|bullshit\w*|bitch\w*|bastard\w*|assholes?|arseholes?|dickheads?|cunts?|sluts?|whores?|piss off)\b/i,
  // Indian languages typed in English letters
  /\b(chu+tiy[ae]\w*|madar ?cho+d\w*|be?h[ea]n ?cho+d\w*|bho?sdi\w*|bsdk|gandu|randi|harami|th?evidiya\w*|thevdiya\w*|punda|pundai|koothi|lanja|lanjakodaka\w*|boli ?maga\w*|soo?le ?maga\w*)\b/i,
  /चूतिया|मादरचोद|बहनचोद|भोसड़ी|रंडी|हरामी|தேவிடியா|புண்டை|లంజ|ಸೂಳೆ|ಬೋಳಿಮಗ/,
];

export const hasSwearing = (text: string) => SWEARING.some((re) => re.test(text));

/** Why this text should not be published, or null when it is fine. */
export function communityProblem(text: string): string | null {
  if (hasSwearing(text)) return "Please keep it respectful and remove the swear words.";
  if (PHONE.test(text) || EMAIL.test(text)) return "Please remove phone numbers and email addresses. Other members can read what you write.";
  if (ADVICE.some((re) => re.test(text))) return "Please don't tell others to start, stop or change a medicine, or promise a cure. Share your own experience and suggest they ask their doctor.";
  return null;
}
