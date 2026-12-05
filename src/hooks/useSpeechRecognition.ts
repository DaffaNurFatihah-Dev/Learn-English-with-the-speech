"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onresult:
    | ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEventLike) => void)
    | null;
  onerror:
    | ((
        this: SpeechRecognitionInstance,
        ev: SpeechRecognitionErrorEventLike
      ) => void)
    | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const emptySubscribe = () => () => {};

function mapRecognitionError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Izin mikrofon ditolak. Aktifkan akses mikrofon di pengaturan browser atau ketik kalimatmu di kolom bawah.";
    case "no-speech":
      return "Suara tidak terdeteksi. Ketuk tombol mikrofon lalu bicara dengan jelas.";
    case "audio-capture":
      return "Mikrofon tidak ditemukan. Pastikan mikrofon terpasang atau gunakan kolom ketik di bawah.";
    case "network":
      return "Koneksi pengenalan suara bermasalah. Periksa internetmu dan coba lagi.";
    case "aborted":
      return "";
    default:
      return `Terjadi kendala pengenalan suara (${code}). Silakan coba lagi.`;
  }
}

export interface UseSpeechRecognitionOptions {
  onSpeechEnd?: (finalTranscript: string) => void;
}

export interface UseSpeechRecognitionResult {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  isSupported: boolean;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
}

export function useSpeechRecognition(
  options: UseSpeechRecognitionOptions = {}
): UseSpeechRecognitionResult {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    () => Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition),
    () => false
  );

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestFinalRef = useRef("");
  const onSpeechEndRef = useRef(options.onSpeechEnd);

  useEffect(() => {
    onSpeechEndRef.current = options.onSpeechEnd;
  }, [options.onSpeechEnd]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors when recognition is already stopped.
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const resetTranscript = useCallback(() => {
    latestFinalRef.current = "";
    setTranscript("");
    setInterimTranscript("");
    setError(null);
  }, []);

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setIsListening(false);
      return;
    }
    try {
      recognition.stop();
    } catch {
      setIsListening(false);
    }
  }, []);

  const startListening = useCallback(() => {
    if (typeof window === "undefined") {
      return;
    }
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      setError(
        "Pengenalan suara tidak didukung di browser ini. Gunakan Chrome, Edge, atau Safari—atau ketik di bawah."
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore stale instance abort errors.
      }
      recognitionRef.current = null;
    }

    setError(null);
    latestFinalRef.current = "";
    setTranscript("");
    setInterimTranscript("");

    const recognition = new Ctor();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let finalChunk = "";
      let interimChunk = "";

      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) {
          finalChunk += `${text} `;
        } else {
          interimChunk += text;
        }
      }

      const cleanedFinal = finalChunk.trim();
      if (cleanedFinal) {
        latestFinalRef.current = cleanedFinal;
        setTranscript(cleanedFinal);
      }
      setInterimTranscript(interimChunk.trim());
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const friendly = mapRecognitionError(event.error);
      if (friendly) {
        setError(friendly);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript("");
      recognitionRef.current = null;
      const completed = latestFinalRef.current.trim();
      if (completed && onSpeechEndRef.current) {
        onSpeechEndRef.current(completed);
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start microphone recording."
      );
    }
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    isSupported,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
}
