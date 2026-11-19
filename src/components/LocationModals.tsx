import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  MapPin,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Product } from '../types/pos';
import { getProductLocationBreakdown, isItemCombo, isItemUnlimited } from '../utils/posHelpers';
import { ProductAutocomplete } from './ProductAutocomplete';

export const UNASSIGNED_LOC_KEY = '__unassigned__';

/* 1. Manage Storage Locations Modal */
export const ManageLocationsModal: React.FC<{
  open: boolean;
  locations: string[];
  onClose: () => void;
  onSaveLocations: (nextLocations: string[]) => Promise<void>;
}> = ({ open, locations, onClose, onSaveLocations }) => {
  const [list, setList] = useState<string[]>(locations);
  const [newLoc, setNewLoc] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setList(locations);
      setNewLoc('');
      setSaving(false);
    }
  }, [open, locations]);

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newLoc.trim();
    if (!clean || saving) return;
    if (list.some((l) => l.toLowerCase() === clean.toLowerCase())) {
      setNewLoc('');
      return;
    }
    const next = [...list, clean];
    setSaving(true);
    try {
      await onSaveLocations(next);
      setList(next);
      setNewLoc('');
    } finally {
      setSaving(false);
    }
  };

  const handleSetPrimary = async (loc: string) => {
    if (saving) return;
    const next = [loc, ...list.filter((l) => l !== loc)];
    setSaving(true);
    try {
      await onSaveLocations(next);
      setList(next);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (loc: string) => {
    if (saving || list.length <= 1) return;
    const next = list.filter((l) => l !== loc);
    setSaving(true);
    try {
      await onSaveLocations(next);
      setList(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-cyan-400" />
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Ubicaciones de Inventario
              </h3>
              <p className="text-[11px] text-slate-400">
                La marcada con estrella es de donde se descuenta al vender
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            type="text"
            value={newLoc}
            onChange={(e) => setNewLoc(e.target.value)}
            placeholder="Ej. Refri, Mi Casa, Bodega..."
            className="h-11 flex-1 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving || !newLoc.trim()}
            className="flex h-11 items-center gap-1 rounded-2xl bg-cyan-600 px-4 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Agregar</span>
          </button>
        </form>

        <div className="max-h-64 space-y-2 overflow-y-auto">
          {list.map((loc, idx) => {
            const isPrimary = idx === 0;
            return (
              <div
                key={loc}
                className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${
                  isPrimary
                    ? 'border-cyan-500/40 bg-cyan-950/25'
                    : 'border-slate-800 bg-slate-950'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{loc}</p>
                  {isPrimary && (
                    <span className="text-[10px] font-semibold text-cyan-300">
                      Ubicación principal de venta
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {!isPrimary && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSetPrimary(loc)}
                      title="Marcar como ubicación principal de venta"
                      className="flex h-8 items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300"
                    >
                      <Star className="h-3 w-3" />
                      <span>Principal</span>
                    </button>
                  )}
                  {list.length > 1 && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRemove(loc)}
                      aria-label={`Quitar ${loc}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-400 hover:bg-rose-950/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] w-full rounded-2xl bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
        >
          Listo
        </button>
      </div>
    </div>
  );
};

/* 2. Transfer Stock Between Locations Modal */
export const TransferStockModal: React.FC<{
  open: boolean;
  initialProduct: Product | null;
  products: Product[];
  locations: string[];
  onClose: () => void;
  onTransfer: (params: {
    product: Product;
    fromLocation: string;
    toLocation: string;
    qty: number;
  }) => Promise<boolean>;
}> = ({ open, initialProduct, products, locations, onClose, onTransfer }) => {
  const physicalProducts = useMemo(
    () => products.filter((p) => !p.isRecipe && !isItemCombo(p) && !isItemUnlimited(p)),
    [products]
  );

  const [selectedProd, setSelectedProd] = useState<Product | null>(initialProduct);
  const [fromLoc, setFromLoc] = useState('');
  const [toLoc, setToLoc] = useState(locations[0] || '');
  const [qty, setQty] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const breakdown = useMemo(
    () => (selectedProd ? getProductLocationBreakdown(selectedProd, locations) : null),
    [selectedProd, locations]
  );

  useEffect(() => {
    if (open) {
      const target = initialProduct || null;
      setSelectedProd(target);
      setQty('');
      setError('');
      setSaving(false);
    }
  }, [open, initialProduct]);

  useEffect(() => {
    if (!selectedProd || !breakdown) return;
    // Pick best default origin (first location with stock > 0, or unassigned legacy stock)
    const locsWithStock = locations.filter((l) => (breakdown.byLocation[l] || 0) > 0);
    let defaultFrom = locations[1] || locations[0] || '';
    if (breakdown.unassigned > 0 && locsWithStock.length === 0) {
      defaultFrom = UNASSIGNED_LOC_KEY;
    } else if (locsWithStock.length > 0) {
      const nonPrimary = locsWithStock.find((l) => l !== locations[0]);
      defaultFrom = nonPrimary || locsWithStock[0];
    }
    setFromLoc(defaultFrom);

    const defaultTo =
      defaultFrom === locations[0] ? locations[1] || locations[0] || '' : locations[0] || '';
    setToLoc(defaultTo);
  }, [selectedProd?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const availableInFrom = !breakdown
    ? 0
    : fromLoc === UNASSIGNED_LOC_KEY
      ? breakdown.unassigned
      : breakdown.byLocation[fromLoc] || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProd || saving) return;
    setError('');
    const parsedQty = parseInt(qty || '0', 10);
    if (!fromLoc || !toLoc) {
      setError('Selecciona origen y destino.');
      return;
    }
    if (fromLoc === toLoc) {
      setError('El origen y destino deben ser diferentes.');
      return;
    }
    if (!parsedQty || parsedQty <= 0) {
      setError('Ingresa una cantidad mayor a cero.');
      return;
    }
    if (parsedQty > availableInFrom) {
      setError(`Solo hay ${availableInFrom} pzs disponibles en esa ubicación.`);
      return;
    }

    setSaving(true);
    try {
      const ok = await onTransfer({
        product: selectedProd,
        fromLocation: fromLoc,
        toLocation: toLoc,
        qty: parsedQty,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-cyan-400" />
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Mover Stock entre Ubicaciones
              </h3>
              <p className="text-[11px] text-slate-400">
                Pasa piezas sin alterar tu total ni tus lotes PEPS
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-300">Producto</label>
          <ProductAutocomplete
            products={physicalProducts}
            selectedProductId={selectedProd?.id || ''}
            onSelect={(p) => setSelectedProd(p)}
            placeholder="Buscar producto..."
          />
        </div>

        {selectedProd && breakdown && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-800 bg-slate-950 p-3 text-[11px]">
              {locations.map((loc) => (
                <span
                  key={loc}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 font-semibold text-slate-200"
                >
                  {loc}:{' '}
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    {breakdown.byLocation[loc] || 0}
                  </span>
                </span>
              ))}
              {breakdown.unassigned > 0 && (
                <span className="rounded-lg border border-amber-500/30 bg-amber-950/30 px-2 py-1 font-semibold text-amber-300">
                  Sin ubicar:{' '}
                  <span className="font-mono font-bold tabular-nums">{breakdown.unassigned}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Desde (Origen)</label>
                <select
                  value={fromLoc}
                  onChange={(e) => setFromLoc(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {breakdown.unassigned > 0 && (
                    <option value={UNASSIGNED_LOC_KEY}>
                      Sin ubicar ({breakdown.unassigned})
                    </option>
                  )}
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc} ({breakdown.byLocation[loc] || 0})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Hacia (Destino)</label>
                <select
                  value={toLoc}
                  onChange={(e) => setToLoc(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc} ({breakdown.byLocation[loc] || 0})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label className="text-slate-400">Piezas a mover</label>
                {availableInFrom > 0 && (
                  <button
                    type="button"
                    onClick={() => setQty(String(availableInFrom))}
                    className="font-mono text-[11px] font-bold text-cyan-400 hover:underline"
                  >
                    Mover todas ({availableInFrom})
                  </button>
                )}
              </div>
              <input
                type="number"
                min="1"
                max={Math.max(1, availableInFrom)}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder={`Máx. ${availableInFrom}`}
                className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-cyan-300 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-2xl bg-slate-800 text-xs font-bold text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || !selectedProd}
            className="min-h-[44px] flex-1 rounded-2xl bg-cyan-600 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            {saving ? 'Moviendo...' : 'Mover Piezas'}
          </button>
        </div>
      </form>
    </div>
  );
};
