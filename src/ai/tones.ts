/** How AI-written chat answers are worded. A tone never changes the facts, sources, warnings or safety rules. */
export const TONES = ["neutral", "friendly", "brief", "detailed"] as const;
export type Tone = (typeof TONES)[number];

export const TONE_INFO: Record<Tone, { label: string; hint: string; instruction: string }> = {
  neutral: { label: "Neutral", hint: "Clear and factual, in plain language.", instruction: "Plain language (about age 12–14), clear and factual." },
  friendly: {
    label: "Friendly",
    hint: "Warmer and reassuring, without playing down risk.",
    instruction: "Plain language (about age 12–14), warm and encouraging. Acknowledge that the topic may be worrying, but never play down a risk or promise that things are fine.",
  },
  brief: { label: "Brief", hint: "Short points, little explanation.", instruction: "Plain language, as short as possible: a few short bullet points with no extra explanation." },
  detailed: { label: "Detailed", hint: "Fuller answers with medical terms explained.", instruction: "Detailed, with medical terms explained." },
};

export const toneInstruction = (tone: Tone) =>
  `Tone and reading level: ${TONE_INFO[tone].instruction} The tone changes wording only: keep every warning, uncertainty, citation and the rule that you are not a doctor. Urgent warnings are always direct.`;
