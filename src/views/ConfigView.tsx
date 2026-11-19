import React, { useEffect, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Image as ImageIcon,
  Lock,
  Moon,
  Palette,
  Printer,
  QrCode,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  BusinessId,
  ConfigSubTab,
  SecurityConfig,
  StylePreset,
  ThemeMode,
} from '../types/pos';
import { getBusinessLabel } from '../utils/posHelpers';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface ConfigViewProps {
  business: BusinessId;
  activeSubTab: ConfigSubTab;
  onChangeSubTab: (sub: ConfigSubTab) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  stylePreset: StylePreset;
  onChangeStylePreset: (preset: StylePreset) => void;
  haloEnabled: boolean;
  onToggleHalo: (enabled: boolean) => void;
  logoSrc: string;
  hasCustomLogo: boolean;
  securityConfig: SecurityConfig;
  firebaseProjectId: string;
  deviceDefaultBusiness: BusinessId;
  barAccessLocked: boolean;
  onChangeDeviceDefaultBusiness: (biz: BusinessId) => void;
  onToggleBarAccessLock: () => void;
  onOpenLogoModal: () => void;
  onOpenQrMenu: () => void;
  onOpenPinSettings: () => void;
  onOpenDbConfig: () => void;
  onExportBackupJson: () => void;
  onSaveTicketSettings: (params: {
    ticketSubtitle: string;
    ticketFooter: string;
    receiptWidth: '58mm' | '80mm';
  }) => Promise<void>;
}

const STYLE_OPTIONS: Array<{
  id: StylePreset;
  name: string;
  desc: string;
  swatch: string;
  secondarySwatch: string;
}> = [
  {
    id: 'nexus',
    name: 'Nexus Índigo',
    desc: 'Clásico eléctrico y esmeralda',
    swatch: '#6366f1',
    secondarySwatch: '#10b981',
  },
  {
    id: 'esmeralda',
    name: 'Esmeralda Pro',
    desc: 'Fresco y limpio de alto contraste',
    swatch: '#10b981',
    secondarySwatch: '#14b8a6',
  },
  {
    id: 'ambar',
    name: 'Ámbar Lounge',
    desc: 'Cálido dorado estilo barra',
    swatch: '#f59e0b',
    secondarySwatch: '#fbbf24',
  },
  {
    id: 'rubi',
    name: 'Rubí Carmesí',
    desc: 'Elegante acento carmesí',
    swatch: '#f43f5e',
    secondarySwatch: '#fb7185',
  },
];

