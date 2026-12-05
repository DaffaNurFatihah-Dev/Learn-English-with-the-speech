"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const emptySubscribe = () => () => {};

const SPEECH_RMS_THRESHOLD = 0.022;
const SILENCE_AUTO_STOP_MS = 1550;
const MAX_RECORDING_MS = 25000;
const MIN_RECORDING_MS = 450;

export interface RecordedAudioPayload {
  base64: string;
  mimeType: string;
  durationMs: number;
}

export interface UseVoiceRecorderOptions {
  autoStopOnSilence?: boolean;
  onRecordingComplete?: (payload: RecordedAudioPayload) => void;
}

export interface UseVoiceRecorderResult {
  isRecording: boolean;
  isSupported: boolean;
  audioLevel: number;
  durationMs: number;
  error: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  cancelRecording: () => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      if (commaIndex === -1) {
        reject(new Error("Gagal mengonversi rekaman audio."));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error("Gagal membaca file audio."));
    reader.readAsDataURL(blob);
  });
}

function mapRecorderError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError" || err.name === "SecurityError") {
      return "Izin mikrofon ditolak. Aktifkan akses mikrofon di pengaturan browser atau ketik di kolom bawah.";
    }
    if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
      return "Mikrofon tidak ditemukan. Sambungkan mikrofon atau gunakan kolom ketik di bawah.";
    }
    if (err.name === "NotReadableError") {
      return "Mikrofon sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.";
    }
  }
  return err instanceof Error
    ? err.message
    : "Tidak dapat mengakses mikrofon. Coba periksa izin browser.";
}

export function useVoiceRecorder(
  options: UseVoiceRecorderOptions = {}
): UseVoiceRecorderResult {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    () =>
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined",
    () => false
  );

  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const autoStopRef = useRef(options.autoStopOnSilence ?? true);
  const onCompleteRef = useRef(options.onRecordingComplete);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef(0);
  const speechDetectedRef = useRef(false);
  const lastSpeechAtRef = useRef(0);
  const cancelledRef = useRef(false);

  useEffect(() => {
    autoStopRef.current = options.autoStopOnSilence ?? true;
  }, [options.autoStopOnSilence]);

  useEffect(() => {
    onCompleteRef.current = options.onRecordingComplete;
  }, [options.onRecordingComplete]);

  const cleanupResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setAudioLevel(0);
    setIsRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount.
        }
      }
      cleanupResources();
    };
  }, [cleanupResources]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        cleanupResources();
      }
    } else {
      cleanupResources();
    }
  }, [cleanupResources]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    stopRecording();
  }, [stopRecording]);

  const startRecording = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Browser ini belum mendukung perekaman mikrofon. Gunakan kolom ketik di bawah."
      );
      return;
    }

    setError(null);
    setDurationMs(0);
    cancelledRef.current = false;
    chunksRef.current = [];
    speechDetectedRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, {
            mimeType,
            audioBitsPerSecond: 24000,
          })
        : new MediaRecorder(stream, { audioBitsPerSecond: 24000 });

      mediaRecorderRef.current = recorder;
      startTimeRef.current = performance.now();
      lastSpeechAtRef.current = startTimeRef.current;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const elapsed = Math.round(performance.now() - startTimeRef.current);
        const wasCancelled = cancelledRef.current;
        const hadSpeech = speechDetectedRef.current;
        const recordedType = recorder.mimeType || mimeType || "audio/webm";
        const chunks = [...chunksRef.current];

        cleanupResources();

        if (wasCancelled || chunks.length === 0 || elapsed < MIN_RECORDING_MS) {
          return;
        }

        if (autoStopRef.current && !hadSpeech) {
          setError(
            "Suara tidak terdengar jelas. Dekatkan mikrofon lalu coba bicara lagi."
          );
          return;
        }

        const blob = new Blob(chunks, { type: recordedType });
        if (blob.size < 400) {
          setError("Rekaman terlalu singkat. Coba ucapkan satu kalimat utuh.");
          return;
        }

        try {
          const base64 = await blobToBase64(blob);
          onCompleteRef.current?.({
            base64,
            mimeType: recordedType.split(";")[0] || "audio/webm",
            durationMs: elapsed,
          });
        } catch (convErr) {
          setError(
            convErr instanceof Error
              ? convErr.message
              : "Gagal memproses rekaman suara."
          );
        }
      };

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.fftSize);

        const monitorLevel = () => {
          if (!mediaRecorderRef.current || recorder.state !== "recording") {
            return;
          }

          analyser.getByteTimeDomainData(dataArray);
          let sumSquares = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            const normalized = (dataArray[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
          const rms = Math.sqrt(sumSquares / dataArray.length);
          const scaledLevel = Math.min(1, rms * 6);
          setAudioLevel(scaledLevel);

          const now = performance.now();
          const elapsed = now - startTimeRef.current;
          setDurationMs(Math.round(elapsed));

          if (rms >= SPEECH_RMS_THRESHOLD) {
            speechDetectedRef.current = true;
            lastSpeechAtRef.current = now;
          }

          if (elapsed >= MAX_RECORDING_MS) {
            stopRecording();
            return;
          }

          if (
            autoStopRef.current &&
            speechDetectedRef.current &&
            now - lastSpeechAtRef.current >= SILENCE_AUTO_STOP_MS
          ) {
            stopRecording();
            return;
          }

          rafRef.current = requestAnimationFrame(monitorLevel);
        };

        rafRef.current = requestAnimationFrame(monitorLevel);
      }

      recorder.start(250);
      setIsRecording(true);
    } catch (err) {
      cleanupResources();
      setError(mapRecorderError(err));
    }
  }, [cleanupResources, stopRecording]);

  return {
    isRecording,
    isSupported,
    audioLevel,
    durationMs,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
