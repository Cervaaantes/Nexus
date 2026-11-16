import React from 'react';
import { KeyRound, Shield, X } from 'lucide-react';
import type { BusinessId, ProtectedAction, SecurityConfig } from '../types/pos';
import { getBusinessLabel } from '../utils/posHelpers';

interface PinSettingsModalProps {
  open: boolean;
  business: BusinessId;
  config: SecurityConfig;
  onClose: () => void;
  onSaveConfig: (next: SecurityConfig) => Promise<void>;
  onRequestSetPin: () => void;
}

const ACTION_LABELS: Array<{ key: ProtectedAction; label: string }> = [
  { key: 'refunds', label: 'Devolver / cancelar tickets' },
  { key: 'mermas', label: 'Registrar mermas' },
  { key: 'manualStock', label: 'Ajustar inventario físico' },
  { key: 'editEntries', label: 'Editar entradas de lote' },
  { key: 'expenses', label: 'Registrar o borrar gastos' },
  { key: 'dbConfig', label: 'Configuración de base de datos' },
];

export const PinSettingsModal: React.FC<PinSettingsModalProps> = ({
  open,
  business,
  config,
  onClose,
  onSaveConfig,
  onRequestSetPin,
}) => {
  if (!open) return null;

  const hasPin = Boolean(config.pinHash);

  const toggleEnabled = () => {
    if (!hasPin && !config.pinEnabled) {
      onRequestSetPin();
      return;
    }
    void onSaveConfig({ ...config, pinEnabled: !config.pinEnabled });
  };

  const toggleAction = (key: ProtectedAction) => {
    void onSaveConfig({
      ...config,
      protectedActions: {
        ...config.protectedActions,
        [key]: !config.protectedActions[key],
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-white">Seguridad NIP</h3>
              <p className="text-xs text-slate-400">{getBusinessLabel(business)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
          <div>
            <p className="text-sm font-semibold text-white">Protección por NIP</p>
            <p className="text-xs text-slate-400">
              {hasPin ? 'NIP configurado de 4 dígitos' : 'Sin NIP configurado'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleEnabled}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-bold transition-colors ${
              config.pinEnabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {config.pinEnabled ? 'Activo' : 'Activar'}
          </button>
        </div>

        {business === 'drinks' && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-500/25 bg-cyan-950/20 p-3.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Pedir NIP para entrar al Bar</p>
              <p className="text-[11px] text-slate-400">
                Otros celulares abrirán en Nexus POS y pedirán NIP para ver Nexus Bar
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!hasPin && !config.lockBarAccess) {
                  onRequestSetPin();
                  return;
                }
                const nextLocked = !config.lockBarAccess;
                void onSaveConfig({
                  ...config,
                  pinEnabled: nextLocked ? true : config.pinEnabled,
                  lockBarAccess: nextLocked,
                });
              }}
              className={`min-h-[40px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                config.lockBarAccess && config.pinEnabled
                  ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                  : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {config.lockBarAccess && config.pinEnabled ? 'Bloqueado' : 'Activar'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onRequestSetPin}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-indigo-500/30 bg-indigo-600/15 text-xs font-bold text-indigo-300 transition-colors hover:bg-indigo-600 hover:text-white"
        >
          <KeyRound className="h-4 w-4" />
          <span>{hasPin ? 'Cambiar NIP de 4 dígitos' : 'Crear NIP de 4 dígitos'}</span>
        </button>

        <div className="space-y-2 border-t border-slate-800 pt-3">
          <p className="text-xs font-semibold text-slate-400">Acciones protegidas</p>
          <div className="space-y-1.5">
            {ACTION_LABELS.map((item) => (
              <label
                key={item.key}
                className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-slate-200 hover:border-slate-700"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(config.protectedActions[item.key])}
                  onChange={() => toggleAction(item.key)}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-indigo-600"
                />
              </label>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-xl bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};
