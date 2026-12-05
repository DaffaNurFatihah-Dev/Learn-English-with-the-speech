"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_NEURAL_VOICE_ID,
  NEURAL_MULTILINGUAL_VOICES,
  type NeuralVoiceOption,
} from "@/lib/tts-voices";
import type { TrainingMode } from "@/types/tutor";

export type SpeechRate = 0.85 | 1 | 1.15;

export interface SpeakOptions {
  mode?: TrainingMode;
}

function scoreEnglishVoice(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase();
  if (!lang.startsWith("en")) {
    return -100;
  }

  let score = 0;
  const name = voice.name.toLowerCase();

  if (lang === "en-us") score += 40;
  else if (lang === "en-gb") score += 35;
  else score += 15;

  if (name.includes("natural")) score += 50;
  if (name.includes("google")) score += 35;
  if (name.includes("microsoft")) score += 30;
  if (
    name.includes("aria") ||
    name.includes("jenny") ||
    name.includes("guy") ||
    name.includes("samantha") ||
    name.includes("daniel")
  ) {
    score += 20;
  }
  if (name.includes("online")) score += 15;
  if (voice.localService) score += 5;

  return score;
}

function pickBestEnglishVoice(
  availableVoices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (availableVoices.length === 0) {
    return null;
  }

  const englishVoices = availableVoices.filter((v) =>
    v.lang.toLowerCase().startsWith("en")
  );
  const pool = englishVoices.length > 0 ? englishVoices : availableVoices;
  const sorted = [...pool].sort(
    (a, b) => scoreEnglishVoice(b) - scoreEnglishVoice(a)
  );
  return sorted[0] ?? null;
}

export interface UseSpeechSynthesisResult {
  isSpeaking: boolean;
  isLoadingAudio: boolean;
  voices: SpeechSynthesisVoice[];
  selectedVoice: SpeechSynthesisVoice | null;
  setSelectedVoice: (voice: SpeechSynthesisVoice | null) => void;
  neuralVoices: NeuralVoiceOption[];
  selectedNeuralVoiceId: string;
  setSelectedNeuralVoiceId: (voiceId: string) => void;
  activeEngine: "neural" | "browser";
  rate: SpeechRate;
  setRate: (rate: SpeechRate) => void;
  speak: (text: string, options?: SpeakOptions) => void;
  cancel: () => void;
}

export function useSpeechSynthesis(): UseSpeechSynthesisResult {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoiceState] =
    useState<SpeechSynthesisVoice | null>(null);
  const [selectedNeuralVoiceId, setSelectedNeuralVoiceId] = useState<string>(
    DEFAULT_NEURAL_VOICE_ID
  );
  const [activeEngine, setActiveEngine] = useState<"neural" | "browser">(
    "neural"
  );
  const [rate, setRate] = useState<SpeechRate>(1);

  const userPickedVoiceRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  const setSelectedVoice = useCallback((voice: SpeechSynthesisVoice | null) => {
    userPickedVoiceRef.current = true;
    setSelectedVoiceState(voice);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const syncVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      if (allVoices.length === 0) {
        return;
      }

      const englishVoices = allVoices
        .filter((v) => v.lang.toLowerCase().startsWith("en"))
        .sort((a, b) => scoreEnglishVoice(b) - scoreEnglishVoice(a));

      const displayVoices = englishVoices.length > 0 ? englishVoices : allVoices;
      setVoices(displayVoices);

      if (!userPickedVoiceRef.current) {
        setSelectedVoiceState(pickBestEnglishVoice(displayVoices));
      }
    };

    syncVoices();
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);

    const cache = audioCacheRef.current;
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
      window.speechSynthesis.cancel();
      abortControllerRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const cancel = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    setIsLoadingAudio(false);
    setIsSpeaking(false);
  }, []);

  const speakWithBrowserFallback = useCallback(
    (cleanedText: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setIsSpeaking(false);
        return;
      }

      setActiveEngine("browser");
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleanedText);
      utterance.lang = selectedVoice?.lang ?? "en-US";
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
      utterance.rate = rate;
      utterance.pitch = 1;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [rate, selectedVoice]
  );

  const speak = useCallback(
    (text: string, options?: SpeakOptions) => {
      const cleanedText = text.trim();
      if (!cleanedText || typeof window === "undefined") {
        return;
      }

      cancel();

      const cacheKey = `${selectedNeuralVoiceId}|${rate}|${options?.mode ?? "default"}|${cleanedText}`;
      const cachedUrl = audioCacheRef.current.get(cacheKey);

      const playAudioUrl = (objectUrl: string) => {
        const audio = new Audio(objectUrl);
        audioRef.current = audio;
        setActiveEngine("neural");
        audio.onplay = () => setIsSpeaking(true);
        audio.onended = () => {
          setIsSpeaking(false);
          audioRef.current = null;
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          audioRef.current = null;
          speakWithBrowserFallback(cleanedText);
        };
        void audio.play().catch(() => {
          speakWithBrowserFallback(cleanedText);
        });
      };

      if (cachedUrl) {
        playAudioUrl(cachedUrl);
        return;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsLoadingAudio(true);

      void fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: cleanedText,
          voice: selectedNeuralVoiceId,
          rate,
          mode: options?.mode,
        }),
      })
        .then(async (res) => {
          if (!res.ok) {
            throw new Error("TTS API error");
          }
          const blob = await res.blob();
          if (blob.size === 0) {
            throw new Error("Empty TTS audio");
          }
          const objectUrl = URL.createObjectURL(blob);
          const cache = audioCacheRef.current;
          if (cache.size >= 25) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey) {
              const oldestUrl = cache.get(oldestKey);
              if (oldestUrl) URL.revokeObjectURL(oldestUrl);
              cache.delete(oldestKey);
            }
          }
          cache.set(cacheKey, objectUrl);
          setIsLoadingAudio(false);
          playAudioUrl(objectUrl);
        })
        .catch((err) => {
          setIsLoadingAudio(false);
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          speakWithBrowserFallback(cleanedText);
        });
    },
    [cancel, rate, selectedNeuralVoiceId, speakWithBrowserFallback]
  );

  return {
    isSpeaking,
    isLoadingAudio,
    voices,
    selectedVoice,
    setSelectedVoice,
    neuralVoices: NEURAL_MULTILINGUAL_VOICES,
    selectedNeuralVoiceId,
    setSelectedNeuralVoiceId,
    activeEngine,
    rate,
    setRate,
    speak,
    cancel,
  };
}
