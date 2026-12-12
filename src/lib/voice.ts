/** Speaking, listening and recording in the browser. SanoAI never stores any audio. */
import type { Language } from "./languages";

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionClass = new () => Recognition;

const recognitionClass = (): RecognitionClass | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const canListen = () => recognitionClass() !== null;

export interface Listening {
  stop(): void;
}

/** Listens once in the given language, reporting the words as they are heard. */
export function listen(code: string, on: { onText: (text: string) => void; onEnd: () => void; onError: (message: string) => void }): Listening {
  const Class = recognitionClass()!;
  const r = new Class();
  r.lang = code === "pa-IN" ? "pa-Guru-IN" : code;
  r.interimResults = true;
  r.continuous = false;
  r.onresult = (e) => on.onText(Array.from(e.results, (result) => result[0].transcript).join(" ").trim());
  r.onend = on.onEnd;
  r.onerror = (e) => {
    if (e.error === "aborted" || e.error === "no-speech") return on.onError("I didn't hear anything. Tap the microphone and try again.");
    if (e.error === "not-allowed") return on.onError("Allow microphone access for this site, then try again.");
    if (e.error === "language-not-supported") return on.onError("This browser can't listen in that language. You can type instead.");
    on.onError("Couldn't hear that. Check your connection and microphone.");
  };
  r.start();
  return { stop: () => r.stop() };
}

export const stopSpeaking = () => {
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
};

/** Plain words only: no Markdown symbols, citation numbers or in-app links. */
const spokenText = (markdown: string) =>
  markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[\d+\]/g, "")
    .replace(/[#*_>`|]/g, "")
    .replace(/\n{2,}/g, ".\n");

/** The voice the reader picked for read-aloud, remembered on this device. */
export const VOICE_KEY = "sano.voice";

/** Higher is warmer and more human. Browsers give no quality field, so this goes by the names they use. */
function naturalness(v: SpeechSynthesisVoice, code: string): number {
  let score = 0;
  if (/natural|neural|premium|enhanced|siri/i.test(v.name)) score += 100;
  if (/online|google/i.test(v.name)) score += 50;
  if (/aria|jenny|sonia|libby|neerja|swara|ava|serena|samantha|veena|karen|moira|female/i.test(v.name)) score += 20;
  if (/david|mark|zira|ravi|heera|hazel|hemant|kalpana|espeak|compact|eloquence/i.test(v.name)) score -= 30;
  if (/zira|heera|hazel|kalpana/i.test(v.name)) score += 5; // among the older voices, these are the gentler ones
  if (v.lang.replace("_", "-").toLowerCase() === code.toLowerCase()) score += 15;
  return score;
}

/** This device's voices for a language, most natural first. */
export function voicesFor(code: string, all: SpeechSynthesisVoice[] = typeof window === "undefined" ? [] : (window.speechSynthesis?.getVoices() ?? [])): SpeechSynthesisVoice[] {
  const prefix = code.split("-")[0];
  return all.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === prefix).sort((a, b) => naturalness(b, code) - naturalness(a, code));
}

const savedVoice = () => {
  try {
    return window.localStorage.getItem(VOICE_KEY);
  } catch {
    return null;
  }
};

/** Reads text aloud. Returns a message to show if this device has no voice for the language. */
export function speakText(markdown: string, language: Language, onEnd: () => void): string | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return "Read-aloud isn't supported in this browser.";
  const synth = window.speechSynthesis;
  synth.cancel();
  const voices = synth.getVoices();
  const prefix = language.code.split("-")[0];
  const devanagari = /[\u0900-\u097F]/.test(markdown);
  let options = voicesFor(language.code, voices);
  if (!options.length && devanagari) options = voicesFor("hi-IN", voices);
  const saved = savedVoice();
  const voice = options.find((v) => v.voiceURI === saved) ?? options[0];
  if (!voice && voices.length && prefix !== "en") return `This device has no ${language.name} voice. The answer is shown as text; Chrome on Android has more voices.`;
  // short pieces, because some browsers stop partway through a long passage
  const pieces = spokenText(markdown).match(/[^.!?।\n]+[.!?।]?/g)?.map((p) => p.trim()).filter((p) => p.length > 1) ?? [];
  if (!pieces.length) return null;
  pieces.forEach((piece, i) => {
    const u = new SpeechSynthesisUtterance(piece);
    u.lang = voice?.lang ?? language.code;
    if (voice) u.voice = voice;
    u.rate = 0.93; // a little slower than the default is calmer to listen to
    if (i === pieces.length - 1) u.onend = onEnd;
    u.onerror = onEnd;
    synth.speak(u);
  });
  return null;
}

export const canRecord = () => typeof window !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && "MediaRecorder" in window;

/**
 * Records until the speaker pauses (or taps stop, or 30 seconds pass) and returns the clip as base64 WAV,
 * or null if nothing was said. The clip is not saved anywhere.
 */
export async function recordClip(onDone: (wavBase64: string | null) => void): Promise<Listening> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const context = new AudioContext();
  void context.resume(); // some browsers start it paused, which would look like silence
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const chunks: Blob[] = [];
  const started = Date.now();
  let spoke = false;
  let quietSince = 0;
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((n, v) => n + v * v, 0) / samples.length);
    const now = Date.now();
    if (level > 0.012) {
      spoke = true;
      quietSince = 0;
    } else if (spoke) {
      quietSince ||= now;
      if (now - quietSince > 1800) stop();
    }
    if (now - started > 30_000 || (!spoke && now - started > 8_000)) stop();
  }, 150);
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = async () => {
    window.clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    let wav: string | null = null;
    try {
      if (spoke) wav = await toWav(await context.decodeAudioData(await new Blob(chunks).arrayBuffer()));
    } catch {
      wav = null;
    }
    void context.close();
    onDone(wav);
  };
  recorder.start();
  return {
    stop: () => {
      spoke = true; // the speaker pressed stop, so send what was recorded even if it was quiet
      stop();
    },
  };
}

async function toWav(audio: AudioBuffer): Promise<string> {
  const rate = 16_000;
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * rate)), rate);
  const source = offline.createBufferSource();
  source.buffer = audio;
  source.connect(offline.destination);
  source.start();
  const pcm = (await offline.startRendering()).getChannelData(0);
  const bytes = new Uint8Array(44 + pcm.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
