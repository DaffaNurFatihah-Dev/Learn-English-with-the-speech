import {
  GoogleGenAI,
  Type,
  type Content,
  type Part,
  type Schema,
} from "@google/genai";
import { TRAINING_MODES } from "@/lib/tutor-config";
import type {
  CEFRLevel,
  ChatRequestPayload,
  TrainingMode,
  TutorEvaluationResponse,
} from "@/types/tutor";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

const tutorResponseSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "user_transcript",
    "reply_text",
    "has_errors",
    "corrected_sentence",
    "grammar_explanation",
    "pronunciation_watch",
    "new_vocab",
    "fluency_score",
  ],
  propertyOrdering: [
    "user_transcript",
    "reply_text",
    "has_errors",
    "corrected_sentence",
    "grammar_explanation",
    "pronunciation_watch",
    "new_vocab",
    "fluency_score",
  ],
  properties: {
    user_transcript: {
      type: Type.STRING,
      description:
        "Transkrip akurat dari ucapan pengguna (bisa bahasa Inggris, bahasa Indonesia, atau campuran keduanya). Jika input berupa teks, tulis ulang teks tersebut apa adanya.",
    },
    reply_text: {
      type: Type.STRING,
      description:
        "Balasan percakapan suara yang natural (2 sampai 4 kalimat ringkas, tanpa markdown/simbol bintang/bullet). Gunakan bahasa Inggris sesuai mode & level CEFR; jika pengguna bertanya atau campur bahasa Indonesia, bantu jawab ringkas secara bilingual (Indonesia + Inggris) lalu lanjutkan latihan.",
    },
    has_errors: {
      type: Type.BOOLEAN,
      description:
        "True jika kalimat pengguna memiliki kesalahan grammar, pemilihan kata, atau terasa kurang natural (termasuk jika pengguna berbicara dalam bahasa Indonesia dan butuh padanan bahasa Inggrisnya); false jika sudah natural dalam bahasa Inggris.",
    },
    corrected_sentence: {
      type: Type.STRING,
      nullable: true,
      description:
        "Versi bahasa Inggris yang paling natural dan setara penutur asli dari maksud ucapan pengguna (termasuk menerjemahkan maksud jika pengguna bicara campur bahasa Indonesia), atau null jika has_errors bernilai false.",
    },
    grammar_explanation: {
      type: Type.STRING,
      description:
        "Penjelasan singkat, hangat, dan jelas dalam Bahasa Indonesia (boleh menyisipkan contoh frasa Inggris dalam tanda kutip) tentang mengapa versi koreksi terdengar lebih natural atau pujian singkat jika sudah bagus.",
    },
    pronunciation_watch: {
      type: Type.ARRAY,
      description:
        "Maksimal 3 kata bahasa Inggris dari ucapan pengguna atau kalimat koreksi yang sering sulit dilafalkan penutur Indonesia (seperti /θ/, /ð/, /v/ vs /f/, konsonan akhir, atau huruf bisu).",
      items: {
        type: Type.OBJECT,
        required: ["word", "ipa", "tip"],
        properties: {
          word: {
            type: Type.STRING,
            description: "Target English word.",
          },
          ipa: {
            type: Type.STRING,
            description: "Standard IPA transcription, e.g. /θɪŋk/.",
          },
          tip: {
            type: Type.STRING,
            description:
              "Tips pelafalan singkat dan praktis dalam Bahasa Indonesia khusus untuk pembelajar Indonesia.",
          },
        },
      },
    },
    new_vocab: {
      type: Type.ARRAY,
      description:
        "1 sampai 2 frasa atau kolokasi bahasa Inggris yang natural dan relevan dengan topik percakapan serta sesuai level CEFR.",
      items: {
        type: Type.OBJECT,
        required: ["phrase", "meaning", "example"],
        properties: {
          phrase: {
            type: Type.STRING,
            description: "Natural English phrase, collocation, or idiom.",
          },
          meaning: {
            type: Type.STRING,
            description:
              "Arti frasa yang jelas dan ringkas dalam Bahasa Indonesia.",
          },
          example: {
            type: Type.STRING,
            description: "Short natural English example sentence.",
          },
        },
      },
    },
    fluency_score: {
      type: Type.INTEGER,
      minimum: 1,
      maximum: 100,
      description:
        "Estimated naturalness, pronunciation clarity, and grammatical accuracy score from 1 to 100 for this turn.",
    },
  },
};

