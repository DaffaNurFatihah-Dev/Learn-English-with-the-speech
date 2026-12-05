import { AudioLines, MessageSquareText, Scale, Sparkles } from "lucide-react";
import type { TrainingMode } from "@/types/tutor";

interface ModeIconProps {
  mode: TrainingMode;
  className?: string;
}

export function ModeIcon({ mode, className = "h-5 w-5" }: ModeIconProps) {
  switch (mode) {
    case "shadowing":
      return <AudioLines className={className} />;
    case "roleplay":
      return <MessageSquareText className={className} />;
    case "debate":
      return <Scale className={className} />;
    case "nuance":
      return <Sparkles className={className} />;
  }
}
