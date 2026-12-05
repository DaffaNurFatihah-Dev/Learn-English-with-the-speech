"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechRate = 0.85 | 1 | 1.15;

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
  voices: SpeechSynthesisVoice[];
  selectedVoice: SpeechSynthesisVoice | null;
  setSelectedVoice: (voice: SpeechSynthesisVoice | null) => void;
  rate: SpeechRate;
  setRate: (rate: SpeechRate) => void;
  speak: (text: string) => void;
  cancel: () => void;
}

export function useSpeechSynthesis(): UseSpeechSynthesisResult {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoiceState] =
    useState<SpeechSynthesisVoice | null>(null);
  const [rate, setRate] = useState<SpeechRate>(1);

  const userPickedVoiceRef = useRef(false);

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

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  const cancel = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        !text.trim()
      ) {
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text.trim());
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

  return {
    isSpeaking,
    voices,
    selectedVoice,
    setSelectedVoice,
    rate,
    setRate,
    speak,
    cancel,
  };
}
