import { NextResponse } from "next/server";
import { generateTutorTurn } from "@/lib/gemini";
import { isValidCEFRLevel, isValidTrainingMode } from "@/lib/tutor-config";
import type { ChatHistoryItem, ChatRequestPayload } from "@/types/tutor";

const MAX_AUDIO_BASE64_LENGTH = 4_000_000;

function sanitizeHistory(raw: unknown): ChatHistoryItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .filter(
      (item): item is ChatHistoryItem =>
        Boolean(item) &&
        typeof item === "object" &&
        (item as ChatHistoryItem).role !== undefined &&
        ((item as ChatHistoryItem).role === "user" ||
          (item as ChatHistoryItem).role === "assistant") &&
        typeof (item as ChatHistoryItem).text === "string"
    )
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 1000),
    }))
    .filter((item) => item.text.length > 0)
    .slice(-10);
}

function normalizeAudioMimeType(raw: unknown): string {
  if (typeof raw !== "string") {
    return "audio/webm";
  }
  const base = raw.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base.startsWith("audio/")) {
    return base;
  }
  return "audio/webm";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format JSON tidak valid." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Body permintaan harus berupa objek JSON." },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const transcript =
    typeof record.transcript === "string" ? record.transcript.trim() : "";
  const audioBase64 =
    typeof record.audioBase64 === "string" ? record.audioBase64.trim() : "";
  const audioMimeType = normalizeAudioMimeType(record.audioMimeType);
  const mode = typeof record.mode === "string" ? record.mode : "";
  const cefrLevel = typeof record.cefrLevel === "string" ? record.cefrLevel : "";

  if (!transcript && !audioBase64) {
    return NextResponse.json(
      { error: "Rekaman suara atau teks ucapan tidak boleh kosong." },
      { status: 400 }
    );
  }

  if (transcript.length > 2000) {
    return NextResponse.json(
      {
        error:
          "Kalimat terlalu panjang. Coba ucapkan lebih ringkas per giliran.",
      },
      { status: 400 }
    );
  }

  if (audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
    return NextResponse.json(
      {
        error:
          "Rekaman suara terlalu panjang. Usahakan maksimal sekitar 20 detik per giliran.",
      },
      { status: 400 }
    );
  }

  if (!isValidTrainingMode(mode)) {
    return NextResponse.json(
      { error: "Mode latihan tidak valid." },
      { status: 400 }
    );
  }

  if (!isValidCEFRLevel(cefrLevel)) {
    return NextResponse.json(
      { error: "Level CEFR tidak valid." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_google_ai_studio_api_key_here") {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY belum dikonfigurasi. Tambahkan API key gratis dari Google AI Studio ke file .env / .env.local lalu restart server.",
      },
      { status: 503 }
    );
  }

  const payload: ChatRequestPayload = {
    ...(transcript ? { transcript } : {}),
    ...(audioBase64 ? { audioBase64, audioMimeType } : {}),
    history: sanitizeHistory(record.history),
    mode,
    cefrLevel,
  };

  try {
    const result = await generateTutorTurn(payload);
    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Kesalahan tidak diketahui";

    if (message === "MISSING_GEMINI_API_KEY") {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY belum diisi. Tambahkan API key Google AI Studio ke .env lalu restart server.",
        },
        { status: 503 }
      );
    }

    if (message.includes("429") || message.toLowerCase().includes("quota")) {
      return NextResponse.json(
        {
          error:
            "Batas kuota gratis Gemini sedang penuh. Tunggu beberapa detik lalu coba bicara lagi.",
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        error: `Gagal menghasilkan respons tutor AI: ${message}`,
      },
      { status: 500 }
    );
  }
}
