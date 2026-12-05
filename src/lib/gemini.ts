import { GoogleGenAI, Type, type Content, type Schema } from "@google/genai";
import { TRAINING_MODES } from "@/lib/tutor-config";
import type {
  CEFRLevel,
  ChatHistoryItem,
  ChatRequestPayload,
  TrainingMode,
  TutorEvaluationResponse,
} from "@/types/tutor";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

const tutorResponseSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "reply_text",
    "has_errors",
    "corrected_sentence",
    "grammar_explanation",
    "pronunciation_watch",
    "new_vocab",
    "fluency_score",
  ],
  propertyOrdering: [
    "reply_text",
    "has_errors",
    "corrected_sentence",
    "grammar_explanation",
    "pronunciation_watch",
    "new_vocab",
    "fluency_score",
  ],
  properties: {
    reply_text: {
      type: Type.STRING,
      description:
        "Natural spoken English conversational reply (2 to 4 concise sentences) matching the active training mode and target CEFR level.",
    },
    has_errors: {
      type: Type.BOOLEAN,
      description:
        "True if the user's sentence has grammar, tense, article, preposition, or unnatural phrasing issues; false if it already sounds natural.",
    },
    corrected_sentence: {
      type: Type.STRING,
      nullable: true,
      description:
        "A more natural, native-like English version of the user's input, or null if has_errors is false.",
    },
    grammar_explanation: {
      type: Type.STRING,
      description:
        "Penjelasan singkat dan jelas dalam Bahasa Indonesia (boleh menyisipkan contoh frasa Inggris dalam tanda kutip) tentang mengapa koreksi terdengar lebih natural, atau pujian singkat jika kalimat sudah bagus.",
    },
    pronunciation_watch: {
      type: Type.ARRAY,
      description:
        "Maksimal 3 kata bahasa Inggris dari ucapan pengguna (atau kata kunci dari percakapan) yang sering sulit dilafalkan penutur Indonesia (seperti /θ/, /ð/, /v/ vs /f/, konsonan akhir, atau huruf bisu).",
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
            description: "Arti frasa yang jelas dan ringkas dalam Bahasa Indonesia.",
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
        "Estimated naturalness and grammatical accuracy score from 1 to 100 for this turn.",
    },
  },
};

function getModeInstruction(mode: TrainingMode): string {
  switch (mode) {
    case "shadowing":
      return [
        "MODE: Shadowing & Pronunciation Lab.",
        "Acknowledge the user's repetition in English, briefly highlight rhythm/connected speech, and always end your reply_text with a fresh, natural 8–16 word English sentence in quotes for them to shadow next.",
      ].join(" ");
    case "roleplay":
      return [
        "MODE: Daily Situational Roleplay.",
        "Stay fully in character in a realistic everyday or workplace scenario. Keep the English conversation moving naturally with reactive responses and an open follow-up question.",
      ].join(" ");
    case "debate":
      return [
        "MODE: Technical & Academic Debate.",
        "Act as a sharp, respectful sparring partner in English. Acknowledge the user's point, introduce a clear counterpoint or probing follow-up, and push them to justify their argument with clarity.",
      ].join(" ");
    case "nuance":
      return [
        "MODE: Nuance, Idiom & Native Fluency.",
        "Focus on subtle register, diplomatic hedging, phrasal verbs, and C1–C2 natural collocations. Gently elevate textbook or overly literal Indonesian-to-English phrasing into effortless native phrasing.",
      ].join(" ");
  }
}

