"use client";
import { motion } from "framer-motion";
import { BookOpen, FileText, Gauge, History, Mic, PanelLeftClose, PanelLeftOpen, Paperclip, Plus, Send, Settings2, Square, Trash2, Volume2, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { clearAsk, takeAsk } from "@/lib/askHandoff";
import type { ChatMessageDTO, DocumentDTO } from "@/ai/types";
import { Markdown } from "@/components/Markdown";
import { AiModeChip, Button, Callout, ErrorState, LogoMark, useToast } from "@/components/ui";
import { ResizeHandle, usePanel } from "@/components/shell/panels";
import { pendingSend, seenSend, startSend, type ChatReply, type PendingSend } from "@/lib/chatPending";
import { apiFetch, ApiClientError } from "@/lib/client";
import { transcribeSpeech } from "@/ai/transcribe";
import { managedAiUrl } from "@/lib/aiKeys";
import { useAuth } from "@/lib/auth";
import { browserCanHear, detectByScript, ENGLISH, findLanguage, LANGUAGES } from "@/lib/languages";
import { canListen, canRecord, listen, recordClip, speakText, stopSpeaking, VOICE_KEY, voicesFor, type Listening } from "@/lib/voice";

interface Conv {
  id: string;
  title: string;
  updated_at: string;
}

const STARTERS = [
  "Summarise my medical records",
  "Which of my results are outside the lab's range?",
  "What might be missing from my records?",
  "Prepare questions for my next appointment",
];

const GREETINGS = ["What is on your mind today?", "Let's noodle on it.", "What shall we figure out today?"];

const LANG_KEY = "sano.chatLang";

function Assistant() {
  const params = useSearchParams();
  const [convs, setConvs] = useState<Conv[]>([]);
  const [convId, setConvId] = useState<string | null>(params.get("c"));
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [input, setInput] = useState("");
  // a question typed on Home, handed over privately (not in the web address)
  useEffect(() => {
    const q = takeAsk();
    if (q) setInput(q);
  }, []);
  const [sending, setSending] = useState(false); // the chat on screen is waiting for its answer
  const [waiting, setWaiting] = useState(false); // some chat is: one question at a time
  const shown = useRef<PendingSend | null>(null); // the unanswered question whose chat is on screen
  const screen = useRef({ convId, messages }); // what is on screen now, for callbacks that outlive a render
  screen.current = { convId, messages };
  const [error, setError] = useState<{ text: string; retry: string } | null>(null);
  const [showList, setShowList] = useState(false); // phones: the list slides over the chat
  const [showSettings, setShowSettings] = useState(false);
  const [greeting, setGreeting] = useState(GREETINGS[0]);
  const chats = usePanel("chats", 264, (w) => Math.min(Math.max(w, 200), 380));
  const [turnStart, setTurnStart] = useState(-1); // index of the message just sent, which is scrolled to the top
  const [turn, setTurn] = useState(0);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [lang, setLang] = useState("auto"); // "auto" or a language name
  const [aiAllowed, setAiAllowed] = useState(false); // the user chose Sano AI
  const [understanding, setUnderstanding] = useState(false);
  const [detectFailed, setDetectFailed] = useState(false); // then "auto" falls back to the browser's voice typing
  const alive = useRef(true);
  const recRef = useRef<Listening | null>(null);
  const userId = useAuth().user?.id;
  const me = userId ?? "";
  const chosen = findLanguage(lang);
  useEffect(() => {
    setLang(window.localStorage.getItem(LANG_KEY) ?? "auto");
    window.speechSynthesis?.getVoices(); // voices load in the background
    alive.current = true;
    return () => {
      alive.current = false; // leaving the page: release the microphone and send nothing
      recRef.current?.stop();
      stopSpeaking();
    };
  }, []);
  const pickLanguage = (value: string) => {
    setLang(value);
    window.localStorage.setItem(LANG_KEY, value);
  };
  const [ctx, setCtx] = useState<{ memory: boolean; mode: string } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const turnBox = useRef<HTMLDivElement>(null);
  const jumpToEnd = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const loadList = useCallback(async () => {
    try {
      setConvs((await apiFetch<{ conversations: Conv[] }>("/api/chat")).conversations);
    } catch {
      /* non-critical */
    }
  }, []);

  useEffect(() => {
    setGreeting(GREETINGS[Math.floor(Math.random() * GREETINGS.length)]);
  }, [convId]);

  useEffect(() => {
    void loadList();
    apiFetch<{ settings: { consentChatMemory: boolean; consentExternalAi: boolean }; ai: { effective: string } }>("/api/auth/me").then((m) => { setCtx({ memory: m.settings.consentChatMemory, mode: m.ai.effective }); setAiAllowed(m.settings.consentExternalAi); }).catch(() => {});
  }, [loadList]);

  /** Puts a chat that is still waiting for its answer on screen. */
  const show = useCallback((s: PendingSend) => {
    shown.current = s;
    setConvId(s.convId);
    setMessages([...s.before, s.question]);
    setSending(true);
    setTurnStart(s.before.length);
    setTurn((t) => t + 1);
  }, []);

  const open = useCallback(async (id: string | null) => {
    shown.current = null;
    setSending(false);
    setError(null);
    setShowList(false);
    const unanswered = pendingSend(me);
    if (id && unanswered?.convId === id) return show(unanswered);
    setConvId(id);
    setTurnStart(-1);
    if (!id) return setMessages([]);
    try {
      jumpToEnd.current = true;
      const loaded = (await apiFetch<{ messages: ChatMessageDTO[] }>(`/api/chat/${id}`)).messages;
      setMessages(loaded);
      // a new chat opened from the list before its first answer arrived
      const s = pendingSend(me);
      if (s && !s.convId && loaded.at(-1)?.role === "user" && loaded.at(-1)?.content === s.question.content) {
        shown.current = s;
        setSending(true);
      }
    } catch (e) {
      setError({ text: (e as Error).message, retry: "" });
    }
  }, [me, show]);

  useEffect(() => {
    const c = params.get("c");
    if (c) void open(c);
  }, [params, open]);

  // a newly sent message goes to the top of the window, with room below it for the answer
  useLayoutEffect(() => {
    const box = scroller.current;
    const current = turnBox.current;
    if (!turn || !box || !current) return;
    current.style.minHeight = `${box.clientHeight - 40}px`;
    box.scrollTo({ top: current.offsetTop - 16, behavior: "smooth" });
  }, [turn]);

  // an older conversation opens at its latest message
  useLayoutEffect(() => {
    if (!jumpToEnd.current || !messages.length || !scroller.current) return;
    jumpToEnd.current = false;
    scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages]);

  /** Waits for an answer and shows it, unless the person has moved on to another page or chat. */
  function watch(s: PendingSend, spoken = false) {
    setWaiting(true);
    const arrived = (done: () => void, failed = false) => {
      // left the page: keep it for the next visit, and say when it is ready
      if (!alive.current) {
        if (!window.location.pathname.startsWith("/assistant")) toast(failed ? "Sano couldn't answer your question. Open Ask Sano to retry." : "Sano has answered. Open Ask Sano to read it.", failed ? "err" : "ok");
        return;
      }
      seenSend(s);
      setWaiting(false);
      void loadList();
      if (shown.current !== s) return; // reading another chat
      shown.current = null;
      setSending(false);
      done();
    };
    s.reply.then(
      (r) =>
        arrived(() => {
          setConvId(r.conversationId);
          setMessages([...s.before, ...r.messages]);
          // asked by voice → answer by voice
          const reply = r.messages.find((x) => x.role === "assistant");
          if (spoken && reply) speak(reply);
        }),
      (e) =>
        arrived(() => {
          setMessages(s.before);
          setError({ text: e instanceof ApiClientError ? e.message : "Something went wrong.", retry: s.question.content });
        }, true),
    );
  }

  // back on this page: pick up the answer that was on its way
  useEffect(() => {
    const s = pendingSend(me);
    if (!s) return;
    if (!params.get("c") && !takeAsk()) show(s);
    watch(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function send(text = input, spoken = false, language = lang) {
    const message = text.trim();
    if (!message || pendingSend(me)) return;
    clearAsk();
    setInput("");
    setError(null);
    const { convId: conversationId, messages: before } = screen.current;
    const s: PendingSend = {
      userId: me,
      convId: conversationId,
      before,
      question: { id: `tmp-${Date.now()}`, role: "user", content: message, createdAt: new Date().toISOString() },
      reply: apiFetch<ChatReply>("/api/chat", { method: "POST", json: { conversationId, message, language } }),
    };
    startSend(s);
    show(s);
    watch(s, spoken);
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("docType", "auto");
      const r = await apiFetch<{ document: DocumentDTO }>("/api/documents", { method: "POST", body: fd });
      toast(r.document.status === "processed" ? `${file.name} added to your records.` : `${file.name} saved but needs its text — see My Medical Records.`, r.document.status === "processed" ? "ok" : "err");
      if (r.document.status === "processed") send(`I just uploaded “${r.document.title}”. Please summarise my records, including this new document.`);
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setUploading(false);
    }
  }

  /** Records, lets Sano AI work out the language and the words, then sends them. */
  async function listenAndDetect() {
    setListening(true);
    try {
      recRef.current = await recordClip(async (wav) => {
        if (!alive.current) return;
        setListening(false);
        if (!wav) return toast("I didn't hear anything. Tap the microphone and try again.", "err");
        setUnderstanding(true);
        try {
          const heard = await transcribeSpeech(userId!, wav);
          if (!heard.text) return toast("I didn't catch any words. Please try again.", "err");
          setInput(heard.text);
          send(heard.text, true, chosen?.name ?? findLanguage(heard.language)?.name ?? lang);
        } catch (e) {
          setDetectFailed(true);
          toast((e as Error).message, "err");
        } finally {
          setUnderstanding(false);
        }
      });
    } catch {
      setListening(false);
      toast("Allow microphone access for this site, then try again.", "err");
    }
  }

  function toggleMic() {
    if (listening) return recRef.current?.stop();
    stopSpeaking();
    setSpeaking(null);
    // automatic detection (and languages the browser can't hear) use Sano AI; otherwise the browser listens
    if (managedAiUrl() && aiAllowed && userId && canRecord() && (chosen ? !browserCanHear(chosen) : !detectFailed)) return void listenAndDetect();
    if (!canListen()) return toast("Voice typing isn't supported in this browser. Try Chrome or Edge.", "err");
    if (chosen && !browserCanHear(chosen)) return toast(`To speak ${chosen.native}, switch on Sano AI in Settings. You can also type.`, "err");
    // speech recognition needs one language: the chosen one, otherwise the device's, otherwise English
    const code = chosen?.code ?? LANGUAGES.find((l) => l.code.split("-")[0] === navigator.language.split("-")[0])?.code ?? ENGLISH.code;
    if (!chosen) toast(`Listening in ${findLanguage(code)?.native}. To speak another language, choose it above the box.`);
    let heard = "";
    setListening(true);
    recRef.current = listen(code, {
      onText: (text) => {
        heard = text;
        setInput(text);
      },
      onError: (message) => toast(message, "err"),
      onEnd: () => {
        if (!alive.current) return;
        setListening(false);
        if (heard.trim()) send(heard, true);
      },
    });
  }

  function speak(m: ChatMessageDTO) {
    if (speaking === m.id) {
      stopSpeaking();
      return setSpeaking(null);
    }
    const language = detectByScript(m.content) ?? chosen ?? ENGLISH;
    setSpeaking(m.id);
    const problem = speakText(m.content, language, () => setSpeaking(null));
    if (problem) {
      setSpeaking(null);
      toast(problem, "err");
    }
  }

  const empty = messages.length === 0;
  const split = turnStart >= 0 && turnStart <= messages.length ? turnStart : messages.length;
  const thread = (m: ChatMessageDTO, i: number) => (
    <Message key={m.id} m={m} latest={i === messages.length - 1} question={m.role === "assistant" ? messages.slice(0, i).reverse().find((x) => x.role === "user")?.content : undefined} convId={convId} onFollow={send} onSpeak={() => speak(m)} speaking={speaking === m.id} />
  );
  const status = listening ? "Listening… speak now, then pause" : understanding ? "Working out your language…" : "";
  const toggleChats = () => chats.setHidden(!chats.hidden);

  return (
    <div className="relative flex min-h-0 flex-1">
      {/* conversations */}
      <aside
        className={`${showList ? "absolute inset-y-0 left-0 z-20 flex" : "hidden"} w-72 shrink-0 flex-col border-r border-navy-100 bg-white md:w-[var(--chats)] ${chats.hidden ? "md:hidden" : "md:relative md:flex"}`}
        style={{ "--chats": `${chats.width}px` } as CSSProperties}
      >
        <div className="flex items-center gap-2 p-3">
          <Button variant="secondary" className="min-w-0 flex-1" icon={<Plus className="h-4 w-4" />} onClick={() => open(null)}>New chat</Button>
          <button type="button" className="hidden rounded-lg p-2 text-navy-400 hover:bg-navy-50 hover:text-navy-700 md:block" onClick={toggleChats} aria-label="Hide conversations" title="Hide conversations"><PanelLeftClose className="h-[18px] w-[18px]" /></button>
          <button type="button" className="rounded-lg p-2 text-navy-400 hover:bg-navy-50 md:hidden" onClick={() => setShowList(false)} aria-label="Close conversations"><X className="h-4 w-4" /></button>
        </div>
        <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
          {convs.length === 0 && <li className="px-3 py-4 text-[13px] text-navy-400">Your conversations will appear here.</li>}
          {convs.map((c) => (
            <li key={c.id} className="group flex items-center">
              <button onClick={() => open(c.id)} title={c.title} className={`min-w-0 flex-1 rounded-xl px-3 py-2 text-left transition ${convId === c.id ? "bg-sano-50 text-sano-900" : "text-navy-600 hover:bg-navy-50"}`}>
                <span className="line-clamp-1 text-[13.5px] font-medium">{c.title}</span>
              </button>
              <button
                aria-label={`Delete conversation ${c.title}`}
                className="mr-1 rounded-lg p-1.5 text-navy-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
                onClick={async () => {
                  await apiFetch(`/api/chat/${c.id}`, { method: "DELETE" }).catch(() => {});
                  if (convId === c.id) await open(null);
                  void loadList();
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {!chats.hidden && <ResizeHandle panel={chats} label="Conversation list width" />}
      </aside>

      {/* chat */}
      <section className="relative flex min-w-0 flex-1 flex-col bg-paper">
        <header className="relative z-10 flex shrink-0 items-center gap-2 px-3 py-2 sm:px-5">
          <button type="button" className="rounded-lg p-2 text-navy-500 hover:bg-navy-50 md:hidden" onClick={() => setShowList(true)} aria-label="Open conversations"><History className="h-5 w-5" /></button>
          {chats.hidden && (
            <button type="button" className="hidden rounded-lg p-2 text-navy-500 hover:bg-navy-50 md:block" onClick={toggleChats} aria-label="Show conversations" title="Show conversations"><PanelLeftOpen className="h-[18px] w-[18px]" /></button>
          )}
          <h1 className="text-[15px] font-semibold text-navy-900">Ask Sano</h1>
          <span className="hidden text-[12px] text-navy-400 sm:inline">· {ctx?.memory ? "using your records" : "not using your records"}</span>
          <div className="ml-auto flex items-center gap-1">
            {chats.hidden && <button type="button" onClick={() => open(null)} className="rounded-lg p-2 text-navy-500 hover:bg-navy-50" aria-label="New chat" title="New chat"><Plus className="h-[18px] w-[18px]" /></button>}
            <button type="button" onClick={() => setShowSettings((v) => !v)} aria-expanded={showSettings} aria-label="Chat settings" title="Chat settings" className={`rounded-lg p-2 transition hover:bg-navy-50 ${showSettings ? "bg-navy-50 text-sano-700" : "text-navy-500"}`}><Settings2 className="h-[18px] w-[18px]" /></button>
          </div>
          {showSettings && <ChatSettings lang={lang} onLang={pickLanguage} onClose={() => setShowSettings(false)} />}
        </header>

        <div ref={scroller} className="relative flex-1 overflow-y-auto px-4 sm:px-6" aria-live="polite">
          <div className="mx-auto flex min-h-full max-w-3xl flex-col gap-6 py-4">
            {empty && !sending && !error && (
              <div className="my-auto text-center">
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="chrome mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 shadow-glow"><LogoMark size={34} /></motion.div>
                <motion.h2 key={greeting} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 text-[28px] font-semibold text-navy-900 sm:text-[34px]">{greeting}</motion.h2>
                <div className="mx-auto mt-7 grid max-w-xl gap-2 text-left sm:grid-cols-2">
                  {STARTERS.map((t) => (
                    <button key={t} onClick={() => send(t)} className="rounded-2xl border border-navy-100 bg-white px-4 py-3 text-[13.5px] text-navy-600 transition hover:-translate-y-0.5 hover:border-sano-300 hover:text-navy-900">{t}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.slice(0, split).map(thread)}
            {(split < messages.length || sending || error) && (
              <div ref={turnBox} className="space-y-6">
                {messages.slice(split).map((m, i) => thread(m, split + i))}
                {sending && (
                  <div className="flex items-center gap-3" role="status">
                    <LogoMark size={28} />
                    <div className="flex items-center gap-1.5 py-2">
                      {[0, 1, 2].map((i) => (
                        <motion.span key={i} className="h-2 w-2 rounded-full bg-sano-400" animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
                      ))}
                      <span className="ml-2 text-[13px] text-navy-400">Checking sources…</span>
                    </div>
                  </div>
                )}
                {error && <ErrorState message={error.text} onRetry={error.retry ? () => send(error.retry) : undefined} />}
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 px-3 pb-2 sm:px-6">
          <div className="mx-auto max-w-3xl">
            {status && <p className="mb-1 text-center text-[12.5px] font-medium text-sano-700" role="status">{status}</p>}
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-1.5 rounded-3xl border border-navy-100 bg-white p-2 shadow-lift transition focus-within:border-sano-400 focus-within:ring-4 focus-within:ring-sano-200/40">
              <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.docx,.html,.htm" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Upload a medical document" title="Upload a document to your records" className="rounded-2xl p-2.5 text-navy-400 transition hover:bg-navy-50 hover:text-navy-700 disabled:opacity-50">
                <Paperclip className={`h-5 w-5 ${uploading ? "animate-pulse" : ""}`} />
              </button>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={1}
                maxLength={2000}
                placeholder={chosen && chosen.name !== "English" ? chosen.placeholder : "Ask anything…"}
                dir="auto"
                aria-label="Message"
                className="max-h-36 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] text-navy-900 outline-none placeholder:text-navy-300"
              />
              <button type="button" onClick={toggleMic} disabled={understanding} aria-label={listening ? "Stop voice input" : "Start voice input"} className={`rounded-2xl p-2.5 transition ${listening ? "bg-rose-600 text-white shadow-lift" : "text-navy-400 hover:bg-navy-50 hover:text-sano-700"}`}>
                {listening ? <Square className="h-5 w-5 animate-pulse" /> : <Mic className="h-5 w-5" />}
              </button>
              <Button type="submit" disabled={!input.trim() || waiting} aria-label="Send message" className="!h-11 !w-11 !rounded-2xl !p-0"><Send className="h-[18px] w-[18px]" /></Button>
            </form>
            <p className="mt-1.5 text-center text-[11px] text-navy-400">SanoAI is not a doctor and can make mistakes. For emergencies call 112.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Language and read-aloud voice, kept out of the way until asked for. */
function ChatSettings({ lang, onLang, onClose }: { lang: string; onLang: (v: string) => void; onClose: () => void }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState("");
  const language = findLanguage(lang) ?? ENGLISH;
  useEffect(() => {
    const load = () => setVoices(voicesFor(language.code));
    load();
    setVoice(window.localStorage.getItem(VOICE_KEY) ?? "");
    window.speechSynthesis?.addEventListener?.("voiceschanged", load);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      window.speechSynthesis?.removeEventListener?.("voiceschanged", load);
      window.removeEventListener("keydown", esc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language.code]);
  const pickVoice = (value: string) => {
    setVoice(value);
    window.localStorage.setItem(VOICE_KEY, value);
  };
  const field = "mt-1 h-10 w-full rounded-xl border border-navy-100 bg-white px-3 text-[13.5px] text-navy-800 outline-none focus:border-sano-400";
  return (
    <>
      <div className="fixed inset-0" onClick={onClose} aria-hidden />
      <div role="dialog" aria-label="Chat settings" className="absolute right-3 top-full w-72 rounded-2xl border border-navy-100 bg-white p-4 shadow-lift sm:right-5">
        <label htmlFor="chat-lang" className="block text-[12.5px] font-semibold text-navy-700">Language</label>
        <select id="chat-lang" value={lang} onChange={(e) => onLang(e.target.value)} className={field}>
          <option value="auto">Auto-detect</option>
          {LANGUAGES.map((l) => <option key={l.name} value={l.name}>{l.native}{l.native !== l.name ? ` — ${l.name}` : ""}</option>)}
        </select>
        <label htmlFor="chat-voice" className="mt-3 block text-[12.5px] font-semibold text-navy-700">Read-aloud voice</label>
        <select id="chat-voice" value={voices.some((v) => v.voiceURI === voice) ? voice : ""} onChange={(e) => pickVoice(e.target.value)} disabled={!voices.length} className={field}>
          <option value="">{voices.length ? "Most natural available" : "No voice for this language here"}</option>
          {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
        </select>
        <button type="button" disabled={!voices.length} onClick={() => speakText(language.code === ENGLISH.code ? "Hello. I can read your answers to you in this voice." : language.native, language, () => {})} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-sano-700 hover:underline disabled:opacity-50">
          <Volume2 className="h-3.5 w-3.5" /> Hear this voice
        </button>
        <Link href="/settings#ai" className="mt-3 block border-t border-navy-100 pt-3 text-[12.5px] font-medium text-navy-500 hover:text-sano-700">AI and records settings →</Link>
      </div>
    </>
  );
}

function Message({ m, latest, question, convId, onFollow, onSpeak, speaking }: { m: ChatMessageDTO; latest: boolean; question?: string; convId: string | null; onFollow: (t: string) => void; onSpeak: () => void; speaking: boolean }) {
  const [panel, setPanel] = useState<"sources" | "sure" | null>(null);
  const [hi, setHi] = useState<number | null>(null);
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div dir="auto" className="max-w-[80%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-gradient-to-br from-sano-400 to-cyanx-400 px-4 py-2.5 text-[15px] leading-relaxed text-onaccent shadow-soft">{m.content}</div>
      </div>
    );
  }
  const meta = m.meta;
  const u = meta?.uncertainty;
  const sources = meta?.citations ?? [];
  const hasCertainty = Boolean(u && (u.known.length || u.unsure.length || u.missing.length));
  const canCheck = Boolean(question && meta?.safety?.level !== "emergency" && !/economy mode/i.test(meta?.ai?.provider ?? ""));
  const toggle = (p: "sources" | "sure") => setPanel((now) => (now === p ? null : p));
  const action = (on: boolean) => `inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-medium transition hover:bg-navy-50 ${on ? "text-sano-700" : "text-navy-400"}`;
  return (
    <div className="flex gap-3">
      <LogoMark size={28} className="mt-1 hidden shrink-0 sm:block" />
      <div className="min-w-0 flex-1">
        {meta?.safety && (
          <Callout tone={meta.safety.level === "emergency" ? "alert" : "warn"} title={meta.safety.level === "emergency" ? "Possible emergency" : "May need prompt medical attention"} className="mb-2">
            {meta.safety.level === "emergency" ? "Call 112 now." : "Please contact a clinician or urgent-care service today."}
          </Callout>
        )}
        <div dir="auto" className="rounded-3xl rounded-tl-lg border border-navy-100/70 bg-white px-5 py-3 text-[15px]">
          <Markdown text={m.content} onCite={(n) => { setHi(n); setPanel("sources"); }} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {sources.length > 0 && (
            <button type="button" onClick={() => toggle("sources")} aria-expanded={panel === "sources"} className={action(panel === "sources")}><BookOpen className="h-3.5 w-3.5" aria-hidden /> Sources ({sources.length})</button>
          )}
          {(hasCertainty || canCheck) && (
            <button type="button" onClick={() => toggle("sure")} aria-expanded={panel === "sure"} className={action(panel === "sure")}><Gauge className="h-3.5 w-3.5" aria-hidden /> How sure is this?</button>
          )}
          <button type="button" onClick={onSpeak} aria-label={speaking ? "Stop reading aloud" : "Read aloud"} className={action(speaking)}><Volume2 className="h-3.5 w-3.5" aria-hidden /> {speaking ? "Stop" : "Read aloud"}</button>
          <span className="ml-auto flex items-center gap-2">
            {meta?.usedRecords && <span className="inline-flex items-center gap-1 text-[12px] text-navy-400"><FileText className="h-3.5 w-3.5" aria-hidden /> Used your records</span>}
            {meta?.ai && <AiModeChip meta={meta.ai} />}
          </span>
        </div>
        {meta?.ai?.notice && <p className="mt-1 px-2 text-[12px] text-navy-400">{meta.ai.notice}</p>}

        {panel === "sources" && (
          <ol className="mt-2 space-y-1.5 rounded-2xl border border-navy-100 bg-white p-4">
            {sources.map((c) => (
              <li key={c.n} className={`text-[12.5px] ${hi === c.n ? "rounded bg-sano-50" : ""}`}>
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-navy-600 hover:text-sano-700">
                  <span className="font-semibold text-sano-700">[{c.n}]</span> {c.title} <span className="text-navy-400">— {c.publisher}</span>
                </a>
              </li>
            ))}
          </ol>
        )}
        {panel === "sure" && (
          <div className="mt-2 rounded-2xl border border-navy-100 bg-white p-4">
            {hasCertainty && u && (
              <div className="grid gap-2 text-[12.5px] sm:grid-cols-3">
                {[
                  ["Known", u.known, "border-sano-300 bg-sano-50/60"],
                  ["Uncertain", u.unsure, "border-amber-300 bg-amber-50/60"],
                  ["Missing", u.missing, "border-slate-300 border-dashed bg-slate-50"],
                ].map(([t, list, cls]) => (
                  <div key={t as string} className={`rounded-xl border p-2.5 ${cls}`}>
                    <p className="font-semibold text-navy-800">{t as string}</p>
                    <ul className="mt-1 space-y-1 text-navy-600">{(list as string[]).map((x) => <li key={x}>• {x}</li>)}</ul>
                  </div>
                ))}
              </div>
            )}
            {canCheck && (
              <Link
                href="/diary?tab=known"
                // the question is handed over inside the app (cleared when the tab closes), never put in the web address
                onClick={() => {
                  try {
                    sessionStorage.setItem("sano:known-unknown", JSON.stringify({ q: question!.slice(0, 600), conv: convId }));
                  } catch {
                    /* private mode: the page just opens empty */
                  }
                }}
                className={`inline-block text-[12.5px] font-medium text-sano-700 hover:underline ${hasCertainty ? "mt-3" : ""}`}
              >
                Check this in detail →
              </Link>
            )}
          </div>
        )}

        {latest && (Boolean(meta?.followUps?.length) || Boolean(meta?.modules?.length)) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {meta?.modules?.slice(0, 2).map((x) => (
              <Link key={x.href} href={x.href} className="rounded-full bg-sano-50 px-3 py-1.5 text-[12.5px] font-medium text-sano-800 hover:bg-sano-100">Open {x.label} →</Link>
            ))}
            {meta?.followUps?.slice(0, 3).map((f) => (
              <button key={f} onClick={() => onFollow(f)} className="rounded-full border border-navy-100 bg-white px-3 py-1.5 text-left text-[12.5px] text-navy-600 transition hover:border-sano-300 hover:text-sano-800">{f}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense>
      <Assistant />
    </Suspense>
  );
}
