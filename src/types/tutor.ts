export type CEFRLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type TrainingMode = "shadowing" | "roleplay" | "debate" | "nuance";

export interface PronunciationWatchItem {
  word: string;
  ipa: string;
  tip: string;
}

export interface VocabItem {
  phrase: string;
  meaning: string;
  example: string;
}

export interface TutorEvaluationResponse {
  user_transcript?: string;
  reply_text: string;
  has_errors: boolean;
  corrected_sentence: string | null;
  grammar_explanation: string;
  pronunciation_watch: PronunciationWatchItem[];
  new_vocab: VocabItem[];
  fluency_score: number;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  text: string;
}

export interface ChatRequestPayload {
  transcript?: string;
  audioBase64?: string;
  audioMimeType?: string;
  history: ChatHistoryItem[];
  mode: TrainingMode;
  cefrLevel: CEFRLevel;
}

export interface SavedVocabEntry extends VocabItem {
  id: string;
  mode: TrainingMode;
  cefrLevel: CEFRLevel;
  savedAt: string;
}

export interface SavedMistakeEntry {
  id: string;
  original: string;
  corrected: string;
  explanation: string;
  mode: TrainingMode;
  cefrLevel: CEFRLevel;
  savedAt: string;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  evaluation?: TutorEvaluationResponse;
  userSourceText?: string;
  isPendingTranscript?: boolean;
}
