import { useSyncExternalStore } from "react";
import { isValidCEFRLevel } from "@/lib/tutor-config";
import type {
  CEFRLevel,
  SavedMistakeEntry,
  SavedVocabEntry,
  TrainingMode,
  VocabItem,
} from "@/types/tutor";

const CEFR_STORAGE_KEY = "fluentvoice_cefr_level";
const VOCAB_STORAGE_KEY = "fluentvoice_vocab_bank";
const MISTAKE_STORAGE_KEY = "fluentvoice_mistake_bank";

const listeners = new Set<() => void>();

let cachedVocabRaw: string | null | undefined;
let cachedVocabParsed: SavedVocabEntry[] = [];

let cachedMistakeRaw: string | null | undefined;
let cachedMistakeParsed: SavedMistakeEntry[] = [];

const EMPTY_VOCAB: SavedVocabEntry[] = [];
const EMPTY_MISTAKES: SavedMistakeEntry[] = [];

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

function subscribeStorage(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", callback);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", callback);
    }
  };
}

function isBrowser(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

function generateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getStoredCEFRLevel(): CEFRLevel {
  if (!isBrowser()) {
    return "B1";
  }
  try {
    const raw = window.localStorage.getItem(CEFR_STORAGE_KEY);
    if (raw && isValidCEFRLevel(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage read errors.
  }
  return "B1";
}

export function setStoredCEFRLevel(level: CEFRLevel): void {
  if (!isBrowser()) {
    return;
  }
  try {
    window.localStorage.setItem(CEFR_STORAGE_KEY, level);
    notifyListeners();
  } catch {
    // Ignore storage write errors.
  }
}

export function getSavedVocab(): SavedVocabEntry[] {
  if (!isBrowser()) {
    return EMPTY_VOCAB;
  }
  try {
    const raw = window.localStorage.getItem(VOCAB_STORAGE_KEY);
    if (raw === cachedVocabRaw) {
      return cachedVocabParsed;
    }
    cachedVocabRaw = raw;
    if (!raw) {
      cachedVocabParsed = EMPTY_VOCAB;
      return cachedVocabParsed;
    }
    const parsed = JSON.parse(raw);
    cachedVocabParsed = Array.isArray(parsed)
      ? (parsed as SavedVocabEntry[])
      : EMPTY_VOCAB;
    return cachedVocabParsed;
  } catch {
    return EMPTY_VOCAB;
  }
}

export function saveVocabItem(
  item: VocabItem,
  mode: TrainingMode,
  cefrLevel: CEFRLevel
): SavedVocabEntry[] {
  const existing = getSavedVocab();
  const normalized = item.phrase.trim().toLowerCase();
  const alreadySaved = existing.some(
    (entry) => entry.phrase.trim().toLowerCase() === normalized
  );
  if (alreadySaved) {
    return existing;
  }

  const next: SavedVocabEntry[] = [
    {
      ...item,
      id: generateId(),
      mode,
      cefrLevel,
      savedAt: new Date().toISOString(),
    },
    ...existing,
  ];

  if (isBrowser()) {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(VOCAB_STORAGE_KEY, serialized);
      cachedVocabRaw = serialized;
      cachedVocabParsed = next;
      notifyListeners();
    } catch {
      // Ignore storage write errors.
    }
  }

  return next;
}

export function removeVocabItem(id: string): SavedVocabEntry[] {
  const next = getSavedVocab().filter((entry) => entry.id !== id);
  if (isBrowser()) {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(VOCAB_STORAGE_KEY, serialized);
      cachedVocabRaw = serialized;
      cachedVocabParsed = next;
      notifyListeners();
    } catch {
      // Ignore storage write errors.
    }
  }
  return next;
}

export function getSavedMistakes(): SavedMistakeEntry[] {
  if (!isBrowser()) {
    return EMPTY_MISTAKES;
  }
  try {
    const raw = window.localStorage.getItem(MISTAKE_STORAGE_KEY);
    if (raw === cachedMistakeRaw) {
      return cachedMistakeParsed;
    }
    cachedMistakeRaw = raw;
    if (!raw) {
      cachedMistakeParsed = EMPTY_MISTAKES;
      return cachedMistakeParsed;
    }
    const parsed = JSON.parse(raw);
    cachedMistakeParsed = Array.isArray(parsed)
      ? (parsed as SavedMistakeEntry[])
      : EMPTY_MISTAKES;
    return cachedMistakeParsed;
  } catch {
    return EMPTY_MISTAKES;
  }
}

export function saveMistakeItem(params: {
  original: string;
  corrected: string;
  explanation: string;
  mode: TrainingMode;
  cefrLevel: CEFRLevel;
}): SavedMistakeEntry[] {
  const existing = getSavedMistakes();
  const duplicate = existing.some(
    (entry) =>
      entry.original.trim().toLowerCase() ===
        params.original.trim().toLowerCase() &&
      entry.corrected.trim().toLowerCase() ===
        params.corrected.trim().toLowerCase()
  );
  if (duplicate) {
    return existing;
  }

  const next: SavedMistakeEntry[] = [
    {
      id: generateId(),
      original: params.original.trim(),
      corrected: params.corrected.trim(),
      explanation: params.explanation.trim(),
      mode: params.mode,
      cefrLevel: params.cefrLevel,
      savedAt: new Date().toISOString(),
    },
    ...existing,
  ].slice(0, 100);

  if (isBrowser()) {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(MISTAKE_STORAGE_KEY, serialized);
      cachedMistakeRaw = serialized;
      cachedMistakeParsed = next;
      notifyListeners();
    } catch {
      // Ignore storage write errors.
    }
  }

  return next;
}

export function removeMistakeItem(id: string): SavedMistakeEntry[] {
  const next = getSavedMistakes().filter((entry) => entry.id !== id);
  if (isBrowser()) {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(MISTAKE_STORAGE_KEY, serialized);
      cachedMistakeRaw = serialized;
      cachedMistakeParsed = next;
      notifyListeners();
    } catch {
      // Ignore storage write errors.
    }
  }
  return next;
}

export function useStoredCEFRLevel(): CEFRLevel {
  return useSyncExternalStore(
    subscribeStorage,
    getStoredCEFRLevel,
    () => "B1" as CEFRLevel
  );
}

export function useSavedVocab(): SavedVocabEntry[] {
  return useSyncExternalStore(
    subscribeStorage,
    getSavedVocab,
    () => EMPTY_VOCAB
  );
}

export function useSavedMistakes(): SavedMistakeEntry[] {
  return useSyncExternalStore(
    subscribeStorage,
    getSavedMistakes,
    () => EMPTY_MISTAKES
  );
}
