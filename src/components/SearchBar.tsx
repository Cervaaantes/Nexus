import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Search, X } from 'lucide-react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
  length: number;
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
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

interface SearchBarProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit?: (val: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  inputId?: string;
  voiceEnabled?: boolean;
  onVoiceError?: (message: string) => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  onSubmit,
  placeholder = 'Buscar...',
  className = '',
  autoFocus = false,
  inputId,
  voiceEnabled = false,
  onVoiceError,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onChangeRef = useRef(onChange);
  const onVoiceErrorRef = useRef(onVoiceError);
  const [listening, setListening] = useState(false);

  onChangeRef.current = onChange;
  onVoiceErrorRef.current = onVoiceError;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSubmit) {
      onSubmit(value);
    }
    inputRef.current?.blur();
  };

  const toggleVoiceSearch = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const win = window as unknown as WindowWithSpeech;
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      onVoiceErrorRef.current?.('Tu navegador no soporta búsqueda por voz.');
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = 'es-MX';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setListening(true);
      };

      rec.onresult = (event) => {
        let fullTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res?.[0]?.transcript) {
            fullTranscript += res[0].transcript;
          }
        }
        const cleaned = fullTranscript.replace(/[.,;!?]+$/g, '').trim();
        onChangeRef.current(cleaned);
      };

      rec.onerror = (ev) => {
        setListening(false);
        recognitionRef.current = null;
        if (ev.error === 'aborted') return;
        const msg =
          ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
            ? 'Permiso de micrófono denegado.'
            : ev.error === 'no-speech'
              ? 'No se detectó voz. Intenta de nuevo.'
              : ev.error === 'network'
                ? 'Se requiere conexión para reconocimiento de voz.'
                : 'No se pudo completar la búsqueda por voz.';
        onVoiceErrorRef.current?.(msg);
      };

      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      onVoiceErrorRef.current?.('No se pudo iniciar el micrófono.');
    }
  };

  const rightPadClass =
    voiceEnabled && value ? 'pr-20' : voiceEnabled || value ? 'pr-11' : 'pr-4';

  return (
    <form onSubmit={handleFormSubmit} className={`relative flex items-center ${className}`}>
      <button
        type="submit"
        title="Buscar"
        aria-label="Buscar"
        className="absolute left-1.5 z-10 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <Search className="h-4 w-4" />
      </button>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={listening ? 'Escuchando producto...' : placeholder}
        enterKeyHint="search"
        className={`h-10 w-full rounded-xl border bg-slate-900/95 pl-11 sm:h-11 ${rightPadClass} text-sm text-slate-100 placeholder:text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors focus:outline-none ${
          listening
            ? 'border-rose-500/70 ring-2 ring-rose-500/20'
            : 'border-white/[0.08] focus:border-indigo-500'
        }`}
      />
      {(value || voiceEnabled) && (
        <div className="absolute right-1.5 z-10 flex items-center gap-0.5">
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                inputRef.current?.focus();
              }}
              title="Limpiar búsqueda"
              aria-label="Limpiar búsqueda"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          {voiceEnabled && (
            <button
              type="button"
              onClick={toggleVoiceSearch}
              title={listening ? 'Detener dictado' : 'Buscar por voz'}
              aria-label={listening ? 'Detener dictado por voz' : 'Buscar por voz'}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
                listening
                  ? 'animate-pulse bg-rose-500/20 text-rose-400 ring-1 ring-rose-400/50'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-indigo-400'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}
        </div>
      )}
    </form>
  );
};