function getModeInstruction(mode: TrainingMode): string {
  switch (mode) {
    case "shadowing":
      return [
        "MODE: Lab Shadowing & Pelafalan.",
        "Evaluate the user's repetition (and actual pronunciation if audio is provided), briefly highlight rhythm or connected speech, and always end reply_text with a fresh, natural 8–16 word English sentence in quotes for them to shadow next.",
      ].join(" ");
    case "roleplay":
      return [
        "MODE: Roleplay Situasi Harian.",
        "Stay in character in a realistic everyday or workplace scenario. Keep the conversation flowing naturally with reactive responses and an open follow-up question.",
      ].join(" ");
    case "debate":
      return [
        "MODE: Debat Teknis & Akademik.",
        "Act as a sharp, respectful sparring partner. Acknowledge the user's point, introduce a clear counterpoint or probing follow-up, and push them to justify their argument with clarity.",
      ].join(" ");
    case "nuance":
      return [
        "MODE: Nuansa, Idiom & Kefasihan Native.",
        "Focus on subtle register, diplomatic hedging, phrasal verbs, and C1–C2 natural collocations. Gently elevate textbook or overly literal Indonesian-to-English phrasing into effortless native phrasing.",
      ].join(" ");
  }
}

function getCEFRInstruction(level: CEFRLevel): string {
  switch (level) {
    case "A1":
      return "TARGET CEFR A1 (Pemula): Gunakan kosakata bahasa Inggris dasar yang sangat jelas dan kalimat pendek. Jika pengguna bingung atau pakai bahasa Indonesia, bantu dengan ramah secara bilingual.";
    case "A2":
      return "TARGET CEFR A2 (Dasar): Gunakan ungkapan sehari-hari dan tenses sederhana dalam bahasa Inggris yang mudah diikuti.";
    case "B1":
      return "TARGET CEFR B1 (Menengah): Gunakan bahasa Inggris percakapan harian yang natural dengan phrasal verbs umum.";
    case "B2":
      return "TARGET CEFR B2 (Menengah Atas): Gunakan bahasa Inggris kerja/sosial yang percaya diri dengan struktur kalimat bervariasi.";
    case "C1":
      return "TARGET CEFR C1 (Mahir): Gunakan bahasa Inggris yang presisi, ringkas, diplomatis, dan kaya nuansa.";
    case "C2":
      return "TARGET CEFR C2 (Fasih Setara Native): Berbicaralah seperti rekan penutur asli yang artikulatif, luwes, dan idiomatis.";
  }
}

function buildSystemInstruction(mode: TrainingMode, cefrLevel: CEFRLevel): string {
  const modeMeta = TRAINING_MODES[mode];
  return [
    "You are FluentVoice, an encouraging, sharp bilingual English speaking coach helping an Indonesian learner practice spoken English.",
    getModeInstruction(mode),
    getCEFRInstruction(cefrLevel),
    `Coaching focus: ${modeMeta.coachingFocus}`,
    "CRITICAL RULES FOR BILINGUAL VOICE UX:",
    "1. Users may speak in pure English, pure Indonesian (e.g. asking how to say something), or mixed Indonesian-English (code-switching). Always transcribe faithfully in user_transcript.",
    "2. Keep reply_text concise: strictly 2 to 4 natural sentences so neural TTS playback stays snappy. NEVER use markdown formatting, asterisks, backticks, or bullet points inside reply_text because it will be read aloud verbatim.",
    "3. Language mix in reply_text: Default to natural English to maximize immersion, EXCEPT when the user speaks mostly Indonesian or asks a question in Indonesian—then briefly acknowledge/guide in warm Indonesian and smoothly provide the natural English continuation in the same reply_text (our TTS voice supports bilingual Indonesian + English seamlessly!).",
    "4. If the user speaks Indonesian or mixed Indonesian-English to express an idea they want to say in English, set has_errors=true and put the complete natural English version in corrected_sentence so they learn how to say it.",
    "5. grammar_explanation MUST be written in clear, friendly Bahasa Indonesia.",
    "6. pronunciation_watch[].tip MUST be written in clear Bahasa Indonesia tailored for Indonesian speakers (e.g. bunyi /θ/, /ð/, /v/ vs /f/, /ʒ/, /ʃ/, huruf bisu, atau konsonan akhir) with accurate IPA.",
    "7. new_vocab[].meaning MUST be written in clear Bahasa Indonesia, while phrase and example stay in natural English.",
  ].join("\n");
}

