"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
} from "lucide-react";
import { ModeIcon } from "@/components/ModeIcon";
import { SessionSummaryModal } from "@/components/SessionSummaryModal";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import {
  useSpeechSynthesis,
  type SpeechRate,
} from "@/hooks/useSpeechSynthesis";
import {
  saveMistakeItem,
  saveVocabItem,
  setStoredCEFRLevel,
  useSavedVocab,
  useStoredCEFRLevel,
} from "@/lib/storage";
import {
  CEFR_LEVELS,
  TRAINING_MODES,
  isValidCEFRLevel,
  isValidTrainingMode,
} from "@/lib/tutor-config";
import type {
  CEFRLevel,
  ChatHistoryItem,
  ConversationMessage,
  TrainingMode,
  TutorEvaluationResponse,
  VocabItem,
} from "@/types/tutor";

const SPEECH_RATES: SpeechRate[] = [0.85, 1, 1.15];

function makeId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function VoiceWaveform({
  active,
  color = "blue",
}: {
  active: boolean;
  color?: "blue" | "white";
}) {
  const heights = ["h-3", "h-5", "h-8", "h-5", "h-3"];
  const delays = ["0ms", "140ms", "280ms", "140ms", "0ms"];
  const bgClass = color === "white" ? "bg-white" : "bg-blue-600";

  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {heights.map((heightClass, index) => (
        <span
          key={index}
          style={active ? { animationDelay: delays[index] } : undefined}
          className={`w-1.5 rounded-full ${bgClass} ${heightClass} ${
            active ? "animate-voice-bar" : "opacity-30 scale-y-50"
          } transition-opacity`}
        />
      ))}
    </div>
  );
}

