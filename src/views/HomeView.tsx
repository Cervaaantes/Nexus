import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CloudUpload,
  ShoppingCart,
  Users,
  UtensilsCrossed,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { BusinessId, TabId } from '../types/pos';
import { formatCurrency, getBusinessLabel } from '../utils/posHelpers';

interface HomeViewProps {
  business: BusinessId;
  isOnline: boolean;
  pendingSyncCount?: number;
  logoSrc: string;
  salesToday: number;
  lowStockCount: number;
  totalReceivable: number;
  onOpenSyncQueue?: () => void;
  onNavigate: (
    tab: TabId,
    options?: { lowStockOnly?: boolean; customerFilter?: 'todos' | 'fiados' | 'top' }
  ) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  business,
  isOnline,
  pendingSyncCount = 0,
  logoSrc,
  salesToday,
  lowStockCount,
  totalReceivable,
  onOpenSyncQueue,
  onNavigate,
}) => {
  const bizTitle = getBusinessLabel(business);

  return (
    <section className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-between gap-8">
        {/* Clean Iconic Hero Brand Emblem */}
        <div className="my-auto flex flex-col items-center text-center">
          <div className="aurora-orb relative mb-5 flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
            <img
              src={logoSrc}
              alt={bizTitle}
              referrerPolicy="no-referrer"
              className={`logo-float relative z-10 h-full w-full object-contain ${
                business === 'drinks'
                  ? 'drop-shadow-[0_0_20px_rgba(34,211,238,0.58)]'
                  : 'drop-shadow-[0_0_20px_rgba(129,140,248,0.58)]'
              }`}
            />
          </div>

          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {bizTitle}
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            {business === 'drinks'
              ? 'Barra · Micheladas · Palomas · Comandas'
              : 'Mostrador · Botanas · Dulces · Ventas rápidas'}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                isOnline ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{isOnline ? 'En línea · Sincronizado' : 'Sin internet · Modo local'}</span>
            </span>
            {pendingSyncCount > 0 && (
              <button
                type="button"
                onClick={onOpenSyncQueue}
                className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 transition-colors hover:bg-amber-500/25"
              >
                <CloudUpload className="h-3 w-3" />
                <span>{pendingSyncCount} en cola</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Clean KPI Summary Cards */}
        <div className="grid w-full grid-cols-3 gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate('historial')}
            className="surface-card flex flex-col items-center justify-center rounded-2xl border border-emerald-500/20 bg-slate-900/90 p-2.5 text-center transition-all hover:-translate-y-0.5 hover:border-emerald-400/40 hover:bg-slate-800/80 sm:p-4"
          >
            <span className="text-[10px] font-semibold text-slate-400 sm:text-[11px]">Ventas Hoy</span>
            <span className="mt-1 truncate font-mono text-xs font-bold text-emerald-400 tabular-nums sm:text-xl">
              {formatCurrency(salesToday)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('inventario', { lowStockOnly: true })}
            className={`surface-card flex flex-col items-center justify-center rounded-2xl border p-2.5 text-center transition-all hover:-translate-y-0.5 sm:p-4 ${
              lowStockCount > 0
                ? 'border-rose-500/35 bg-rose-950/20 hover:border-rose-400/60'
                : 'border-white/[0.07] bg-slate-900/90 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center justify-center gap-1 text-[10px] font-semibold text-rose-400 sm:text-[11px]">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>A Surtir</span>
            </span>
            <span className="mt-1 font-mono text-xs font-bold text-rose-400 tabular-nums sm:text-xl">
              {lowStockCount} prod
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('clientes', { customerFilter: 'fiados' })}
            className="surface-card flex flex-col items-center justify-center rounded-2xl border border-amber-500/20 bg-slate-900/90 p-2.5 text-center transition-all hover:-translate-y-0.5 hover:border-amber-400/40 hover:bg-slate-800/80 sm:p-4"
          >
            <span className="text-[10px] font-semibold text-slate-400 sm:text-[11px]">Por Cobrar</span>
            <span className="mt-1 truncate font-mono text-xs font-bold text-amber-400 tabular-nums sm:text-xl">
              {formatCurrency(totalReceivable)}
            </span>
          </button>
        </div>

        {/* Clean Quick Navigation Grid */}
        <div
          className={`grid w-full gap-3 ${
            business === 'drinks' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('venta')}
            className="surface-card flex min-h-[104px] flex-col items-center justify-center gap-2.5 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-indigo-400/45 hover:bg-slate-800/75"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-400/25 bg-indigo-500/15 text-indigo-300 shadow-[0_0_18px_-4px_rgba(99,102,241,0.5)]">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-100">Venta</span>
          </button>

          {business === 'drinks' && (
            <button
              type="button"
              onClick={() => onNavigate('kds')}
              className="surface-card flex min-h-[104px] flex-col items-center justify-center gap-2.5 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-emerald-400/45 hover:bg-slate-800/75"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-500/15 text-emerald-300 shadow-[0_0_18px_-4px_rgba(16,185,129,0.5)]">
                <UtensilsCrossed className="h-5 w-5" />
              </div>
              <span className="text-xs font-bold text-slate-100">Mesas y Comandas</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('clientes', { customerFilter: 'fiados' })}
            className="surface-card flex min-h-[104px] flex-col items-center justify-center gap-2.5 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-amber-400/45 hover:bg-slate-800/75"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-500/15 text-amber-300 shadow-[0_0_18px_-4px_rgba(245,158,11,0.5)]">
              <Users className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-100">Clientes</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('utilidades')}
            className="surface-card flex min-h-[104px] flex-col items-center justify-center gap-2.5 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-rose-400/45 hover:bg-slate-800/75"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-rose-400/25 bg-rose-500/15 text-rose-300 shadow-[0_0_18px_-4px_rgba(244,63,94,0.5)]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <span className="text-xs font-bold text-slate-100">Finanzas</span>
          </button>
        </div>
      </div>
    </section>
  );
};
