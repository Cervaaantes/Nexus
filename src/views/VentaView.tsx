import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Barcode,
  Check,
  ChevronUp,
  CreditCard,
  Eye,
  Filter,
  HandCoins,
  Infinity as InfinityIcon,
  Landmark,
  Minus,
  Percent,
  Plus,
  ShoppingBag,
  StickyNote,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { BusinessId, Customer, PaymentMethod, Product, Sale, SaleItem } from '../types/pos';
import {
  formatCurrency,
  getEffectiveStock,
  getSalePrice,
  isItemCombo,
  isItemUnlimited,
  normalizeTxt,
} from '../utils/posHelpers';
import { CustomerPicker } from '../components/CustomerPicker';
import { SearchBar } from '../components/SearchBar';

interface VentaViewProps {
  business: BusinessId;
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  categories: string[];
  cart: SaleItem[];
  selectedCustomerId: string;
  activeTable: string;
  isSubmitting: boolean;
  discountType: 'amount' | 'percent';
  discountValue: string;
  orderNote: string;
  onChangeDiscount: (type: 'amount' | 'percent', value: string) => void;
  onChangeOrderNote: (note: string) => void;
  onSelectCustomer: (id: string, name: string) => void;
  onCreateCustomer: (prefillName?: string) => void;
  onAddProduct: (product: Product) => void;
  onUpdateQty: (index: number, delta: number) => void;
  onClearCart: () => void;
  onOpenCustomItem: () => void;
  onOpenScanner: () => void;
  onOpenTables: () => void;
  onOpenCheckout: (method?: PaymentMethod) => void;
  onVoiceError?: (message: string) => void;
  onPayCustomerDebt?: (customerId: string) => void;
  onOpenCustomerAccount?: (customerId: string) => void;
}

const DOT_TONES = [
  'bg-indigo-400',
  'bg-emerald-400',
  'bg-amber-400',
  'bg-cyan-400',
  'bg-rose-400',
];

function getCategoryDot(categoryName: string | undefined, categories: string[], isCombo?: boolean): string {
  if (isCombo) return 'bg-indigo-400';
  const clean = normalizeTxt((categoryName || '').trim());
  if (!clean) return DOT_TONES[0];
  const idx = categories.findIndex((c) => normalizeTxt(c) === clean);
  if (idx >= 0) return DOT_TONES[idx % DOT_TONES.length];
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return DOT_TONES[hash % DOT_TONES.length];
}

