import React from 'react';
import {
  CheckCircle2,
  Clock,
  CloudUpload,
  Eye,
  RefreshCw,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { BusinessId, Sale } from '../types/pos';
import {
  formatCurrency,
  getBusinessLabel,
  getFormattedTicketCode,
} from '../utils/posHelpers';

interface SyncQueueModalProps {
  open: boolean;
  business: BusinessId;
  isOnline: boolean;
  pendingSales: Sale[];
  syncingNow: boolean;
  onClose: () => void;
  onRetrySync: () => Promise<void>;
  onOpenSaleDetail: (saleId: string) => void;
}

export const SyncQueueModal: React.FC<SyncQueueModalProps> = ({
  open,
  business,
  isOnline,
  pendingSales,
  syncingNow,
  onClose,
  onRetrySync,
  onOpenSaleDetail,
}) => {
  if (!open) return null;

  const totalPendingAmount = pendingSales.reduce((acc, s) => acc + (s.total || 0), 0);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                pendingSales.length > 0
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              <CloudUpload className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Cola de Pendientes
              </h3>
              <p className="text-[11px] text-slate-400">
                {getBusinessLabel(business)} · Sincronización con la nube
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar cola de sincronización"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status Summary Banner */}
        <div
          className={`flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
            pendingSales.length > 0
              ? 'border-amber-500/35 bg-amber-950/20'
              : isOnline
                ? 'border-emerald-500/30 bg-emerald-950/15'
                : 'border-slate-700 bg-slate-950/80'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              {isOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Conexión a internet detectada</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                  <span className="text-amber-300">Sin conexión a internet</span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-300">
              {pendingSales.length > 0 ? (
                <>
                  <span className="font-bold text-amber-300">
                    {pendingSales.length}{' '}
                    {pendingSales.length === 1 ? 'venta esperando' : 'ventas esperando'}
                  </span>{' '}
                  subirse ·{' '}
                  <span className="font-mono font-bold text-white tabular-nums">
                    {formatCurrency(totalPendingAmount)}
                  </span>
                </>
              ) : (
                'Todas las ventas locales están respaldadas en la nube.'
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={syncingNow}
            onClick={() => void onRetrySync()}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
            <span>{syncingNow ? 'Verificando...' : 'Sincronizar ahora'}</span>
          </button>
        </div>

        {/* Pending Sales List or Empty State */}
        <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
          {pendingSales.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-800 py-10 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400/80" />
              <p className="text-sm font-bold text-white">¡Todo sincronizado!</p>
              <p className="max-w-xs text-xs text-slate-400">
                No hay ventas pendientes en la cola local esperando conexión.
              </p>
            </div>
          ) : (
            pendingSales.map((s) => {
              const dt = new Date(s.fecha);
              const itemsCount = (s.items || []).reduce((acc, it) => acc + (it.qty || 1), 0);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSaleDetail(s.id);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-slate-950/90 p-3 text-left transition-colors hover:border-amber-400/50 hover:bg-slate-800/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-indigo-400">
                        {getFormattedTicketCode(s)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        <Clock className="h-2.5 w-2.5" />
                        <span>{isOnline ? 'Subiendo...' : 'Esperando internet'}</span>
                      </span>
                    </div>
                    <p className="truncate text-sm font-semibold text-white">
                      {s.cliente || 'Cliente General'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {dt.toLocaleDateString('es-MX')}{' '}
                      {dt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })} ·{' '}
                      {s.metodo} · {itemsCount} {itemsCount === 1 ? 'art.' : 'arts.'}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                      {formatCurrency(s.total)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-300">
                      <Eye className="h-3 w-3" />
                      <span>Ver ticket</span>
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <p className="text-[11px] text-slate-500">
            Las ventas guardadas localmente se suben automáticamente al detectar internet.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] shrink-0 rounded-xl bg-slate-800 px-4 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
