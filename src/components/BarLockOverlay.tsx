import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, Delete, Lock, ShieldCheck } from 'lucide-react';
import { sha256Hex } from '../utils/posHelpers';

interface BarLockOverlayProps {
  open: boolean;
  expectedHash: string;
  sessionMinutes?: number;
  onUnlock: () => void;
  onSwitchToPos: () => void;
}

export const BarLockOverlay: React.FC<BarLockOverlayProps> = ({
  open,
  expectedHash,
  sessionMinutes = 20,
  onUnlock,
  onSwitchToPos,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPin('');
      setError('');
      setBusy(false);
    }
  }, [open]);

  const submitPin = async (code: string) => {
    setBusy(true);
    try {
      const hash = await sha256Hex(code);
      if (hash === expectedHash) {
        setPin('');
        setError('');
        onUnlock();
      } else {
        setError('NIP incorrecto. Intenta de nuevo.');
        setPin('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (busy || pin.length >= 4) return;
    setError('');
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleBackspace = () => {
    if (busy) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="fixed inset-0 z-[85] flex flex-col items-center justify-center bg-slate-950 px-4 py-6"
      data-no-ptr="true"
    >
      <div className="w-full max-w-xs space-y-5 rounded-3xl border border-cyan-500/25 bg-slate-900/95 p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300 shadow-[0_0_24px_-6px_rgba(34,211,238,0.5)]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-extrabold tracking-tight text-white">
            Nexus Bar Protegido
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Sesión activa de {sessionMinutes} min por inactividad</span>
          </p>
        </div>

        <div className="flex justify-center gap-3 py-1">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border text-lg font-bold transition-colors ${
                  filled
                    ? 'border-cyan-400 bg-cyan-500/20 text-white'
                    : 'border-slate-800 bg-slate-950 text-slate-600'
                }`}
              >
                {filled ? '•' : ''}
              </div>
            );
          })}
        </div>

        {error && (
          <p className="text-center text-xs font-semibold text-rose-400">{error}</p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="flex h-13 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 font-mono text-lg font-bold text-white transition-transform active:scale-95 hover:border-slate-700 hover:bg-slate-800"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
            }}
            className="flex h-13 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            Limpiar
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="flex h-13 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 font-mono text-lg font-bold text-white transition-transform active:scale-95 hover:border-slate-700 hover:bg-slate-800"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Borrar dígito"
            className="flex h-13 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onSwitchToPos}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-950/90 text-xs font-bold text-slate-300 transition-colors hover:border-indigo-500/40 hover:bg-slate-800 hover:text-white"
        >
          <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-400" />
          <span>Entrar a Nexus POS (sin NIP)</span>
        </button>
      </div>
    </div>
  );
};
