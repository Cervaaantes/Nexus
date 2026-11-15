import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center justify-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-600 font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0 ${
          variant === 'full' ? 'min-h-[44px] px-4 py-2.5 text-xs' : 'min-h-[40px] px-3 py-2 text-xs'
        }`}
      >
        <Download className="h-4 w-4" />
        <span>Instalar App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 ${
          variant === 'full' ? 'min-h-[44px] px-4 py-2.5 text-xs' : 'min-h-[40px] px-3 py-2 text-xs'
        }`}
      >
        <Smartphone className="h-3.5 w-3.5 text-indigo-400" />
        <span>{isIOS ? 'Instalar iOS' : 'App Offline'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold text-white">Instalar en Pantalla</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2 text-sm text-slate-300">
                <li>1. Toca el botón Compartir en Safari.</li>
                <li>2. Selecciona Agregar a pantalla de inicio.</li>
                <li>3. Ábrela desde tu pantalla para operar sin internet.</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-slate-300">
                <li>1. Abre el menú de Chrome (tres puntos arriba a la derecha).</li>
                <li>2. Toca Instalar aplicación o Agregar a pantalla principal.</li>
                <li>3. Así abrirá a pantalla completa incluso sin conexión.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="min-h-[44px] w-full rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
