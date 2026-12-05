"use client";

import { useState } from "react";
import { AlertCircle, BookMarked, Trash2, Volume2, X } from "lucide-react";
import { TRAINING_MODES } from "@/lib/tutor-config";
import type { SavedMistakeEntry, SavedVocabEntry } from "@/types/tutor";

interface VocabBankDrawerProps {
  vocabList: SavedVocabEntry[];
  mistakeList: SavedMistakeEntry[];
  onRemoveVocab: (id: string) => void;
  onRemoveMistake: (id: string) => void;
  onSpeak: (text: string) => void;
  isDrawerOpen: boolean;
  onCloseDrawer: () => void;
}

export function VocabBankDrawer({
  vocabList,
  mistakeList,
  onRemoveVocab,
  onRemoveMistake,
  onSpeak,
  isDrawerOpen,
  onCloseDrawer,
}: VocabBankDrawerProps) {
  const [activeTab, setActiveTab] = useState<"vocab" | "mistakes">("vocab");

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("vocab")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              activeTab === "vocab"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <BookMarked className="h-4 w-4" />
            <span>Kosakata ({vocabList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("mistakes")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              activeTab === "mistakes"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <AlertCircle className="h-4 w-4" />
            <span>Catatan Koreksi ({mistakeList.length})</span>
          </button>
        </div>

        {isDrawerOpen && (
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Tutup panel bank kosakata"
            className="rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="mt-5 space-y-3.5 overflow-y-auto pr-1">
        {activeTab === "vocab" ? (
          vocabList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-base font-semibold text-slate-800">
                Belum ada kosakata tersimpan
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
                Ketuk tombol &ldquo;Simpan Kosakata&rdquo; saat sesi latihan
                berlangsung agar frasa penting tersimpan di sini untuk diulang
                kapan saja.
              </p>
            </div>
          ) : (
            vocabList.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 transition-colors hover:border-slate-300"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-base font-semibold text-slate-900">
                        {item.phrase}
                      </span>
                      <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                        {item.cefrLevel} · {TRAINING_MODES[item.mode].title}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      {item.meaning}
                    </p>
                    <p className="text-sm italic text-slate-500">
                      &ldquo;{item.example}&rdquo;
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSpeak(item.phrase)}
                      aria-label={`Dengarkan pengucapan ${item.phrase}`}
                      className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-600"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveVocab(item.id)}
                      aria-label={`Hapus ${item.phrase}`}
                      className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-400 transition-colors hover:border-red-200 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )
        ) : mistakeList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
            <p className="text-base font-semibold text-slate-800">
              Belum ada catatan koreksi
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
              Setiap kali pelatih AI memperbaiki kalimat bahasa Inggrismu agar
              lebih alami, catatannya otomatis tersimpan di sini untuk latihan
              ulang.
            </p>
          </div>
        ) : (
          mistakeList.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {entry.cefrLevel}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {TRAINING_MODES[entry.mode].title}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 line-through">
                    {entry.original}
                  </p>
                  <p className="text-base font-semibold text-slate-900">
                    {entry.corrected}
                  </p>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {entry.explanation}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSpeak(entry.corrected)}
                    aria-label="Dengarkan kalimat yang benar"
                    className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-600"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveMistake(entry.id)}
                    aria-label="Hapus catatan koreksi"
                    className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-400 transition-colors hover:border-red-200 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <>
      <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Bank Kosakata &amp; Catatan Koreksi
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Tersimpan otomatis di browser kamu — gratis dan bisa dibuka kapan
              saja.
            </p>
          </div>
        </div>
        {content}
      </section>

      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px]">
          <div
            className="h-full w-full max-w-lg border-l border-slate-200 bg-white p-6 shadow-2xl"
            role="dialog"
            aria-label="Bank Kosakata dan Catatan Koreksi"
          >
            {content}
          </div>
        </div>
      )}
    </>
  );
}
