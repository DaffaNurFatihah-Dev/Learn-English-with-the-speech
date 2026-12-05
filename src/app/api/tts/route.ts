import { NextResponse } from "next/server";
import { EdgeTTS } from "@andresaya/edge-tts";
import {
  DEFAULT_NEURAL_VOICE_ID,
  getModePitchOffset,
  isValidNeuralVoiceId,
} from "@/lib/tts-voices";
import { isValidTrainingMode } from "@/lib/tutor-config";

function formatEdgeRate(rate: unknown): string {
  if (rate === 0.85) return "-15%";
  if (rate === 1.15) return "+15%";
  return "+0%";
}

function sanitizeTextForTTS(raw: string): string {
  return raw
    .replace(/[*_`#]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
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
  const rawText = typeof record.text === "string" ? record.text : "";
  const text = sanitizeTextForTTS(rawText);

  if (!text) {
    return NextResponse.json(
      { error: "Teks untuk dibacakan tidak boleh kosong." },
      { status: 400 }
    );
  }

  const requestedVoice =
    typeof record.voice === "string" ? record.voice.trim() : "";
  const voice = isValidNeuralVoiceId(requestedVoice)
    ? requestedVoice
    : DEFAULT_NEURAL_VOICE_ID;

  const rate = formatEdgeRate(record.rate);
  const mode =
    typeof record.mode === "string" && isValidTrainingMode(record.mode)
      ? record.mode
      : undefined;
  const pitch = getModePitchOffset(mode);

  try {
    const tts = new EdgeTTS({ timeout: 7500 });
    const result = await tts.generate(text, voice, {
      rate,
      pitch,
      outputFormat: "audio-24khz-48kbitrate-mono-mp3",
      timeout: 7500,
    });

    if (!result.audio || result.audio.byteLength === 0) {
      return NextResponse.json(
        { error: "Audio TTS tidak diterima dari layanan suara." },
        { status: 502 }
      );
    }

    return new NextResponse(new Uint8Array(result.audio), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(result.audio.byteLength),
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses audio TTS.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
