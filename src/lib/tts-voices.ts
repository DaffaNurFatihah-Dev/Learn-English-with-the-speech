import type { TrainingMode } from "@/types/tutor";

export interface NeuralVoiceOption {
  id: string;
  label: string;
  gender: "Wanita" | "Pria";
  description: string;
}

export const NEURAL_MULTILINGUAL_VOICES: NeuralVoiceOption[] = [
  {
    id: "en-US-EmmaMultilingualNeural",
    label: "Emma (Natural · ID/EN)",
    gender: "Wanita",
    description: "Hangat, jelas, fasih Inggris & Indonesia",
  },
  {
    id: "en-US-AndrewMultilingualNeural",
    label: "Andrew (Natural · ID/EN)",
    gender: "Pria",
    description: "Tenang, artikulatif, fasih Inggris & Indonesia",
  },
  {
    id: "en-US-AvaMultilingualNeural",
    label: "Ava (Natural · ID/EN)",
    gender: "Wanita",
    description: "Ekspresif & ramah untuk percakapan harian",
  },
  {
    id: "en-US-BrianMultilingualNeural",
    label: "Brian (Natural · ID/EN)",
    gender: "Pria",
    description: "Tegas & profesional untuk diskusi dan debat",
  },
];

export const DEFAULT_NEURAL_VOICE_ID = NEURAL_MULTILINGUAL_VOICES[0].id;

export function isValidNeuralVoiceId(value: string): boolean {
  return NEURAL_MULTILINGUAL_VOICES.some((voice) => voice.id === value);
}

export function getModePitchOffset(mode?: TrainingMode): string {
  switch (mode) {
    case "debate":
      return "-2Hz";
    case "shadowing":
      return "+0Hz";
    case "nuance":
      return "+1Hz";
    case "roleplay":
    default:
      return "+2Hz";
  }
}
