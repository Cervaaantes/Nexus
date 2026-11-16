import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Flashlight,
  Repeat,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { formatCurrency } from '../utils/posHelpers';

export interface ScanFeedbackResult {
  found: boolean;
  code: string;
  productName?: string;
  price?: number;
}

interface ScannedLogEntry {
  key: string;
  label: string;
  price?: number;
  count: number;
  found: boolean;
}

interface ScannerModalProps {
  open: boolean;
  cartCount?: number;
  cartTotal?: number;
  onScan: (code: string) => ScanFeedbackResult | void;
  onClose: () => void;
}

function playScanTone(success: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'triangle';
    osc.frequency.value = success ? 960 : 300;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    const duration = success ? 0.075 : 0.11;
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 220);
  } catch {
    // ignore Web Audio restrictions
  }
}

export const ScannerModal: React.FC<ScannerModalProps> = ({
  open,
  cartCount = 0,
  cartTotal = 0,
  onScan,
  onClose,
}) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  const [continuousMode, setContinuousMode] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const continuousRef = useRef(continuousMode);
  const soundRef = useRef(soundEnabled);

  const lastScanByCodeRef = useRef<Record<string, number>>({});
  const lastAnyScanAtRef = useRef(0);

  const [torchOn, setTorchOn] = useState(false);
  const [error, setError] = useState('');
  const [lastFeedback, setLastFeedback] = useState<ScanFeedbackResult | null>(null);
  const [sessionScans, setSessionScans] = useState<ScannedLogEntry[]>([]);

  onScanRef.current = onScan;
  onCloseRef.current = onClose;
  continuousRef.current = continuousMode;
  soundRef.current = soundEnabled;

  useEffect(() => {
    if (!open) return;
    let active = true;
    setError('');
    setLastFeedback(null);
    setSessionScans([]);
    lastScanByCodeRef.current = {};
    lastAnyScanAtRef.current = 0;

    const regionId = 'nexus-qr-reader';
    const qr = new Html5Qrcode(regionId);
    scannerRef.current = qr;

    qr.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        if (!active) return;
        const cleanCode = decodedText.trim();
        if (!cleanCode) return;

        const now = Date.now();
        const lastSame = lastScanByCodeRef.current[cleanCode] || 0;
        // Cooldown prevents duplicate reads while holding barcode in frame
        if (now - lastSame < 1600 || now - lastAnyScanAtRef.current < 550) {
          return;
        }
        lastScanByCodeRef.current[cleanCode] = now;
        lastAnyScanAtRef.current = now;

        const result = onScanRef.current(cleanCode);
        const feedback: ScanFeedbackResult = result || {
          found: true,
          code: cleanCode,
        };
        setLastFeedback(feedback);

        if (soundRef.current) {
          playScanTone(feedback.found);
        }

        setSessionScans((prev) => {
          const entryKey = feedback.found ? feedback.productName || cleanCode : cleanCode;
          const idx = prev.findIndex((item) => item.key === entryKey && item.found === feedback.found);
          if (idx >= 0) {
            const next = [...prev];
            const updated = { ...next[idx], count: next[idx].count + 1 };
            next.splice(idx, 1);
            return [updated, ...next].slice(0, 6);
          }
          return [
            {
              key: entryKey,
              label: feedback.found ? feedback.productName || cleanCode : `No encontrado: ${cleanCode}`,
              price: feedback.price,
              count: 1,
              found: feedback.found,
            },
            ...prev,
          ].slice(0, 6);
        });

        if (!continuousRef.current) {
          onCloseRef.current();
        }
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
  }, [open]);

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

  const sessionCount = sessionScans
    .filter((s) => s.found)
    .reduce((acc, s) => acc + s.count, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-3.5 rounded-3xl border border-slate-800 bg-slate-900 p-5 text-center shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-indigo-400">
            <Camera className="h-4 w-4 shrink-0" />
            <h3 className="font-display text-sm font-bold text-white">Escáner</h3>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setContinuousMode((v) => !v)}
              title={
                continuousMode
                  ? 'Modo continuo activo: escanea varios productos sin cerrar'
                  : 'Modo único: se cierra tras escanear un producto'
              }
              className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-colors ${
                continuousMode
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              <Repeat className="h-3 w-3" />
              <span>{continuousMode ? 'Continuo' : '1 solo'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}
              aria-label={soundEnabled ? 'Silenciar sonido de escáner' : 'Activar sonido de escáner'}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-slate-500" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar escáner"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Camera Viewport */}
        <div
          id="nexus-qr-reader"
          className="min-h-[210px] overflow-hidden rounded-2xl border border-slate-800 bg-black"
        />

        {/* Last Scan Feedback Banner */}
        {lastFeedback ? (
          <div
            className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-xs ${
              lastFeedback.found
                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-500/35 bg-amber-500/15 text-amber-200'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              {lastFeedback.found && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
              <span className="truncate font-bold">
                {lastFeedback.found
                  ? lastFeedback.productName || lastFeedback.code
                  : `Sin coincidencia: ${lastFeedback.code}`}
              </span>
            </div>
            {lastFeedback.found && lastFeedback.price !== undefined && (
              <span className="shrink-0 font-mono font-bold text-emerald-300 tabular-nums">
                {formatCurrency(lastFeedback.price)}
              </span>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            {continuousMode
              ? 'Apunta al código de barras para sumar productos al carrito sin cerrar.'
              : 'Apunta al código de barras del producto.'}
          </p>
        )}

        {/* Recent Session Scans + Live Ticket Summary */}
        {continuousMode && (sessionScans.length > 0 || cartCount > 0) && (
          <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/90 p-2.5 text-left">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-300">
                <ShoppingBag className="h-3 w-3 text-indigo-400" />
                <span>
                  Ticket actual: <strong className="text-white">{cartCount}</strong>{' '}
                  {cartCount === 1 ? 'art.' : 'arts.'}
                </span>
              </span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                {formatCurrency(cartTotal)}
              </span>
            </div>

            {sessionScans.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {sessionScans.map((entry) => (
                  <span
                    key={`${entry.found}-${entry.key}`}
                    className={`inline-flex max-w-full items-center gap-1 truncate rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${
                      entry.found
                        ? 'border-indigo-500/30 bg-indigo-500/15 text-indigo-200'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    {entry.found && (
                      <span className="font-mono font-bold text-emerald-400">{entry.count}x</span>
                    )}
                    <span className="truncate">{entry.label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

        {/* Actions */}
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
            className={`min-h-[44px] flex-1 rounded-xl text-xs font-bold transition-colors ${
              sessionCount > 0
                ? 'btn-premium-emerald text-white'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {sessionCount > 0 ? `Listo (${sessionCount})` : 'Cerrar'}
          </button>
        </div>
      </div>
    </div>
  );
};
