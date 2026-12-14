/**
 * The question Sano is answering right now. It is kept outside the Ask Sano page, so opening another page
 * or another chat does not lose track of the answer. It lives in memory only: closing or reloading the tab ends it.
 */
import type { ChatMessageDTO } from "@/ai/types";

export interface ChatReply {
  conversationId: string;
  messages: ChatMessageDTO[];
}

export interface PendingSend {
  userId: string;
  convId: string | null; // null while a brand new chat is being created
  before: ChatMessageDTO[];
  question: ChatMessageDTO;
  reply: Promise<ChatReply>;
}

let current: PendingSend | null = null;

export const startSend = (send: PendingSend) => {
  current = send;
};

/** The unanswered or not yet shown question of this person, if any. */
export const pendingSend = (userId: string) => (current?.userId === userId ? current : null);

/** The answer (or error) has reached the screen. */
export const seenSend = (send: PendingSend) => {
  if (current === send) current = null;
};
