import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

export type VoiceInputMode = 'speech' | 'audio' | 'none';

export interface UseVoiceInputOptions {
  lang?: string;
  onFinalTranscript?: (transcript: string) => void;
  onAudioCaptured?: (audioBlob: Blob) => void;
}

export interface UseVoiceInputReturn {
  isSupported: boolean;
  mode: VoiceInputMode;
  isListening: boolean;
  interimTranscript: string;
  error: string | null;
  start: () => Promise<void>;
  stop: () => void;
  clearError: () => void;
}

function detectVoiceMode(): VoiceInputMode {
  if (typeof window === 'undefined') return 'none';
  if (window.SpeechRecognition || window.webkitSpeechRecognition) {
    return 'speech';
  }
  if (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  ) {
    return 'audio';
  }
  return 'none';
}

function friendlySpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permissão do microfone negada. Libere o microfone no navegador para ditar comandos.';
    case 'no-speech':
      return 'Não captei nenhuma fala. Toque no microfone e tente novamente.';
    case 'audio-capture':
      return 'Nenhum microfone encontrado neste aparelho.';
    case 'network':
      return 'Falha de rede no reconhecimento de voz. Tente novamente.';
    default:
      return 'Não foi possível ouvir agora. Tente novamente ou digite o comando.';
  }
}

export function useVoiceInput({
  lang = 'pt-BR',
  onFinalTranscript,
  onAudioCaptured,
}: UseVoiceInputOptions = {}): UseVoiceInputReturn {
  const mode = detectVoiceMode();
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const finalBufferRef = useRef('');

  const onFinalRef = useRef(onFinalTranscript);
  const onAudioRef = useRef(onAudioCaptured);
  onFinalRef.current = onFinalTranscript;
  onAudioRef.current = onAudioCaptured;

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // já parado
      }
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        stopTracks();
      }
    }
    setIsListening(false);
  }, [stopTracks]);

  const start = useCallback(async () => {
    setError(null);
    setInterimTranscript('');
    finalBufferRef.current = '';

    if (mode === 'none') {
      setError('Este navegador não oferece suporte a microfone. Você pode digitar o comando.');
      return;
    }

    if (mode === 'speech') {
      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Ctor) {
        setError('Reconhecimento de voz indisponível.');
        return;
      }

      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }

      const recognition = new Ctor();
      recognition.lang = lang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalText += piece;
          } else {
            interim += piece;
          }
        }
        if (finalText) {
          finalBufferRef.current = `${finalBufferRef.current} ${finalText}`.trim();
        }
        setInterimTranscript(`${finalBufferRef.current} ${interim}`.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === 'aborted') return;
        setError(friendlySpeechError(event.error));
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        const transcript = finalBufferRef.current.trim();
        finalBufferRef.current = '';
        setInterimTranscript('');
        if (transcript) {
          onFinalRef.current?.(transcript);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setError('Não foi possível iniciar o microfone. Tente novamente.');
        setIsListening(false);
      }
      return;
    }

    // Fallback MediaRecorder (ex: Safari iOS / Firefox sem Web Speech API)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        setIsListening(false);
        stopTracks();
        const type = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        recorderRef.current = null;
        if (blob.size > 0) {
          onAudioRef.current?.(blob);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
    } catch {
      stopTracks();
      setError('Permissão do microfone negada ou indisponível neste aparelho.');
      setIsListening(false);
    }
  }, [lang, mode, stopTracks]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopTracks();
    };
  }, [stopTracks]);

  return {
    isSupported: mode !== 'none',
    mode,
    isListening,
    interimTranscript,
    error,
    start,
    stop,
    clearError: () => setError(null),
  };
}