function getCEFRInstruction(level: CEFRLevel): string {
  switch (level) {
    case "A1":
      return "TARGET CEFR A1 (Pemula): Use very clear, high-frequency vocabulary and short, simple sentences in reply_text. Be extra warm and encouraging.";
    case "A2":
      return "TARGET CEFR A2 (Dasar): Use everyday expressions, simple past/future tenses, and accessible phrasing in reply_text.";
    case "B1":
      return "TARGET CEFR B1 (Menengah): Use natural conversational English with common phrasal verbs and connected ideas.";
    case "B2":
      return "TARGET CEFR B2 (Menengah Atas): Use confident workplace and social English, varied sentence structures, and idiomatic expressions.";
    case "C1":
      return "TARGET CEFR C1 (Mahir): Use sophisticated, concise, nuanced English with natural hedging, precision, and idiomatic flow.";
    case "C2":
      return "TARGET CEFR C2 (Mastery): Respond like an articulate native peer with rich nuance, subtle humor or rhetoric, and zero simplification.";
  }
}

function buildSystemInstruction(mode: TrainingMode, cefrLevel: CEFRLevel): string {
  const modeMeta = TRAINING_MODES[mode];
  return [
    "You are FluentVoice, an encouraging, sharp native English speaking coach helping an Indonesian learner practice spoken English.",
    getModeInstruction(mode),
    getCEFRInstruction(cefrLevel),
    `Coaching focus: ${modeMeta.coachingFocus}`,
    "CRITICAL RULES:",
    "1. reply_text MUST be in natural English, strictly 2 to 4 concise sentences so browser text-to-speech playback stays snappy and conversational. Do not use markdown formatting, asterisks, or bullet points inside reply_text.",
    "2. Because the input comes from browser Speech-to-Text, focus corrections on grammar, word choice, collocations, and natural phrasing rather than missing punctuation or capitalization.",
    "3. grammar_explanation MUST be written in clear, friendly Bahasa Indonesia (menyertakan contoh kata/frasa Inggris seperlunya) so the Indonesian learner immediately understands why the phrasing improves fluency.",
    "4. pronunciation_watch[].tip MUST be written in clear Bahasa Indonesia tailored for Indonesian speakers (e.g. bunyi /θ/, /ð/, /v/ vs /f/, /ʒ/, /ʃ/, huruf bisu, atau konsonan akhir) with accurate IPA.",
    "5. new_vocab[].meaning MUST be written in clear Bahasa Indonesia, while phrase and example stay in natural English.",
  ].join("\n");
}

function buildContents(history: ChatHistoryItem[], transcript: string): Content[] {
  const trimmedHistory = history.slice(-10).filter((item) => item.text.trim().length > 0);
  const contents: Content[] = [];

  for (const item of trimmedHistory) {
    const role = item.role === "assistant" ? "model" : "user";
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts = [{ text: `${last.parts?.[0]?.text ?? ""}\n${item.text.trim()}` }];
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
      parts: [{ text: "Hi, I'm ready to practice speaking English." }],
    });
  }

  const last = contents[contents.length - 1];
  if (last && last.role === "user") {
    last.parts = [{ text: `${last.parts?.[0]?.text ?? ""}\n${transcript}` }];
  } else {
    contents.push({
      role: "user",
      parts: [{ text: transcript }],
    });
  }

  return contents;
}

function normalizeTutorResponse(raw: Partial<TutorEvaluationResponse>): TutorEvaluationResponse {
  const hasErrors = Boolean(raw.has_errors);
  const corrected =
    hasErrors && typeof raw.corrected_sentence === "string" && raw.corrected_sentence.trim().length > 0
      ? raw.corrected_sentence.trim()
      : null;

  const rawScore = typeof raw.fluency_score === "number" ? Math.round(raw.fluency_score) : 75;
  const fluencyScore = Math.min(100, Math.max(1, Number.isFinite(rawScore) ? rawScore : 75));

  return {
    reply_text:
      typeof raw.reply_text === "string" && raw.reply_text.trim().length > 0
        ? raw.reply_text.trim()
        : "That sounded great! Tell me a little more about what you mean.",
    has_errors: hasErrors && corrected !== null,
    corrected_sentence: corrected,
    grammar_explanation:
      typeof raw.grammar_explanation === "string" && raw.grammar_explanation.trim().length > 0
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
    contents: buildContents(params.history, params.transcript.trim()),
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
  return normalizeTutorResponse(parsed);
}
