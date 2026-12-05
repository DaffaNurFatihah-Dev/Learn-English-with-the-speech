"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookMarked, Mic, Sparkles } from "lucide-react";
import { ModeIcon } from "@/components/ModeIcon";
import { VocabBankDrawer } from "@/components/VocabBankDrawer";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import {
  removeMistakeItem,
  removeVocabItem,
  setStoredCEFRLevel,
  useSavedMistakes,
  useSavedVocab,
  useStoredCEFRLevel,
} from "@/lib/storage";
import { CEFR_LEVELS, TRAINING_MODE_LIST } from "@/lib/tutor-config";
import type { CEFRLevel } from "@/types/tutor";

export default function HomePage() {
  const selectedLevel = useStoredCEFRLevel();
  const vocabList = useSavedVocab();
  const mistakeList = useSavedMistakes();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const { speak } = useSpeechSynthesis();

  const handleSelectLevel = (level: CEFRLevel) => {
    setStoredCEFRLevel(level);
  };

  const activeLevelMeta =
    CEFR_LEVELS.find((item) => item.level === selectedLevel) ?? CEFR_LEVELS[2];
  const savedTotal = vocabList.length + mistakeList.length;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-xs">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                FluentVoice
              </h1>
              <p className="text-sm text-slate-500">
                Tutor AI Berbicara Bahasa Inggris
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="inline-flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition-all hover:border-blue-300 hover:bg-white hover:text-blue-600"
          >
            <BookMarked className="h-4 w-4 text-blue-600" />
            <span className="hidden sm:inline">Bank Kosakata</span>
            <span className="rounded-lg bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-700">
              {savedTotal}
            </span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-5 py-10 sm:px-8 sm:py-12">
        <section className="space-y-7">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-sm font-medium text-blue-700">
              <Sparkles className="h-4 w-4" />
              <span>Suara langsung di browser · Gratis tanpa biaya tambahan</span>
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.2]">
              Latihan ngomong bahasa Inggris lebih lancar dan percaya diri.
            </h2>

            <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
              Pilih level targetmu lalu mulai ngobrol langsung dengan pelatih
              AI. Kamu akan langsung mendapat koreksi kalimat alami, tips
              pelafalan IPA khusus lidah Indonesia, dan kosakata baru.
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-slate-50/90 p-6 sm:p-7">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  Target Level Kemampuan (CEFR)
                </p>
                <p className="text-base font-semibold text-slate-900">
                  {activeLevelMeta.level} — {activeLevelMeta.label}
                </p>
                <p className="text-sm text-slate-600">
                  {activeLevelMeta.shortDescription}
                </p>
              </div>

              <div
                className="grid grid-cols-3 gap-2 sm:grid-cols-6"
                role="radiogroup"
                aria-label="Pilih target level CEFR"
              >
                {CEFR_LEVELS.map((item) => {
                  const isActive = item.level === selectedLevel;
                  return (
                    <button
                      key={item.level}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => handleSelectLevel(item.level)}
                      className={`rounded-2xl px-4 py-2.5 text-sm font-bold transition-all ${
                        isActive
                          ? "bg-blue-600 text-white shadow-sm"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600"
                      }`}
                    >
                      {item.level}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Pilih Mode Latihan
              </h2>
              <p className="text-sm text-slate-500">
                Semua respons pelatih disesuaikan untuk target level{" "}
                <span className="font-semibold text-slate-700">
                  {selectedLevel} ({activeLevelMeta.label})
                </span>
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {TRAINING_MODE_LIST.map((mode) => (
              <Link
                key={mode.id}
                href={`/tutor/${mode.id}?level=${selectedLevel}`}
                className="group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 transition-all hover:border-blue-300 hover:bg-slate-50/60 hover:shadow-md sm:p-7"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-blue-600 transition-colors group-hover:border-blue-200 group-hover:bg-blue-50">
                      <ModeIcon mode={mode.id} className="h-6 w-6" />
                    </div>
                    <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700">
                      Level {selectedLevel}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-bold tracking-tight text-slate-900 group-hover:text-blue-600">
                    {mode.title}
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-blue-600">
                    {mode.subtitle}
                  </p>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
                    {mode.description}
                  </p>
                </div>

                <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-900 group-hover:text-blue-600">
                  <span>Mulai Latihan Suara</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <VocabBankDrawer
          vocabList={vocabList}
          mistakeList={mistakeList}
          onRemoveVocab={(id) => removeVocabItem(id)}
          onRemoveMistake={(id) => removeMistakeItem(id)}
          onSpeak={speak}
          isDrawerOpen={isDrawerOpen}
          onCloseDrawer={() => setIsDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