function TutorRoomContent({ mode }: { mode: TrainingMode }) {
  const searchParams = useSearchParams();
  const modeConfig = TRAINING_MODES[mode];

  const storedLevel = useStoredCEFRLevel();
  const queryLevel = searchParams.get("level");
  const [overrideLevel, setOverrideLevel] = useState<CEFRLevel | null>(() =>
    queryLevel && isValidCEFRLevel(queryLevel) ? queryLevel : null
  );
  const cefrLevel: CEFRLevel = overrideLevel ?? storedLevel;

  const savedVocab = useSavedVocab();
  const savedPhraseSet = useMemo(
    () => new Set(savedVocab.map((entry) => entry.phrase.trim().toLowerCase())),
    [savedVocab]
  );

  const [messages, setMessages] = useState<ConversationMessage[]>(() => [
    {
      id: "starter-prompt",
      role: "assistant",
      text: modeConfig.starterPrompt,
      timestamp: "",
    },
  ]);
  const [latestEvaluation, setLatestEvaluation] =
    useState<TutorEvaluationResponse | null>(null);
  const [autoSend, setAutoSend] = useState(true);
  const [manualDraft, setManualDraft] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);

  const {
    isSpeaking,
    voices,
    selectedVoice,
    setSelectedVoice,
    rate,
    setRate,
    speak,
    cancel: cancelSpeech,
  } = useSpeechSynthesis();

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const submitTurnRef = useRef<(spokenText: string) => Promise<void>>(
    async () => {}
  );
  const resetTranscriptRef = useRef<() => void>(() => {});

  const submitTurn = useCallback(
    async (spokenText: string) => {
      const cleaned = spokenText.trim();
      if (!cleaned || isSubmitting) {
        return;
      }

      setApiError(null);
      setIsSubmitting(true);
      cancelSpeech();

      const userMessage: ConversationMessage = {
        id: makeId(),
        role: "user",
        text: cleaned,
        timestamp: new Date().toISOString(),
      };

      const historyPayload: ChatHistoryItem[] = messages.map((msg) => ({
        role: msg.role,
        text: msg.text,
      }));

      setMessages((prev) => [...prev, userMessage]);
      setManualDraft("");

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: cleaned,
            history: historyPayload,
            mode,
            cefrLevel,
          }),
        });

        const data = (await res.json()) as
          | TutorEvaluationResponse
          | { error?: string };

        if (!res.ok) {
          const message =
            "error" in data && data.error
              ? data.error
              : "Gagal mendapatkan respons dari pelatih AI.";
          setApiError(message);
          return;
        }

        const evaluation = data as TutorEvaluationResponse;
        const assistantMessage: ConversationMessage = {
          id: makeId(),
          role: "assistant",
          text: evaluation.reply_text,
          timestamp: new Date().toISOString(),
          evaluation,
          userSourceText: cleaned,
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setLatestEvaluation(evaluation);

        if (evaluation.has_errors && evaluation.corrected_sentence) {
          saveMistakeItem({
            original: cleaned,
            corrected: evaluation.corrected_sentence,
            explanation: evaluation.grammar_explanation,
            mode,
            cefrLevel,
          });
        }

        speak(evaluation.reply_text);
      } catch (err) {
        setApiError(
          err instanceof Error
            ? err.message
            : "Terjadi gangguan jaringan saat menghubungi server tutor AI."
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [cancelSpeech, cefrLevel, isSubmitting, messages, mode, speak]
  );

  useEffect(() => {
    submitTurnRef.current = submitTurn;
  }, [submitTurn]);

  const handleSpeechEnd = useCallback(
    (finalTranscript: string) => {
      if (autoSend) {
        resetTranscriptRef.current();
        void submitTurnRef.current(finalTranscript);
      } else {
        setManualDraft(finalTranscript);
        resetTranscriptRef.current();
      }
    },
    [autoSend]
  );

  const {
    isListening,
    transcript,
    interimTranscript,
    isSupported: isSpeechSupported,
    error: speechError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition({ onSpeechEnd: handleSpeechEnd });

  useEffect(() => {
    resetTranscriptRef.current = resetTranscript;
  }, [resetTranscript]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSubmitting]);

  const handleMicToggle = () => {
    if (isSubmitting) {
      return;
    }

    if (isListening) {
      stopListening();
      return;
    }

    cancelSpeech();
    setApiError(null);
    startListening();
  };

  const handleLevelChange = (nextLevel: CEFRLevel) => {
    setOverrideLevel(nextLevel);
    setStoredCEFRLevel(nextLevel);
  };

  const handleSaveVocab = (item: VocabItem) => {
    saveVocabItem(item, mode, cefrLevel);
  };

  const handleResetSession = () => {
    cancelSpeech();
    resetTranscript();
    setMessages([
      {
        id: "starter-prompt",
        role: "assistant",
        text: modeConfig.starterPrompt,
        timestamp: "",
      },
    ]);
    setLatestEvaluation(null);
    setApiError(null);
    setManualDraft("");
  };

  const livePreview = [transcript, interimTranscript].filter(Boolean).join(" ");

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Kembali ke beranda"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-3">
              <div className="hidden h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 sm:flex">
                <ModeIcon mode={mode} className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    {modeConfig.title}
                  </h1>
                  <select
                    aria-label="Pilih target level CEFR"
                    value={cefrLevel}
                    onChange={(e) =>
                      handleLevelChange(e.target.value as CEFRLevel)
                    }
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {CEFR_LEVELS.map((item) => (
                      <option key={item.level} value={item.level}>
                        {item.level} · {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="hidden text-sm text-slate-500 sm:block">
                  {modeConfig.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1"
              role="group"
              aria-label="Kecepatan suara AI"
            >
              {SPEECH_RATES.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRate(option)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                    rate === option
                      ? "bg-white text-blue-600 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {option}x
                </button>
              ))}
            </div>

            {voices.length > 0 && (
              <select
                aria-label="Pilih suara bahasa Inggris"
                value={selectedVoice?.name ?? ""}
                onChange={(e) => {
                  const found =
                    voices.find((v) => v.name === e.target.value) ?? null;
                  setSelectedVoice(found);
                }}
                className="max-w-[165px] truncate rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                {voices.map((voice) => (
                  <option key={voice.name} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            )}

            {isSpeaking && (
              <button
                type="button"
                onClick={cancelSpeech}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Square className="h-3.5 w-3.5 fill-current text-blue-600" />
                <span>Stop Audio</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSummaryOpen(true)}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Akhiri &amp; Evaluasi
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3 rounded-t-3xl">
            <p className="text-sm text-slate-600">{modeConfig.starterHint}</p>
          </div>

          <div className="max-h-[52vh] flex-1 space-y-4 overflow-y-auto p-5 sm:p-6 lg:max-h-[56vh]">
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4.5 py-3.5 text-[15px] leading-relaxed sm:text-base ${
                      isUser
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-900"
                    }`}
                  >
                    <p>{msg.text}</p>

                    {!isUser && (
                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-200/80 pt-2.5">
                        <button
                          type="button"
                          onClick={() => speak(msg.text)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <Volume2 className="h-4 w-4" />
                          <span>Putar Ulang Suara</span>
                        </button>

                        {msg.evaluation && (
                          <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            Skor {msg.evaluation.fluency_score}/100
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isSubmitting && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4.5 py-3.5 text-sm font-medium text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <span>Pelatih AI sedang menganalisis ucapanmu...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="space-y-4 rounded-b-3xl border-t border-slate-200 bg-slate-50/80 p-5 sm:p-6">
            {(apiError || speechError) && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{apiError ?? speechError}</span>
              </div>
            )}

            {isListening && (
              <div className="rounded-2xl border border-blue-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-blue-600">
                  <span>Mendengarkan bahasa Inggris (en-US)...</span>
                  <VoiceWaveform active={true} color="blue" />
                </div>
                <p className="mt-2 min-h-[24px] text-[15px] text-slate-800">
                  {livePreview || (
                    <span className="text-slate-400">
                      Bicara santai saja — berhenti sejenak setelah kalimatmu
                      selesai.
                    </span>
                  )}
                </p>
              </div>
            )}

            <div className="flex flex-col items-center gap-3.5">
              <div className="flex items-center gap-5">
                <VoiceWaveform active={isListening || isSpeaking} color="blue" />

                <button
                  type="button"
                  onClick={handleMicToggle}
                  disabled={isSubmitting || !isSpeechSupported}
                  aria-label={
                    isListening ? "Berhenti merekam" : "Mulai berbicara"
                  }
                  className={`flex h-16 w-16 items-center justify-center rounded-full transition-all focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                    isListening
                      ? "scale-105 bg-red-600 text-white shadow-md"
                      : "bg-blue-600 text-white shadow-sm hover:bg-blue-700"
                  }`}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-7 w-7 animate-spin" />
                  ) : isListening ? (
                    <MicOff className="h-7 w-7" />
                  ) : (
                    <Mic className="h-7 w-7" />
                  )}
                </button>

                <VoiceWaveform active={isListening || isSpeaking} color="blue" />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-slate-600">
                <span className="font-medium">
                  {!isSpeechSupported
                    ? "Browser ini belum mendukung pengenalan suara — gunakan kolom ketik di bawah"
                    : isListening
                      ? "Ketuk mikrofon untuk berhenti"
                      : isSpeaking
                        ? "Pelatih AI sedang berbicara..."
                        : "Ketuk mikrofon untuk mulai bicara (English)"}
                </span>

                {isSpeechSupported && (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={autoSend}
                      onChange={(e) => setAutoSend(e.target.checked)}
                      className="accent-blue-600"
                    />
                    <span>Kirim otomatis</span>
                  </label>
                )}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitTurn(manualDraft);
              }}
              className="flex items-center gap-2.5"
            >
              <input
                type="text"
                value={manualDraft}
                onChange={(e) => setManualDraft(e.target.value)}
                placeholder={
                  isSpeechSupported
                    ? "Atau ketik / perbaiki kalimat bahasa Inggrismu di sini..."
                    : "Ketik jawaban bahasa Inggrismu di sini..."
                }
                disabled={isSubmitting}
                className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-[15px]"
              />
              <button
                type="submit"
                disabled={isSubmitting || !manualDraft.trim()}
                aria-label="Kirim kalimat"
                className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </form>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Evaluasi Pelatih AI
                </h2>
                <p className="text-sm text-slate-500">
                  Tata bahasa, pelafalan IPA &amp; kosakata
                </p>
              </div>
              {latestEvaluation && (
                <div className="text-right">
                  <span className="text-xs font-medium text-slate-500">
                    Kelancaran
                  </span>
                  <p className="text-xl font-bold text-blue-600">
                    {latestEvaluation.fluency_score}
                    <span className="text-xs font-medium text-slate-400">
                      /100
                    </span>
                  </p>
                </div>
              )}
            </div>

            {!latestEvaluation ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                <p className="text-base font-semibold text-slate-800">
                  Siap mendengarkan kamu
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  Putar suara pembuka di sebelah kiri atau ketuk mikrofon untuk
                  mulai berbicara dalam bahasa Inggris. Evaluasi langsung akan
                  muncul di sini.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-6">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${latestEvaluation.fluency_score}%` }}
                  />
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Kalimat Lebih Alami
                  </p>
                  {latestEvaluation.has_errors &&
                  latestEvaluation.corrected_sentence ? (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-base font-semibold text-slate-900">
                          {latestEvaluation.corrected_sentence}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            speak(latestEvaluation.corrected_sentence ?? "")
                          }
                          aria-label="Dengarkan kalimat yang diperbaiki"
                          className="shrink-0 rounded-xl border border-blue-200 bg-white p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                        {latestEvaluation.grammar_explanation}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <span>Sudah sangat alami — mantap!</span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-emerald-800">
                        {latestEvaluation.grammar_explanation}
                      </p>
                    </div>
                  )}
                </div>

                {latestEvaluation.pronunciation_watch.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Perhatian Pelafalan (Khusus Indonesia)
                    </p>
                    <div className="space-y-2.5">
                      {latestEvaluation.pronunciation_watch.map((item, idx) => (
                        <div
                          key={`${item.word}-${idx}`}
                          className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {item.word}
                              </span>
                              <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-xs font-medium text-blue-700">
                                {item.ipa}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => speak(item.word)}
                              aria-label={`Dengarkan kata ${item.word}`}
                              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:border-blue-300 hover:text-blue-600"
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-slate-600">
                            {item.tip}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {latestEvaluation.new_vocab.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Ungkapan &amp; Kosakata Baru
                    </p>
                    <div className="space-y-2.5">
                      {latestEvaluation.new_vocab.map((item, idx) => {
                        const isSaved = savedPhraseSet.has(
                          item.phrase.trim().toLowerCase()
                        );
                        return (
                          <div
                            key={`${item.phrase}-${idx}`}
                            className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1">
                                <p className="text-sm font-semibold text-slate-900">
                                  {item.phrase}
                                </p>
                                <p className="text-sm text-slate-700">
                                  {item.meaning}
                                </p>
                                <p className="text-xs italic text-slate-500">
                                  &ldquo;{item.example}&rdquo;
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleSaveVocab(item)}
                                disabled={isSaved}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  isSaved
                                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600"
                                }`}
                              >
                                {isSaved ? (
                                  <>
                                    <BookmarkCheck className="h-3.5 w-3.5" />
                                    <span>Tersimpan</span>
                                  </>
                                ) : (
                                  <>
                                    <Bookmark className="h-3.5 w-3.5" />
                                    <span>Simpan Kosakata</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </main>

      <SessionSummaryModal
        isOpen={isSummaryOpen}
        onClose={() => setIsSummaryOpen(false)}
        mode={mode}
        cefrLevel={cefrLevel}
        messages={messages}
        onSpeak={speak}
        onResetSession={handleResetSession}
      />
    </div>
  );
}

function TutorRoomGate() {
  const params = useParams<{ mode: string }>();
  const router = useRouter();
  const rawMode = params?.mode ?? "";
  const valid = isValidTrainingMode(rawMode);

  useEffect(() => {
    if (!valid) {
      router.replace("/");
    }
  }, [router, valid]);

  if (!valid) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500">
        Mengalihkan ke daftar mode latihan...
      </div>
    );
  }

  return <TutorRoomContent key={rawMode} mode={rawMode as TrainingMode} />;
}

export default function TutorRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500">
          Memuat ruang latihan suara...
        </div>
      }
    >
      <TutorRoomGate />
    </Suspense>
  );
}
