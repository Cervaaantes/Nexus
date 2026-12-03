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
  SurfacePattern,
  ThemeMode,
} from '../types/pos';
import { getBusinessLabel } from '../utils/posHelpers';
import { STYLE_OPTIONS } from '../utils/themePalette';
import { BrandLogo } from '../components/BrandLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface ConfigViewProps {
  business: BusinessId;
  activeSubTab: ConfigSubTab;
  onChangeSubTab: (sub: ConfigSubTab) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  stylePreset: StylePreset;
  onChangeStylePreset: (preset: StylePreset) => void;
  customAccentColor: string;
  onChangeCustomAccentColor: (hex: string) => void;
  haloEnabled: boolean;
  onToggleHalo: (enabled: boolean) => void;
  surfacePattern: SurfacePattern;
  onChangeSurfacePattern: (pattern: SurfacePattern) => void;
  customLogoUrl?: string;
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
  onSaveBrandIdentity: (params: {
    brandDisplayName: string;
    brandTagline: string;
  }) => Promise<void>;
}

export const ConfigView: React.FC<ConfigViewProps> = ({
  business,
  activeSubTab,
  onChangeSubTab,
  themeMode,
  onChangeThemeMode,
  stylePreset,
  onChangeStylePreset,
  customAccentColor,
  onChangeCustomAccentColor,
  haloEnabled,
  onToggleHalo,
  surfacePattern,
  onChangeSurfacePattern,
  customLogoUrl,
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
  onSaveBrandIdentity,
}) => {
  const [ticketSub, setTicketSub] = useState(securityConfig.ticketSubtitle || '');
  const [ticketFoot, setTicketFoot] = useState(
    securityConfig.ticketFooter || '¡Gracias por su preferencia!'
  );
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>(
    securityConfig.receiptWidth || '80mm'
  );
  const [savingTicket, setSavingTicket] = useState(false);

  const [brandName, setBrandName] = useState(securityConfig.brandDisplayName || '');
  const [brandTag, setBrandTag] = useState(securityConfig.brandTagline || '');
  const [savingBrand, setSavingBrand] = useState(false);

  useEffect(() => {
    setTicketSub(securityConfig.ticketSubtitle || '');
    setTicketFoot(securityConfig.ticketFooter || '¡Gracias por su preferencia!');
    setPaperWidth(securityConfig.receiptWidth || '80mm');
  }, [securityConfig.ticketSubtitle, securityConfig.ticketFooter, securityConfig.receiptWidth]);

  useEffect(() => {
    setBrandName(securityConfig.brandDisplayName || '');
    setBrandTag(securityConfig.brandTagline || '');
  }, [securityConfig.brandDisplayName, securityConfig.brandTagline]);

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingBrand) return;
    setSavingBrand(true);
    try {
      await onSaveBrandIdentity({
        brandDisplayName: brandName.trim(),
        brandTagline: brandTag.trim(),
      });
    } finally {
      setSavingBrand(false);
    }
  };

  const handleResetBrand = async () => {
    if (savingBrand) return;
    setSavingBrand(true);
    try {
      setBrandName('');
      setBrandTag('');
      await onSaveBrandIdentity({ brandDisplayName: '', brandTagline: '' });
    } finally {
      setSavingBrand(false);
    }
  };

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
      {/* Scrollable Header */}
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

      {/* Sticky Indispensable Tabs */}
      <div className="nexus-sticky-bar sticky top-0 z-20 -mx-3 px-3 py-2 sm:-mx-6 sm:px-6">
        <div className="inline-flex gap-1 rounded-2xl border border-slate-800 bg-slate-900 p-1">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeSubTab(t.id)}
              className={`min-h-[36px] rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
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

      {/* SUBTAB 1: ESTILO Y PERSONALIDAD */}
      {activeSubTab === 'apariencia' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Live Brand Preview */}
          <div className="surface-card flex flex-col justify-between gap-4 rounded-3xl border border-indigo-500/25 bg-slate-900/90 p-4 sm:col-span-2 sm:flex-row sm:items-center sm:p-5">
            <div className="flex items-center gap-4">
              <div className="aurora-orb relative flex h-20 w-20 shrink-0 items-center justify-center sm:h-24 sm:w-24">
                <span
                  aria-hidden="true"
                  className="nexus-orbit-ring pointer-events-none absolute -inset-1.5 rounded-full"
                />
                <BrandLogo
                  business={business}
                  customLogoUrl={customLogoUrl}
                  stylePreset={stylePreset}
                  themeMode={themeMode}
                  customAccentColor={customAccentColor}
                  alt={brandName.trim() || getBusinessLabel(business)}
                  className="logo-float relative z-10 h-full w-full object-contain drop-shadow-[0_0_14px_var(--halo-a)]"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-indigo-400">
                  Vista previa en vivo
                </p>
                {brandName.trim() ? (
                  <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    {brandName.trim()}
                  </h3>
                ) : (
                  <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    NEXUS{' '}
                    <span className="text-indigo-400">
                      {business === 'drinks' ? 'BAR' : 'POS'}
                    </span>
                  </h3>
                )}
                <p className="truncate text-xs text-slate-400">
                  {brandTag.trim() ||
                    (business === 'drinks'
                      ? 'Barra · Micheladas · Palomas · Comandas'
                      : 'Mostrador · Botanas · Dulces · Ventas rápidas')}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenLogoModal}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Logo</span>
              </button>
              <span className="btn-premium-indigo inline-flex h-10 items-center rounded-xl px-4 text-xs font-bold text-white">
                {STYLE_OPTIONS.find((s) => s.id === stylePreset)?.name ||
                  `Libre ${customAccentColor.toUpperCase()}`}
              </span>
            </div>
          </div>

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
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f2f4f8] text-amber-600 ring-1 ring-[#cbd3df]">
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
                  <p className="text-[11px] text-slate-400">Platino y porcelana</p>
                </div>
              </button>
            </div>

            {/* Atmosphere Pattern & Halo */}
            <div className="space-y-2 border-t border-slate-800/80 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">Atmósfera del fondo</span>
                <div className="flex gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
                  {(
                    [
                      { id: 'grid', label: 'Retícula' },
                      { id: 'aura', label: 'Bruma' },
                      { id: 'pure', label: 'Puro' },
                    ] as Array<{ id: SurfacePattern; label: string }>
                  ).map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => onChangeSurfacePattern(pat.id)}
                      className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                        surfacePattern === pat.id
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/60 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-400" />
                  <span className="text-xs font-bold text-white">Halo animado en Inicio</span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleHalo(!haloEnabled)}
                  className={`min-h-[32px] shrink-0 rounded-lg px-3 text-[11px] font-bold transition-colors ${
                    haloEnabled
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {haloEnabled ? 'Activado' : 'Apagado'}
                </button>
              </div>
            </div>
          </div>

          {/* Color Style Preset */}
          <div className="surface-card space-y-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-indigo-400" />
                <h3 className="font-display text-sm font-bold text-white">Estilo Visual y Logos</h3>
              </div>
              <span className="text-[11px] font-medium text-slate-400">Botones, halo y logo</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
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
                          className="h-3 w-3 rounded-full opacity-85"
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
                      <p className="truncate text-xs font-bold text-white">{opt.name}</p>
                      <p className="truncate text-[10px] text-slate-400">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Free Color Picker */}
            <div
              onClick={() => onChangeStylePreset('custom')}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 transition-all ${
                stylePreset === 'custom'
                  ? 'border-indigo-500 bg-indigo-600/15 ring-1 ring-indigo-500/40'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <label
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-slate-700 shadow-sm"
                  style={{ backgroundColor: customAccentColor }}
                  title="Elegir color personalizado"
                >
                  <input
                    type="color"
                    value={customAccentColor}
                    onChange={(e) => {
                      onChangeCustomAccentColor(e.target.value);
                      onChangeStylePreset('custom');
                    }}
                    aria-label="Elegir color personalizado"
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white">Color libre</p>
                  <p className="truncate text-[11px] text-slate-400">
                    Toca el cuadro para elegir cualquier color ({customAccentColor.toUpperCase()})
                  </p>
                </div>
              </div>
              {stylePreset === 'custom' ? (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                  <Check className="h-3 w-3" />
                </span>
              ) : (
                <span className="shrink-0 text-[11px] font-semibold text-indigo-400">Elegir</span>
              )}
            </div>
          </div>

          {/* Custom Business Identity (Name & Tagline on Home/Sidebar) */}
          <form
            onSubmit={handleSaveBrand}
            className="surface-card space-y-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4 sm:col-span-2 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  Identidad en Inicio y Menú
                </h3>
                <p className="text-xs text-slate-400">
                  Personaliza el nombre y lema de {getBusinessLabel(business)} sin afectar tus tickets
                </p>
              </div>
              {(securityConfig.brandDisplayName || securityConfig.brandTagline) && (
                <button
                  type="button"
                  onClick={handleResetBrand}
                  disabled={savingBrand}
                  className="text-xs font-semibold text-slate-400 hover:text-indigo-400"
                >
                  Restablecer original
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Nombre visible (opcional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder={business === 'drinks' ? 'Ej. NEXUS BAR · Terraza' : 'Ej. NEXUS POS · Centro'}
                  className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Eslogan o subtítulo (opcional)
                </label>
                <input
                  type="text"
                  maxLength={64}
                  value={brandTag}
                  onChange={(e) => setBrandTag(e.target.value)}
                  placeholder={
                    business === 'drinks'
                      ? 'Barra · Micheladas · Palomas · Comandas'
                      : 'Mostrador · Botanas · Dulces · Ventas rápidas'
                  }
                  className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingBrand}
                className="btn-premium-indigo flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition-all disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{savingBrand ? 'Guardando...' : 'Guardar identidad'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUBTAB 2: NEGOCIO Y SEGURIDAD */}
      {activeSubTab === 'negocio' && (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {/* Logo del Negocio */}
          <div className="surface-card flex items-center justify-between gap-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-1.5">
                <BrandLogo
                  business={business}
                  customLogoUrl={customLogoUrl}
                  stylePreset={stylePreset}
                  themeMode={themeMode}
                  customAccentColor={customAccentColor}
                  alt="Logo actual"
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
