import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CloudUpload,
  ShoppingCart,
  Users,
  UtensilsCrossed,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { BusinessId, StylePreset, TabId, ThemeMode } from '../types/pos';
import { formatCurrency, getBusinessLabel } from '../utils/posHelpers';
import { BrandLogo } from '../components/BrandLogo';

interface HomeViewProps {
  business: BusinessId;
  isOnline: boolean;
  pendingSyncCount?: number;
  customLogoUrl?: string;
  brandDisplayName?: string;
  brandTagline?: string;
  stylePreset: StylePreset;
  themeMode: ThemeMode;
  customAccentColor?: string;
  salesToday: number;
  lowStockCount: number;
  totalReceivable: number;
  debtorsCount?: number;
  onOpenSyncQueue?: () => void;
  onNavigate: (
    tab: TabId,
    options?: { lowStockOnly?: boolean; customerFilter?: 'todos' | 'fiados' | 'top' }
  ) => void;
}

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Buenos días';
  if (h >= 12 && h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export const HomeView: React.FC<HomeViewProps> = ({
  business,
  isOnline,
  pendingSyncCount = 0,
  customLogoUrl,
  brandDisplayName,
  brandTagline,
  stylePreset,
  themeMode,
  customAccentColor,
  salesToday,
  lowStockCount,
  totalReceivable,
  debtorsCount = 0,
  onOpenSyncQueue,
  onNavigate,
}) => {
  const defaultTitle = getBusinessLabel(business);
  const cleanCustomName = (brandDisplayName || '').trim();
  const cleanCustomTagline = (brandTagline || '').trim();
  const subtitle =
    cleanCustomTagline ||
    (business === 'drinks'
      ? 'Barra · Micheladas · Palomas · Comandas'
      : 'Mostrador · Botanas · Dulces · Ventas rápidas');
  const branchTag = business === 'drinks' ? 'BAR' : 'POS';
  const greeting = getTimeGreeting();

  return (
    <section className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-between gap-7 sm:gap-8">
        {/* Signature NEXUS Emblem Stage */}
        <div className="my-auto flex flex-col items-center text-center">
          <div className="aurora-orb relative mb-5 flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
            <span
              aria-hidden="true"
              className="nexus-orbit-ring pointer-events-none absolute -inset-3 rounded-full"
            />
            <span
              aria-hidden="true"
              className="nexus-orbit-ring-inner pointer-events-none absolute inset-1.5 rounded-full"
            />
            <BrandLogo
              business={business}
              customLogoUrl={customLogoUrl}
              stylePreset={stylePreset}
              themeMode={themeMode}
              customAccentColor={customAccentColor}
              alt={cleanCustomName || defaultTitle}
              className="logo-float relative z-10 h-full w-full object-contain drop-shadow-[0_0_18px_var(--halo-a)]"
            />
          </div>

          <p className="text-[11px] font-semibold tracking-wide text-slate-400">
            {greeting}
            <span aria-hidden="true"> · </span>
            <span className="text-indigo-400">{defaultTitle}</span>
          </p>

          {cleanCustomName ? (
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.025em] text-white sm:text-4xl">
              {cleanCustomName}
            </h1>
          ) : (
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl">
              NEXUS <span className="text-indigo-400">{branchTag}</span>
            </h1>
          )}

          <p className="mt-1.5 max-w-md text-xs text-slate-400 sm:text-sm">{subtitle}</p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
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

        {/* 3 Cohesive Executive KPI Cards */}
        <div className="grid w-full grid-cols-3 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate('historial')}
            className="surface-card group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/90 p-3 text-left hover:-translate-y-0.5 hover:border-emerald-400/40 hover:bg-slate-900 sm:p-4"
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span className="truncate text-[11px] font-medium text-slate-400 sm:text-xs">
                Ventas Hoy
              </span>
              <ArrowUpRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-400 sm:block" />
            </div>
            <span className="mt-2 block truncate font-display text-sm font-bold tracking-tight text-emerald-400 tabular-nums sm:text-2xl">
              {formatCurrency(salesToday)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('inventario', { lowStockOnly: true })}
            className={`surface-card group flex flex-col justify-between rounded-2xl border p-3 text-left hover:-translate-y-0.5 sm:p-4 ${
              lowStockCount > 0
                ? 'border-rose-500/25 bg-slate-900/90 hover:border-rose-400/50'
                : 'border-white/[0.08] bg-slate-900/90 hover:border-slate-700'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span
                className={`flex min-w-0 items-center gap-1 truncate text-[11px] font-medium sm:text-xs ${
                  lowStockCount > 0 ? 'text-rose-400' : 'text-slate-400'
                }`}
              >
                <AlertTriangle className="h-3 w-3 shrink-0" />
                <span className="truncate">A Surtir</span>
              </span>
              <ArrowUpRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-rose-400 sm:block" />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span
                className={`font-display text-sm font-bold tracking-tight tabular-nums sm:text-2xl ${
                  lowStockCount > 0 ? 'text-rose-400' : 'text-slate-100'
                }`}
              >
                {lowStockCount}
              </span>
              <span className="hidden text-xs font-medium text-slate-400 sm:inline">
                {lowStockCount === 1 ? 'producto' : 'productos'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('clientes', { customerFilter: 'fiados' })}
            className="surface-card group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/90 p-3 text-left hover:-translate-y-0.5 hover:border-amber-400/40 hover:bg-slate-900 sm:p-4"
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span className="truncate text-[11px] font-medium text-slate-400 sm:text-xs">
                Por Cobrar
              </span>
              <ArrowUpRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-400 sm:block" />
            </div>
            <span className="mt-2 block truncate font-display text-sm font-bold tracking-tight text-amber-400 tabular-nums sm:text-2xl">
              {formatCurrency(totalReceivable)}
            </span>
          </button>
        </div>

        {/* Unified Architectural Command Deck */}
        <div
          className={`grid w-full gap-2.5 sm:gap-4 ${
            business === 'drinks' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('venta')}
            className="surface-card group flex min-h-[108px] flex-col justify-between rounded-2xl border border-indigo-500/35 bg-indigo-500/[0.08] p-3.5 text-left hover:-translate-y-0.5 hover:border-indigo-400/60 hover:bg-indigo-500/[0.12] sm:min-h-[118px] sm:p-4"
          >
            <div className="flex w-full items-start justify-between">
              <div className="btn-premium-indigo nexus-tile-icon flex h-9 w-9 items-center justify-center rounded-xl text-white transition-transform duration-150 group-hover:scale-105 sm:h-10 sm:w-10">
                <ShoppingCart className="h-4 w-4" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-indigo-400/75 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-300" />
            </div>
            <div className="mt-3">
              <span className="block font-display text-xs font-bold tracking-tight text-white sm:text-[15px]">
                Nueva venta
              </span>
              <span className="mt-0.5 hidden text-[11px] font-medium text-indigo-300/90 sm:block">
                Cobro y ticket
              </span>
            </div>
          </button>

          {business === 'drinks' && (
            <button
              type="button"
              onClick={() => onNavigate('kds')}
              className="surface-card group flex min-h-[108px] flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/90 p-3.5 text-left hover:-translate-y-0.5 hover:border-indigo-400/40 sm:min-h-[118px] sm:p-4"
            >
              <div className="flex w-full items-start justify-between">
                <div className="nexus-tile-icon flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-slate-800/80 text-indigo-400 transition-transform duration-150 group-hover:scale-105 sm:h-10 sm:w-10">
                  <UtensilsCrossed className="h-4 w-4" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-400" />
              </div>
              <div className="mt-3">
                <span className="block font-display text-xs font-bold tracking-tight text-slate-100 sm:text-[15px]">
                  Mesas
                </span>
                <span className="mt-0.5 hidden text-[11px] text-slate-400 sm:block">
                  Cuentas y comandas
                </span>
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('clientes', { customerFilter: 'fiados' })}
            className="surface-card group flex min-h-[108px] flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/90 p-3.5 text-left hover:-translate-y-0.5 hover:border-indigo-400/40 sm:min-h-[118px] sm:p-4"
          >
            <div className="flex w-full items-start justify-between">
              <div className="nexus-tile-icon flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-slate-800/80 text-indigo-400 transition-transform duration-150 group-hover:scale-105 sm:h-10 sm:w-10">
                <Users className="h-4 w-4" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-400" />
            </div>
            <div className="mt-3">
              <span className="block font-display text-xs font-bold tracking-tight text-slate-100 sm:text-[15px]">
                Clientes
              </span>
              <span className="mt-0.5 hidden text-[11px] text-slate-400 sm:block">
                {debtorsCount > 0 ? `${debtorsCount} por cobrar` : 'Directorio y abonos'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('utilidades')}
            className="surface-card group flex min-h-[108px] flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/90 p-3.5 text-left hover:-translate-y-0.5 hover:border-indigo-400/40 sm:min-h-[118px] sm:p-4"
          >
            <div className="flex w-full items-start justify-between">
              <div className="nexus-tile-icon flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-slate-800/80 text-indigo-400 transition-transform duration-150 group-hover:scale-105 sm:h-10 sm:w-10">
                <BarChart3 className="h-4 w-4" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-400" />
            </div>
            <div className="mt-3">
              <span className="block font-display text-xs font-bold tracking-tight text-slate-100 sm:text-[15px]">
                Finanzas
              </span>
              <span className="mt-0.5 hidden text-[11px] text-slate-400 sm:block">
                Utilidad y cortes
              </span>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
};
