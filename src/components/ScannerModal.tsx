import React, { useEffect, useRef, useState } from 'react';
import { Camera, Flashlight, X } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';

interface ScannerModalProps {
  open: boolean;
  onScan: (code: string) => void;
  onClose: () => void;
}

export const ScannerModal: React.FC<ScannerModalProps> = ({ open, onScan, onClose }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    const regionId = 'nexus-qr-reader';
    const qr = new Html5Qrcode(regionId);
    scannerRef.current = qr;

    qr.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        if (!active) return;
        onScan(decodedText);
        onClose();
      },
      () => {
        // Ignore scan frame misses
      }
    ).catch(() => {
      if (active) setError('No se pudo iniciar la cámara. Verifica permisos.');
    });

    return () => {
      active = false;
      setTorchOn(false);
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
      scannerRef.current = null;
    };
  }, [open, onScan, onClose]);

  if (!open) return null;

  const toggleFlash = async () => {
    const qr = scannerRef.current;
    if (!qr || !qr.isScanning) return;
    try {
      const caps = qr.getRunningTrackCapabilities() as MediaTrackCapabilities & { torch?: boolean };
      if (caps?.torch) {
        const next = !torchOn;
        await qr.applyVideoConstraints({
          advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
        });
        setTorchOn(next);
      } else {
        setError('Este dispositivo no soporta linterna en cámara.');
      }
    } catch {
      setError('No se pudo activar la linterna.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 text-center">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-indigo-400">
            <Camera className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-white">Escáner</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          id="nexus-qr-reader"
          className="min-h-[220px] overflow-hidden rounded-2xl border border-slate-800 bg-black"
        />

        {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleFlash}
            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors ${
              torchOn
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-amber-500/30 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            <Flashlight className="h-4 w-4" />
            <span>Flash</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
