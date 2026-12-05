import type { CEFRLevel, TrainingMode } from "@/types/tutor";

export interface CEFRLevelConfig {
  level: CEFRLevel;
  label: string;
  shortDescription: string;
}

export interface TrainingModeConfig {
  id: TrainingMode;
  title: string;
  subtitle: string;
  description: string;
  starterPrompt: string;
  starterHint: string;
  coachingFocus: string;
}

export const CEFR_LEVELS: CEFRLevelConfig[] = [
  {
    level: "A1",
    label: "Pemula",
    shortDescription:
      "Kosakata dasar sehari-hari dan kalimat pendek yang mudah dipahami",
  },
  {
    level: "A2",
    label: "Dasar",
    shortDescription:
      "Situasi rutin, tenses sederhana, dan percakapan sehari-hari",
  },
  {
    level: "B1",
    label: "Menengah",
    shortDescription:
      "Percakapan harian yang percaya diri dan kalimat yang terhubung",
  },
  {
    level: "B2",
    label: "Menengah Atas",
    shortDescription:
      "Kelancaran diskusi kerja, menyampaikan opini, dan argumen jelas",
  },
  {
    level: "C1",
    label: "Mahir",
    shortDescription:
      "Ekspresi lebih presisi, gaya profesional, dan penyampaian persuasif",
  },
  {
    level: "C2",
    label: "Fasih Setara Native",
    shortDescription:
      "Nuansa alami, idiom kontekstual, dan gaya bicara spontan",
  },
];

export const TRAINING_MODES: Record<TrainingMode, TrainingModeConfig> = {
  shadowing: {
    id: "shadowing",
    title: "Lab Shadowing & Pelafalan",
    subtitle: "Tiru ritme dan intonasi penutur asli",
    description:
      "Ulangi kalimat bahasa Inggris ringkas untuk melatih intonasi, sambungan kata, dan kejelasan bunyi konsonan akhir.",
    starterPrompt:
      "Let's warm up your rhythm! Repeat after me naturally: 'I was gonna grab a quick coffee before the morning stand-up.'",
    starterHint:
      "Petunjuk: Tekan mikrofon lalu tirukan kalimat bahasa Inggris di atas dengan ritme yang santai dan jelas.",
    coachingFocus:
      "Rhythm, connected speech, word stress, and clear final consonants.",
  },
  roleplay: {
    id: "roleplay",
    title: "Roleplay Situasi Harian",
    subtitle: "Simulasi nyata & respons spontan",
    description:
      "Latihan merespons cepat dalam berbagai situasi nyata seperti di kafe, rapat tim, perjalanan, atau obrolan santai.",
    starterPrompt:
      "Hey! Welcome in—we just ran out of oat milk for the iced latte. Would almond milk work for you, or would you like to try something else?",
    starterHint:
      "Situasi: Kamu lagi pesan es kopi susu, tapi susu oat-nya habis. Jawab langsung dalam bahasa Inggris!",
    coachingFocus:
      "Spontaneous turn-taking, polite phrasing, and natural conversational flow.",
  },
  debate: {
    id: "debate",
    title: "Debat Teknis & Akademik",
    subtitle: "Pertahankan argumen secara terstruktur",
    description:
      "Latih kemampuan menyampaikan pendapat, menjawab sanggahan, dan menyusun alasan logis di bawah tekanan.",
    starterPrompt:
      "Here's a quick one to unpack: Some engineering teams say remote work kills mentorship for junior developers. Where do you stand on that?",
    starterHint:
      "Topik debat: Apakah kerja remote menghambat mentoring developer junior? Sampaikan pendapatmu dalam bahasa Inggris.",
    coachingFocus:
      "Structured argumentation, signposting, and concise rebuttals.",
  },
  nuance: {
    id: "nuance",
    title: "Nuansa, Idiom & Kefasihan Native",
    subtitle: "Ubah kalimat kaku jadi lebih alami (C1–C2)",
    description:
      "Tingkatkan bahasa Inggris yang terdengar terlalu textbook menjadi ungkapan yang diplomatis, idiomatis, dan luwes.",
    starterPrompt:
      "Imagine your teammate pitched a risky deadline you disagree with. How would you push back diplomatically without sounding blunt?",
    starterHint:
      "Skenario: Rekan tim mengusulkan deadline yang terlalu mepet. Coba tolak secara halus dalam bahasa Inggris.",
    coachingFocus:
      "Diplomatic hedging, idioms, collocations, and register control.",
  },
};

export const TRAINING_MODE_LIST: TrainingModeConfig[] = [
  TRAINING_MODES.shadowing,
  TRAINING_MODES.roleplay,
  TRAINING_MODES.debate,
  TRAINING_MODES.nuance,
];

export function isValidCEFRLevel(value: string): value is CEFRLevel {
  return CEFR_LEVELS.some((item) => item.level === value);
}

export function isValidTrainingMode(value: string): value is TrainingMode {
  return value in TRAINING_MODES;
}
