"use client";

import Link from "next/link";
import { Award, CheckCircle2, RotateCcw, Volume2, X } from "lucide-react";
import { TRAINING_MODES } from "@/lib/tutor-config";
import type { CEFRLevel, ConversationMessage, TrainingMode } from "@/types/tutor";

interface SessionSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: TrainingMode;
  cefrLevel: CEFRLevel;
  messages: ConversationMessage[];
  onSpeak: (text: string) => void;
  onResetSession: () => void;
}

export function SessionSummaryModal({
  isOpen,
  onClose,
  mode,
  cefrLevel,
  messages,
  onSpeak,
  onResetSession,
}: SessionSummaryModalProps) {
  if (!isOpen) {
    return null;
  }

  const evaluatedTurns = messages.filter(
    (msg) => msg.role === "assistant" && msg.evaluation
  );

  const avgScore =
    evaluatedTurns.length > 0
      ? Math.round(
          evaluatedTurns.reduce(
            (sum, msg) => sum + (msg.evaluation?.fluency_score ?? 0),
            0
          ) / evaluatedTurns.length
        )
      : null;

  const corrections = evaluatedTurns.filter(
    (msg) =>
      msg.evaluation?.has_errors && Boolean(msg.evaluation?.corrected_sentence)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Ringkasan Evaluasi Sesi"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Evaluasi Sesi · Level {cefrLevel}
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-slate-900">
              {TRAINING_MODES[mode].title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup ringkasan sesi"
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-6 py-6">
          <div className="grid grid-cols-3 gap-3.5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Total Giliran</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900">
                {evaluatedTurns.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">
                Rata-rata Kelancaran
              </p>
              <p className="mt-1.5 flex items-center gap-1.5 text-2xl font-bold text-blue-600">
                <Award className="h-5 w-5" />
                <span>{avgScore !== null ? `${avgScore}` : "—"}</span>
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Perlu Koreksi</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900">
                {corrections.length}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Latihan Ulang: Koreksi dari Sesi Ini
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Tekan ikon speaker lalu ucapkan kembali kalimat yang benar agar
              makin lancar dan menempel di ingatan.
            </p>

            {evaluatedTurns.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Mulai bicara minimal satu kali untuk melihat ringkasan skor dan
                koreksi sesimu.
              </div>
            ) : corrections.length === 0 ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                <span>
                  Luar biasa! Semua {evaluatedTurns.length} giliran bicaramu di
                  sesi ini sudah terdengar alami tanpa kesalahan berarti.
                </span>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {corrections.map((turn) => (
                  <div
                    key={turn.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        {turn.userSourceText && (
                          <p className="text-sm text-slate-500 line-through">
                            {turn.userSourceText}
                          </p>
                        )}
                        <p className="text-base font-semibold text-slate-900">
                          {turn.evaluation?.corrected_sentence}
                        </p>
                        <p className="text-sm leading-relaxed text-slate-600">
                          {turn.evaluation?.grammar_explanation}
                        </p>
                      </div>
                      {turn.evaluation?.corrected_sentence && (
                        <button
                          type="button"
                          onClick={() =>
                            onSpeak(turn.evaluation?.corrected_sentence ?? "")
                          }
                          aria-label="Dengarkan kalimat yang benar"
                          className="shrink-0 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-600"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={() => {
              onResetSession();
              onClose();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Ulangi Sesi</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Lanjut Bicara
            </button>
            <Link
              href="/"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