function buildContents(params: ChatRequestPayload): Content[] {
  const trimmedHistory = params.history
    .slice(-10)
    .filter((item) => item.text.trim().length > 0);
  const contents: Content[] = [];

  for (const item of trimmedHistory) {
    const role = item.role === "assistant" ? "model" : "user";
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts = [
        { text: `${last.parts?.[0]?.text ?? ""}\n${item.text.trim()}` },
      ];
    } else {
      contents.push({
        role,
        parts: [{ text: item.text.trim() }],
      });
    }
  }

  if (contents.length > 0 && contents[0].role === "model") {
    contents.unshift({
      role: "user",
      parts: [{ text: "Halo, saya siap mulai latihan berbicara bahasa Inggris." }],
    });
  }

  const currentParts: Part[] = [];
  if (params.audioBase64 && params.audioMimeType) {
    currentParts.push({
      inlineData: {
        data: params.audioBase64,
        mimeType: params.audioMimeType,
      },
    });
    currentParts.push({
      text: "Dengarkan rekaman suara pengguna ini (bisa bahasa Inggris, Indonesia, atau campuran keduanya). Transkripsikan secara akurat ke user_transcript, nilai pelafalan/kelancaran nyatanya, lalu beri evaluasi dan balasan suara yang natural.",
    });
  } else if (params.transcript) {
    currentParts.push({ text: params.transcript.trim() });
  }

  const last = contents[contents.length - 1];
  if (last && last.role === "user") {
    last.parts = [...(last.parts ?? []), ...currentParts];
  } else {
    contents.push({
      role: "user",
      parts: currentParts,
    });
  }

  return contents;
}

function normalizeTutorResponse(
  raw: Partial<TutorEvaluationResponse>,
  fallbackTranscript?: string
): TutorEvaluationResponse {
  const hasErrors = Boolean(raw.has_errors);
  const corrected =
    hasErrors &&
    typeof raw.corrected_sentence === "string" &&
    raw.corrected_sentence.trim().length > 0
      ? raw.corrected_sentence.trim()
      : null;

  const rawScore =
    typeof raw.fluency_score === "number" ? Math.round(raw.fluency_score) : 75;
  const fluencyScore = Math.min(
    100,
    Math.max(1, Number.isFinite(rawScore) ? rawScore : 75)
  );

  const userTranscript =
    typeof raw.user_transcript === "string" &&
    raw.user_transcript.trim().length > 0
      ? raw.user_transcript.trim()
      : fallbackTranscript?.trim() || "(Rekaman suara)";

  return {
    user_transcript: userTranscript,
    reply_text:
      typeof raw.reply_text === "string" && raw.reply_text.trim().length > 0
        ? raw.reply_text.trim()
        : "Good effort! Could you tell me a little more about that?",
    has_errors: hasErrors && corrected !== null,
    corrected_sentence: corrected,
    grammar_explanation:
      typeof raw.grammar_explanation === "string" &&
      raw.grammar_explanation.trim().length > 0
        ? raw.grammar_explanation.trim()
        : "Kalimatmu sudah terdengar cukup jelas dan natural.",
    pronunciation_watch: Array.isArray(raw.pronunciation_watch)
      ? raw.pronunciation_watch
          .filter(
            (item) =>
              item &&
              typeof item.word === "string" &&
              typeof item.ipa === "string" &&
              typeof item.tip === "string"
          )
          .slice(0, 3)
      : [],
    new_vocab: Array.isArray(raw.new_vocab)
      ? raw.new_vocab
          .filter(
            (item) =>
              item &&
              typeof item.phrase === "string" &&
              typeof item.meaning === "string" &&
              typeof item.example === "string"
          )
          .slice(0, 2)
      : [],
    fluency_score: fluencyScore,
  };
}

export async function generateTutorTurn(
  params: ChatRequestPayload
): Promise<TutorEvaluationResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_google_ai_studio_api_key_here") {
    throw new Error("MISSING_GEMINI_API_KEY");
  }

  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: buildContents(params),
    config: {
      systemInstruction: buildSystemInstruction(params.mode, params.cefrLevel),
      responseMimeType: "application/json",
      responseSchema: tutorResponseSchema,
      temperature: 0.7,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("EMPTY_GEMINI_RESPONSE");
  }

  const parsed = JSON.parse(text) as Partial<TutorEvaluationResponse>;
  return normalizeTutorResponse(parsed, params.transcript);
}
