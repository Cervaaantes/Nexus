import React, { useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { sha256Hex } from '../utils/posHelpers';

interface PinModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  expectedHash: string;
  mode?: 'verify' | 'create';
  onSuccess: (enteredPin: string, hash: string) => void;
  onCancel: () => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  open,
  title = 'Autorización NIP',
  subtitle = 'Ingresa tu NIP de 4 dígitos',
  expectedHash,
  mode = 'verify',
  onSuccess,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPin('');
      setConfirmPin('');
      setStep('enter');
      setError('');
      setBusy(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const activeVal = step === 'enter' ? pin : confirmPin;

  const submitPin = async (code: string) => {
    setBusy(true);
    try {
      if (mode === 'create') {
        if (step === 'enter') {
          setStep('confirm');
          setConfirmPin('');
          setError('');
        } else {
          if (code !== pin) {
            setError('Los NIPs no coinciden. Intenta de nuevo.');
            setConfirmPin('');
            setStep('enter');
            setPin('');
          } else {
            const hash = await sha256Hex(code);
            onSuccess(code, hash);
          }
        }
      } else {
        const hash = await sha256Hex(code);
        if (hash === expectedHash) {
          onSuccess(code, hash);
        } else {
          setError('NIP incorrecto');
          setPin('');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (busy) return;
    setError('');
    if (activeVal.length >= 4) return;
    const next = activeVal + digit;
    if (step === 'enter') setPin(next);
    else setConfirmPin(next);

    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleBackspace = () => {
    if (busy) return;
    setError('');
    if (step === 'enter') setPin((p) => p.slice(0, -1));
    else setConfirmPin((p) => p.slice(0, -1));
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xs space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
              {mode === 'create' ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-white">{title}</h3>
              <p className="text-xs text-slate-400">
                {mode === 'create' && step === 'confirm' ? 'Confirma tu NIP de 4 dígitos' : subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-center gap-3 py-1">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < activeVal.length;
            return (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border text-lg font-bold transition-colors ${
                  filled
                    ? 'border-indigo-500 bg-indigo-600/20 text-white'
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
            onClick={onCancel}
            className="flex h-13 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            Cancelar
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
      </div>
    </div>
  );
};