export const ConfigView: React.FC<ConfigViewProps> = ({
  business,
  activeSubTab,
  onChangeSubTab,
  themeMode,
  onChangeThemeMode,
  stylePreset,
  onChangeStylePreset,
  haloEnabled,
  onToggleHalo,
  logoSrc,
  hasCustomLogo,
  securityConfig,
  firebaseProjectId,
  deviceDefaultBusiness,
  barAccessLocked,
  onChangeDeviceDefaultBusiness,
  onToggleBarAccessLock,
  onOpenLogoModal,
  onOpenQrMenu,
  onOpenPinSettings,
  onOpenDbConfig,
  onExportBackupJson,
  onSaveTicketSettings,
}) => {
  const [ticketSub, setTicketSub] = useState(securityConfig.ticketSubtitle || '');
  const [ticketFoot, setTicketFoot] = useState(
    securityConfig.ticketFooter || '¡Gracias por su preferencia!'
  );
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>(
    securityConfig.receiptWidth || '80mm'
  );
  const [savingTicket, setSavingTicket] = useState(false);

  useEffect(() => {
    setTicketSub(securityConfig.ticketSubtitle || '');
    setTicketFoot(securityConfig.ticketFooter || '¡Gracias por su preferencia!');
    setPaperWidth(securityConfig.receiptWidth || '80mm');
  }, [securityConfig.ticketSubtitle, securityConfig.ticketFooter, securityConfig.receiptWidth]);

  const handleSaveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingTicket) return;
    setSavingTicket(true);
    try {
      await onSaveTicketSettings({
        ticketSubtitle: ticketSub.trim(),
        ticketFooter: ticketFoot.trim(),
        receiptWidth: paperWidth,
      });
    } finally {
      setSavingTicket(false);
    }
  };

  const subTabs: Array<{ id: ConfigSubTab; label: string }> = [
    { id: 'apariencia', label: 'Estilo' },
    { id: 'negocio', label: 'Negocio' },
    { id: 'datos', label: 'JSON' },
  ];

  return (
    <section className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <Sliders className="h-5 w-5 text-indigo-400" />
          <div>
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Configuración
            </h2>
            <p className="text-xs text-slate-400">
              {getBusinessLabel(business)} · Estilo, seguridad y datos
            </p>
          </div>
        </div>

        <div className="flex gap-1 self-start rounded-2xl border border-slate-800 bg-slate-900 p-1 sm:self-auto">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeSubTab(t.id)}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
                activeSubTab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: ESTILO Y TEMA */}
      {activeSubTab === 'apariencia' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Theme Mode (Dark / Light) */}
          <div className="surface-card space-y-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              {themeMode === 'light' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-400" />
              )}
              <h3 className="font-display text-sm font-bold text-white">Tema de Color</h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeThemeMode('dark')}
                className={`flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left transition-all ${
                  themeMode === 'dark'
                    ? 'border-indigo-500 bg-indigo-600/15 ring-1 ring-indigo-500/40'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0a101f] text-indigo-300 ring-1 ring-white/10">
                    <Moon className="h-4 w-4" />
                  </span>
                  {themeMode === 'dark' && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Oscuro</p>
                  <p className="text-[11px] text-slate-400">Obsidian nocturno</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeThemeMode('light')}
                className={`flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left transition-all ${
                  themeMode === 'light'
                    ? 'border-indigo-500 bg-indigo-600/15 ring-1 ring-indigo-500/40'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f1f5f9] text-amber-600 ring-1 ring-slate-300">
                    <Sun className="h-4 w-4" />
                  </span>
                  {themeMode === 'light' && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Claro</p>
                  <p className="text-[11px] text-slate-400">Porcelana de día</p>
                </div>
              </button>
            </div>
          </div>

          {/* Color Style Preset */}
          <div className="surface-card space-y-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-indigo-400" />
              <h3 className="font-display text-sm font-bold text-white">Estilo Visual</h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {STYLE_OPTIONS.map((opt) => {
                const active = stylePreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeStylePreset(opt.id)}
                    className={`flex flex-col gap-2 rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? 'border-indigo-500 bg-indigo-600/15 ring-1 ring-indigo-500/40'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-4 w-4 rounded-full shadow-sm"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        <span
                          className="h-3 w-3 rounded-full opacity-80"
                          style={{ backgroundColor: opt.secondarySwatch }}
                        />
                      </div>
                      {active && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">{opt.name}</p>
                      <p className="truncate text-[10px] text-slate-400">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Halo Effect Toggle */}
          <div className="surface-card flex items-center justify-between gap-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 sm:col-span-2 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-600/15 text-indigo-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Halo animado en Inicio</h3>
                <p className="text-xs text-slate-400">
                  Resplandor circular en movimiento detrás del logo principal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleHalo(!haloEnabled)}
              className={`min-h-[38px] shrink-0 rounded-xl px-4 text-xs font-bold transition-colors ${
                haloEnabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {haloEnabled ? 'Activado' : 'Apagado'}
            </button>
          </div>
        </div>
      )}

      {/* SUBTAB 2: NEGOCIO Y SEGURIDAD */}
      {activeSubTab === 'negocio' && (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {/* Logo del Negocio */}
          <div className="surface-card flex items-center justify-between gap-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-1.5">
                <img
                  src={logoSrc}
                  alt="Logo actual"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">Logo del Negocio</p>
                <p className="truncate text-xs text-slate-400">
                  {hasCustomLogo ? 'Imagen personalizada activa' : 'Logo predeterminado'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenLogoModal}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Cambiar</span>
            </button>
          </div>

          {/* Menú QR */}
          <div className="surface-card flex items-center justify-between gap-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-600/15 text-indigo-400">
                <QrCode className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">Menú QR</p>
                <p className="truncate text-xs text-slate-400">
                  {securityConfig.qrMenuUrl || 'Enlace de carta o tienda'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenQrMenu}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              <span>Abrir QR</span>
            </button>
          </div>

          {/* Seguridad NIP */}
          <div className="surface-card flex items-center justify-between gap-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-600/15 text-emerald-400">
                <Shield className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">Seguridad NIP</p>
                <p className="text-xs text-slate-400">
                  Estado:{' '}
                  <span
                    className={
                      securityConfig.pinEnabled
                        ? 'font-bold text-emerald-400'
                        : 'font-semibold text-slate-400'
                    }
                  >
                    {securityConfig.pinEnabled ? 'Activado' : 'Desactivado'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPinSettings}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              <span>Configurar</span>
            </button>
          </div>

          {/* App / PWA */}
          <div className="surface-card flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-4">
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">Aplicación Instalable</p>
              <p className="text-xs text-slate-400">Acceso directo en pantalla principal</p>
            </div>
            <div className="w-40 shrink-0">
              <PWAInstallButton variant="full" />
            </div>
          </div>

          {/* Inicio por dispositivo y Acceso a Nexus Bar */}
          <div className="surface-card space-y-3 rounded-3xl border border-cyan-500/20 bg-slate-900/90 p-4 sm:col-span-2 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Inicio en este celular y Acceso al Bar
                  </h3>
                  <p className="text-xs text-slate-400">
                    Por defecto otros celulares abren en Nexus POS; solo aquí puedes fijar Nexus Bar
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5">
                <p className="text-xs font-bold text-slate-200">
                  Al abrir la app en ESTE dispositivo
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeDeviceDefaultBusiness('comercial')}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                      deviceDefaultBusiness === 'comercial'
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Nexus POS
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDeviceDefaultBusiness('drinks')}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                      deviceDefaultBusiness === 'drinks'
                        ? 'border-cyan-500 bg-cyan-500 text-slate-950'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Nexus Bar
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Guardado solo en este teléfono. Los demás celulares siempre inician en Nexus POS.
                </p>
              </div>

              <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                      <Lock className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Bloquear Nexus Bar con NIP</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Pide tu NIP de 4 dígitos al abrir o entrar a Nexus Bar, con sesión activa de 20
                      min sin actividad.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleBarAccessLock}
                    className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                      barAccessLocked
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {barAccessLocked ? 'Activo' : 'Activar'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Ticket Impreso & WhatsApp Settings */}
          <form
            onSubmit={handleSaveTicket}
            className="surface-card space-y-3 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-4 sm:col-span-2 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Printer className="h-4 w-4 text-indigo-400" />
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Ticket Impreso y Recibo
                  </h3>
                  <p className="text-xs text-slate-400">
                    Encabezado, pie de nota y ancho de papel térmico
                  </p>
                </div>
              </div>

              <div className="flex gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
                {(['58mm', '80mm'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPaperWidth(w)}
                    className={`min-h-[32px] rounded-lg px-3 font-mono font-bold transition-colors ${
                      paperWidth === w
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Dirección / Teléfono (opcional)
                </label>
                <input
                  type="text"
                  value={ticketSub}
                  onChange={(e) => setTicketSub(e.target.value)}
                  placeholder="Ej. Av. Reforma #120 · Tel. 55 1234 5678"
                  className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Mensaje final del ticket
                </label>
                <input
                  type="text"
                  value={ticketFoot}
                  onChange={(e) => setTicketFoot(e.target.value)}
                  placeholder="¡Gracias por su preferencia!"
                  className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingTicket}
                className="btn-premium-indigo flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition-all disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{savingTicket ? 'Guardando...' : 'Guardar formato de ticket'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUBTAB 3: DATOS Y JSON */}
      {activeSubTab === 'datos' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="surface-card space-y-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-indigo-400" />
              <h3 className="font-display text-sm font-bold text-white">
                Configuración Firebase (JSON)
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Proyecto actual:{' '}
              <span className="font-mono font-bold text-emerald-400">
                {firebaseProjectId || 'Predeterminado'}
              </span>
            </p>
            <button
              type="button"
              onClick={onOpenDbConfig}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <Database className="h-4 w-4" />
              <span>Ver o Editar JSON</span>
            </button>
          </div>

          <div className="surface-card space-y-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-sm font-bold text-white">
                Respaldo Completo (JSON)
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Descarga una copia de seguridad con productos, clientes, tickets, lotes y gastos de{' '}
              <span className="font-semibold text-white">{getBusinessLabel(business)}</span>.
            </p>
            <button
              type="button"
              onClick={onExportBackupJson}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <Download className="h-4 w-4" />
              <span>Descargar Respaldo JSON</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