export const VentaView: React.FC<VentaViewProps> = ({
  business,
  products,
  customers,
  sales,
  categories,
  cart,
  selectedCustomerId,
  activeTable,
  isSubmitting,
  discountType,
  discountValue,
  orderNote,
  onChangeDiscount,
  onChangeOrderNote,
  onSelectCustomer,
  onCreateCustomer,
  onAddProduct,
  onUpdateQty,
  onClearCart,
  onOpenCustomItem,
  onOpenScanner,
  onOpenTables,
  onOpenCheckout,
  onVoiceError,
  onPayCustomerDebt,
  onOpenCustomerAccount,
}) => {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todos');
  const [catOpen, setCatOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [showDiscountRow, setShowDiscountRow] = useState(false);
  const [showNoteRow, setShowNoteRow] = useState(false);

  useEffect(() => {
    if (
      activeCategory !== 'Todos' &&
      !categories.some((c) => normalizeTxt(c) === normalizeTxt(activeCategory))
    ) {
      setActiveCategory('Todos');
    }
  }, [activeCategory, categories]);

  const popularityMap = useMemo(() => {
    const map: Record<string, number> = {};
    sales.forEach((s) => {
      (s.items || []).forEach((it) => {
        map[it.nombre] = (map[it.nombre] || 0) + (it.qty || 1);
      });
    });
    return map;
  }, [sales]);

  const filteredProducts = useMemo(() => {
    const q = normalizeTxt(search.trim());
    let list = products.filter((p) => {
      const matchText =
        !q || normalizeTxt(p.nombre).includes(q) || normalizeTxt(p.codigo).includes(q);
      const matchCat =
        activeCategory === 'Todos' ||
        normalizeTxt(p.categoria).includes(normalizeTxt(activeCategory));
      return matchText && matchCat;
    });
    list = [...list].sort((a, b) => (popularityMap[b.nombre] || 0) - (popularityMap[a.nombre] || 0));
    return list;
  }, [products, search, activeCategory, popularityMap]);

  const subtotal = useMemo(
    () => cart.reduce((acc, it) => acc + it.price * it.qty, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    const raw = parseFloat(discountValue) || 0;
    if (raw <= 0 || subtotal <= 0) return 0;
    if (discountType === 'percent') {
      return Math.min(subtotal, Math.round(subtotal * (Math.min(100, raw) / 100) * 100) / 100);
    }
    return Math.min(subtotal, raw);
  }, [discountType, discountValue, subtotal]);

  const total = Math.max(0, subtotal - discountAmount);
  const itemCount = useMemo(() => cart.reduce((acc, it) => acc + it.qty, 0), [cart]);

  const selectedCustomerDebt = useMemo(() => {
    if (selectedCustomerId === 'General') return 0;
    const found = customers.find((c) => c.id === selectedCustomerId);
    return found ? Math.max(0, parseFloat(String(found.deuda ?? found.deudaTotal ?? 0)) || 0) : 0;
  }, [customers, selectedCustomerId]);

  const cartInfoByProdId = useMemo(() => {
    const map: Record<string, { qty: number; lastIndex: number }> = {};
    cart.forEach((it, idx) => {
      const key = it.prepId || it.id;
      if (!key || key.startsWith('custom_')) return;
      const prev = map[key];
      map[key] = {
        qty: (prev?.qty || 0) + (it.qty || 1),
        lastIndex: idx,
      };
    });
    return map;
  }, [cart]);

  const prevCartLenRef = useRef(cart.length);
  useEffect(() => {
    if (prevCartLenRef.current > 0 && cart.length === 0) {
      setSearch('');
    }
    prevCartLenRef.current = cart.length;
  }, [cart.length]);

  const handlePickProduct = (p: Product) => {
    onAddProduct(p);
    if (search.trim()) {
      setSearch('');
    }
  };

  const handleSearchSubmit = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    const exactBarcode = products.find(
      (p) => p.codigo && normalizeTxt(p.codigo) === normalizeTxt(trimmed)
    );
    if (exactBarcode) {
      handlePickProduct(exactBarcode);
      return;
    }
    if (filteredProducts.length === 1) {
      handlePickProduct(filteredProducts[0]);
    }
  };

  const renderCartExtras = (compactMode = false) => (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowDiscountRow((v) => !v)}
          className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition-colors ${
            discountAmount > 0 || showDiscountRow
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Percent className="h-3 w-3" />
          <span>{discountAmount > 0 ? `Desc. -${formatCurrency(discountAmount)}` : 'Descuento'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowNoteRow((v) => !v)}
          className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition-colors ${
            orderNote.trim() || showNoteRow
              ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
          }`}
        >
          <StickyNote className="h-3 w-3" />
          <span>{orderNote.trim() ? 'Nota activa' : 'Nota'}</span>
        </button>
      </div>

      {(showDiscountRow || discountAmount > 0) && (
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1.5">
          <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-[11px]">
            {(['amount', 'percent'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeDiscount(mode, discountValue)}
                className={`h-7 rounded-md px-2 font-mono font-bold transition-colors ${
                  discountType === mode
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'amount' ? '$' : '%'}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="0"
            step="0.01"
            max={discountType === 'percent' ? 100 : undefined}
            value={discountValue}
            onChange={(e) => onChangeDiscount(discountType, e.target.value)}
            placeholder={discountType === 'percent' ? '0%' : '0.00'}
            aria-label="Valor de descuento"
            className={`h-8 min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-right font-mono text-xs font-bold text-amber-300 focus:border-amber-500 focus:outline-none ${
              compactMode ? 'text-xs' : ''
            }`}
          />
          {discountValue && (
            <button
              type="button"
              onClick={() => {
                onChangeDiscount(discountType, '');
                setShowDiscountRow(false);
              }}
              aria-label="Quitar descuento"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-rose-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {(showNoteRow || orderNote.trim()) && (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={orderNote}
            onChange={(e) => onChangeOrderNote(e.target.value)}
            placeholder="Nota del pedido..."
            className="h-9 min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          {orderNote && (
            <button
              type="button"
              onClick={() => {
                onChangeOrderNote('');
                setShowNoteRow(false);
              }}
              aria-label="Borrar nota"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-950 text-slate-400 hover:text-rose-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );

  const renderQuickMethodBar = (onPickMethod: (method: PaymentMethod) => void) => (
    <div
      className={`grid gap-1.5 ${
        selectedCustomerId !== 'General' ? 'grid-cols-4' : 'grid-cols-3'
      }`}
    >
      <button
        type="button"
        disabled={cart.length === 0 || isSubmitting}
        onClick={() => onPickMethod('Efectivo')}
        className="flex h-8 items-center justify-center gap-1 rounded-xl border border-slate-800 bg-slate-950 text-[11px] font-semibold text-slate-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-400 disabled:opacity-40"
      >
        <Banknote className="h-3 w-3 shrink-0" />
        <span>Efectivo</span>
      </button>
      <button
        type="button"
        disabled={cart.length === 0 || isSubmitting}
        onClick={() => onPickMethod('Tarjeta')}
        className="flex h-8 items-center justify-center gap-1 rounded-xl border border-slate-800 bg-slate-950 text-[11px] font-semibold text-slate-300 transition-colors hover:border-indigo-500/40 hover:text-indigo-400 disabled:opacity-40"
      >
        <CreditCard className="h-3 w-3 shrink-0" />
        <span>Tarjeta</span>
      </button>
      <button
        type="button"
        disabled={cart.length === 0 || isSubmitting}
        onClick={() => onPickMethod('Transferencia')}
        className="flex h-8 items-center justify-center gap-1 rounded-xl border border-cyan-500/25 bg-cyan-500/10 text-[11px] font-semibold text-cyan-400 transition-colors hover:border-cyan-400/50 hover:bg-cyan-500/20 disabled:opacity-40"
      >
        <Landmark className="h-3 w-3 shrink-0" />
        <span>SPEI</span>
      </button>
      {selectedCustomerId !== 'General' && (
        <button
          type="button"
          disabled={cart.length === 0 || isSubmitting}
          onClick={() => onPickMethod('Crédito')}
          className="flex h-8 items-center justify-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 text-[11px] font-semibold text-amber-300 transition-colors hover:border-amber-400/60 hover:bg-amber-500/20 disabled:opacity-40"
        >
          <HandCoins className="h-3 w-3 shrink-0" />
          <span>Fiado</span>
        </button>
      )}
    </div>
  );

  return (
    <section className="flex flex-1 flex-col overflow-hidden md:flex-row">
      {/* Left / Main Catalog Area */}
      <div className="flex flex-1 flex-col overflow-hidden border-slate-800 p-2.5 sm:p-4 md:border-r">
        {/* Top Controls Row */}
        <div className="z-20 mb-2.5 flex shrink-0 flex-col gap-2">
          {/* Mobile Row 1: Customer Picker + Top Cobrar Button */}
          <div className="flex items-center gap-1.5 md:hidden">
            <div className="min-w-0 flex-1">
              <CustomerPicker
                customers={customers}
                selectedCustomerId={selectedCustomerId}
                onSelect={onSelectCustomer}
                onCreateNew={onCreateCustomer}
                compact
              />
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onOpenCheckout('Efectivo')}
                className="btn-premium-emerald flex h-10 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-extrabold text-white transition-all active:scale-95 disabled:opacity-40 whitespace-nowrap"
              >
                <Zap className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
              </button>
            )}
          </div>

          {selectedCustomerDebt > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-950/25 px-2.5 py-1.5 text-xs md:hidden">
              <div className="flex min-w-0 items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span className="truncate font-semibold text-rose-200">
                  Saldo pendiente:{' '}
                  <span className="font-mono font-bold text-rose-300 tabular-nums">
                    {formatCurrency(selectedCustomerDebt)}
                  </span>
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {onOpenCustomerAccount && (
                  <button
                    type="button"
                    onClick={() => onOpenCustomerAccount(selectedCustomerId)}
                    className="flex h-7 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    <Eye className="h-3 w-3" />
                    <span>Ver</span>
                  </button>
                )}
                {onPayCustomerDebt && (
                  <button
                    type="button"
                    onClick={() => onPayCustomerDebt(selectedCustomerId)}
                    className="flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                  >
                    <HandCoins className="h-3 w-3" />
                    <span>Abonar</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Product Search + Libre + Scanner + Mobile Category Filter */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <SearchBar
              value={search}
              onChange={setSearch}
              onSubmit={handleSearchSubmit}
              placeholder="Buscar producto, voz o código..."
              voiceEnabled
              onVoiceError={onVoiceError}
              className="min-w-0 flex-1"
            />
            <button
              type="button"
              onClick={onOpenCustomItem}
              className="btn-premium-amber flex h-10 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold text-white transition-all whitespace-nowrap sm:h-11 sm:px-3.5"
              title="Concepto libre"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Libre</span>
            </button>
            <button
              type="button"
              onClick={onOpenScanner}
              aria-label="Escanear código"
              title="Escanear código"
              className="btn-premium-indigo flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition-all sm:h-11 sm:w-11"
            >
              <Barcode className="h-4 w-4" />
            </button>

            {/* Mobile category funnel dropdown */}
            <div className="relative shrink-0 md:hidden">
              <button
                type="button"
                onClick={() => setCatOpen((v) => !v)}
                aria-label={`Categoría: ${activeCategory}`}
                title={`Categoría: ${activeCategory}`}
                className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors sm:h-11 sm:w-11 ${
                  activeCategory !== 'Todos'
                    ? 'border-indigo-400/60 bg-indigo-600/25 text-indigo-300'
                    : 'border-white/[0.07] bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Filter className="h-4 w-4" />
              </button>
              {catOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setCatOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="nexus-popover nexus-pop-in absolute right-0 top-[calc(100%+6px)] z-50 max-h-64 w-56 overflow-y-auto rounded-2xl border p-1.5">
                    {['Todos', ...categories].map((cat) => {
                      const dotClass =
                        cat === 'Todos' ? 'bg-slate-400' : getCategoryDot(cat, categories);
                      const isSel = activeCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setActiveCategory(cat);
                            setCatOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                            isSel
                              ? 'btn-premium-indigo font-semibold text-white'
                              : 'text-slate-200 hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                            <span className="truncate">{cat}</span>
                          </span>
                          {isSel && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Desktop 1-Click Horizontal Category Bar + Catalog Counter */}
          <div className="hidden items-center justify-between gap-3 md:flex">
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
              {['Todos', ...categories].map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`flex h-8 shrink-0 items-center rounded-xl border px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'btn-premium-indigo border-transparent text-white'
                        : 'border-white/[0.08] bg-slate-900/80 text-slate-300 hover:border-indigo-400/35 hover:text-white'
                    }`}
                  >
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
            <span className="shrink-0 text-[11px] font-medium text-slate-400 tabular-nums">
              {filteredProducts.length} {filteredProducts.length === 1 ? 'artículo' : 'artículos'}
            </span>
          </div>
        </div>

        {/* Pro Product Grid */}
        <div className="flex-1 overflow-y-auto pb-2 pr-0.5">
          {filteredProducts.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 text-center">
              <p className="text-sm font-semibold text-slate-400">Sin productos</p>
              <p className="mt-1 text-xs text-slate-500">
                Ajusta la búsqueda o agrega un concepto libre.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map((p) => {
                const combo = isItemCombo(p);
                const stock = getEffectiveStock(p, products);
                const unlimited = isItemUnlimited(p);
                const low = !p.isRecipe && !unlimited && stock <= (combo ? 2 : p.stockMinimo || 5);
                const empty = !p.isRecipe && !unlimited && stock <= 0;
                const cartInfo = cartInfoByProdId[p.id];
                const inCartQty = cartInfo?.qty || 0;

                return (
                  <div key={p.id} className="relative">
                    <button
                      type="button"
                      onClick={() => handlePickProduct(p)}
                      className={`surface-card group flex h-full min-h-[94px] w-full flex-col justify-between rounded-2xl border p-2.5 text-left sm:min-h-[114px] sm:p-3.5 ${
                        inCartQty > 0
                          ? 'border-emerald-500/70 bg-emerald-500/[0.08] ring-1 ring-emerald-500/30'
                          : empty
                            ? 'pos-product-card border-white/[0.06] bg-slate-900/50 opacity-65 hover:border-rose-400/40 hover:opacity-100'
                            : 'pos-product-card border-white/[0.08] bg-slate-900/90 hover:-translate-y-0.5 hover:border-indigo-400/45 hover:bg-slate-900'
                      }`}
                    >
                      <div className={`w-full space-y-1 ${inCartQty > 0 ? 'pr-12 sm:pr-14' : ''}`}>
                        <span className="hidden truncate text-[11px] font-medium text-slate-400 sm:block">
                          {combo ? 'Combo' : p.categoria || 'General'}
                        </span>
                        <span className="line-clamp-2 font-display text-[11.5px] font-semibold leading-snug text-slate-100 sm:text-[13.5px]">
                          {p.nombre}
                        </span>
                        {combo && (
                          <span className="block text-[10px] font-semibold text-indigo-400 sm:hidden">
                            Combo
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex w-full items-baseline justify-between gap-1.5 border-t border-white/[0.06] pt-2">
                        <span
                          className={`whitespace-nowrap text-[10px] tabular-nums sm:text-[11px] ${
                            empty
                              ? 'font-semibold text-rose-400/90'
                              : low
                                ? 'font-semibold text-amber-400'
                                : 'font-medium text-slate-400'
                          }`}
                        >
                          {unlimited ? (
                            <InfinityIcon className="h-3.5 w-3.5 text-amber-400" />
                          ) : empty ? (
                            'Agotado'
                          ) : (
                            <>
                              <span className="sm:hidden">{stock}</span>
                              <span className="hidden sm:inline">
                                {low ? `Bajo · ${stock}` : `${stock} pzs`}
                              </span>
                            </>
                          )}
                        </span>
                        <span className="shrink-0 font-display text-xs font-bold tracking-tight text-indigo-400 tabular-nums sm:text-[15px]">
                          {formatCurrency(getSalePrice(p))}
                        </span>
                      </div>
                    </button>

                    {inCartQty > 0 && cartInfo && (
                      <div className="absolute right-1.5 top-1.5 z-10 flex items-center overflow-hidden rounded-lg border border-emerald-400/50 bg-emerald-600 text-[10px] font-extrabold text-white shadow-md">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateQty(cartInfo.lastIndex, -1);
                          }}
                          aria-label={`Quitar 1 de ${p.nombre}`}
                          className="flex h-5 w-5 items-center justify-center bg-emerald-700/80 transition-colors hover:bg-rose-600"
                        >
                          <Minus className="h-2.5 w-2.5" />
                        </button>
                        <span className="px-1.5 font-mono tabular-nums">{inCartQty}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePickProduct(p);
                          }}
                          aria-label={`Sumar 1 de ${p.nombre}`}
                          className="hidden h-5 w-5 items-center justify-center bg-emerald-700/80 transition-colors hover:bg-emerald-500 sm:flex"
                        >
                          <Plus className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Right Ticket Panel */}
      <aside className="nexus-ticket-aside hidden w-80 shrink-0 flex-col justify-between bg-slate-900/75 p-4 backdrop-blur-xl md:flex lg:w-96">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600/15 text-indigo-400">
                <ShoppingBag className="h-3.5 w-3.5" />
              </div>
              <span className="font-display text-sm font-bold text-white">Ticket</span>
              {itemCount > 0 && (
                <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                  · {itemCount}
                </span>
              )}
              {business === 'drinks' && (
                <button
                  type="button"
                  onClick={onOpenTables}
                  className="rounded-lg border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
                >
                  {activeTable}
                </button>
              )}
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="flex items-center gap-1 text-xs font-semibold text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Vaciar</span>
              </button>
            )}
          </div>

          <div className="mb-3 shrink-0 space-y-2">
            <CustomerPicker
              customers={customers}
              selectedCustomerId={selectedCustomerId}
              onSelect={onSelectCustomer}
              onCreateNew={onCreateCustomer}
              compact
            />
            {selectedCustomerDebt > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-950/25 px-2.5 py-1.5 text-xs">
                <div className="flex min-w-0 items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span className="truncate font-semibold text-rose-200">
                    Debe{' '}
                    <span className="font-mono font-bold text-rose-300 tabular-nums">
                      {formatCurrency(selectedCustomerDebt)}
                    </span>
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {onOpenCustomerAccount && (
                    <button
                      type="button"
                      onClick={() => onOpenCustomerAccount(selectedCustomerId)}
                      className="flex h-7 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Ver</span>
                    </button>
                  )}
                  {onPayCustomerDebt && (
                    <button
                      type="button"
                      onClick={() => onPayCustomerDebt(selectedCustomerId)}
                      className="flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2 text-[11px] font-bold text-white hover:bg-emerald-500"
                    >
                      <HandCoins className="h-3 w-3" />
                      <span>Abonar</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {cart.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 px-4 text-center">
                <ShoppingBag className="mb-2 h-5 w-5 text-slate-600" />
                <p className="text-xs font-semibold text-slate-400">Ticket listo</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Toca cualquier producto o escanea un código
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800/90 bg-slate-950/60">
                {cart.map((it, idx) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-100">{it.nombre}</p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatCurrency(it.price)} c/u
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, -1)}
                        aria-label="Restar"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold text-white tabular-nums">
                        {it.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, 1)}
                        aria-label="Sumar"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="min-w-[60px] text-right font-mono text-xs font-bold text-indigo-400 tabular-nums">
                      {formatCurrency(it.price * it.qty)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Checkout */}
        <div className="mt-3 shrink-0 space-y-2.5 border-t border-slate-800 pt-3">
          {cart.length > 0 && renderCartExtras(false)}

          {discountAmount > 0 && (
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-amber-400">
                <span>Descuento</span>
                <span className="font-mono font-semibold tabular-nums">
                  -{formatCurrency(discountAmount)}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-400">
              Total ({itemCount} {itemCount === 1 ? 'art.' : 'arts.'})
            </span>
            <span className="font-mono text-2xl font-extrabold text-emerald-400 tabular-nums">
              {formatCurrency(total)}
            </span>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={() => onOpenCheckout('Efectivo')}
            className="btn-premium-emerald flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold uppercase tracking-wide text-white transition-all active:scale-[0.985] disabled:opacity-40 disabled:shadow-none"
          >
            <Zap className="h-4 w-4" />
            <span>{cart.length > 0 ? `Cobrar · ${formatCurrency(total)}` : 'Cobrar'}</span>
          </button>

          {cart.length > 0 && renderQuickMethodBar((m) => onOpenCheckout(m))}
        </div>
      </aside>

      {/* Mobile Expandable Cart Sheet */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70 backdrop-blur-sm md:hidden">
          <div className="max-h-[84vh] space-y-3 rounded-t-3xl border-t border-slate-800 bg-slate-900 p-4">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-700" />
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-display text-sm font-bold text-white">
                Ticket ({itemCount})
              </span>
              <div className="flex items-center gap-3">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs font-semibold text-rose-400"
                  >
                    Vaciar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200"
                >
                  Cerrar
                </button>
              </div>
            </div>

            <div className="max-h-[34vh] overflow-y-auto">
              {cart.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Ticket vacío</p>
              ) : (
                <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-950/70">
                  {cart.map((it, idx) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-white">{it.nombre}</p>
                        <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {formatCurrency(it.price)} c/u
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, -1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-white"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-bold text-white tabular-nums">
                          {it.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="min-w-[56px] text-right font-mono text-xs font-bold text-indigo-400 tabular-nums">
                        {formatCurrency(it.price * it.qty)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && renderCartExtras(true)}

            <button
              type="button"
              disabled={cart.length === 0 || isSubmitting}
              onClick={() => {
                setMobileCartOpen(false);
                onOpenCheckout('Efectivo');
              }}
              className="btn-premium-emerald flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-extrabold uppercase tracking-wide text-white transition-all disabled:opacity-40 disabled:shadow-none"
            >
              <Zap className="h-4 w-4" />
              <span>Cobrar ({formatCurrency(total)})</span>
            </button>

            {cart.length > 0 &&
              renderQuickMethodBar((m) => {
                setMobileCartOpen(false);
                onOpenCheckout(m);
              })}
          </div>
        </div>
      )}

      {/* Compact Mobile Bottom Bar */}
      <div className="nexus-dock-bar z-30 flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.07] bg-slate-900/95 px-3 py-2 shadow-[0_-6px_24px_-8px_rgba(0,0,0,0.8)] backdrop-blur-xl md:hidden">
        <button
          type="button"
          onClick={() => setMobileCartOpen((v) => !v)}
          className="flex min-h-[42px] items-center gap-2 rounded-xl px-2 text-left"
        >
          <ChevronUp
            className={`h-4 w-4 text-slate-400 transition-transform ${
              mobileCartOpen ? 'rotate-180' : ''
            }`}
          />
          <div>
            <span className="block text-[10px] font-medium text-slate-400">
              Ticket ({itemCount})
            </span>
            <span className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
              {formatCurrency(total)}
            </span>
          </div>
        </button>

        <button
          type="button"
          disabled={cart.length === 0 || isSubmitting}
          onClick={() => onOpenCheckout('Efectivo')}
          className="btn-premium-emerald flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 text-xs font-extrabold uppercase text-white transition-all disabled:opacity-40 disabled:shadow-none"
        >
          <Zap className="h-4 w-4" />
          <span>Cobrar</span>
        </button>
      </div>
    </section>
  );
};
