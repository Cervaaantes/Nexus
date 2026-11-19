import React, { useEffect, useState } from 'react';
import { Check, Copy, Database, Layers, MessageCircle, Pencil, Plus, Trash2, Vault, X } from 'lucide-react';
import type {
  BusinessId,
  CajaMovimiento,
  ComboComponent,
  Entrada,
  Expense,
  ExpenseCategory,
  Product,
  Sale,
} from '../types/pos';
import { EXPENSE_CATEGORIES } from '../types/pos';
import {
  BANK_DATA,
  formatCurrency,
  getBusinessLabel,
  getCostPrice,
  getLocalDateKey,
  getSalePrice,
  isItemCombo,
  isItemPrepared,
  isItemUnlimited,
  openWhatsAppUrl,
} from '../utils/posHelpers';
import { QrPreview } from './QrPreview';

/* 1. Product Create / Edit Modal */
export const ProductModal: React.FC<{
  open: boolean;
  editingProduct: Product | null;
  products: Product[];
  categories: string[];
  onClose: () => void;
  onOpenManageCategories: () => void;
  onSave: (payload: {
    id?: string;
    nombre: string;
    codigo: string;
    categoria: string;
    precioCosto: number;
    precioVenta: number;
    stockMinimo: number;
    isUnlimited: boolean;
    isPrepared: boolean;
    allowedOptionIds: string[];
    isCombo: boolean;
    comboItems: ComboComponent[];
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}> = ({
  open,
  editingProduct,
  products,
  categories,
  onClose,
  onOpenManageCategories,
  onSave,
  onDelete,
}) => {
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [categoria, setCategoria] = useState(categories[0] || 'General');
  const [cost, setCost] = useState('');
  const [price, setPrice] = useState('');
  const [stockMin, setStockMin] = useState('5');
  const [unlimited, setUnlimited] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [allowedIds, setAllowedIds] = useState<string[]>([]);
  const [isCombo, setIsCombo] = useState(false);
  const [comboItems, setComboItems] = useState<ComboComponent[]>([]);
  const [comboPickId, setComboPickId] = useState('');
  const [comboPickQty, setComboPickQty] = useState('1');
  const [comboError, setComboError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const comboActive = Boolean(editingProduct && isItemCombo(editingProduct));
      setNombre(editingProduct?.nombre || '');
      setCodigo(editingProduct?.codigo || '');
      setCategoria(editingProduct?.categoria || categories[0] || 'General');
      setCost(editingProduct ? String(getCostPrice(editingProduct)) : '');
      setPrice(editingProduct ? String(getSalePrice(editingProduct)) : '');
      setStockMin(String(editingProduct?.stockMinimo ?? 5));
      setUnlimited(
        Boolean(
          editingProduct &&
            !comboActive &&
            isItemUnlimited(editingProduct) &&
            !isItemPrepared(editingProduct)
        )
      );
      setPrepared(Boolean(editingProduct && !comboActive && isItemPrepared(editingProduct)));
      setAllowedIds(editingProduct?.allowedOptionIds || []);
      setIsCombo(comboActive);
      setComboItems(
        editingProduct?.comboItems ? editingProduct.comboItems.map((c) => ({ ...c })) : []
      );
      setComboPickId('');
      setComboPickQty('1');
      setComboError('');
      setSaving(false);
    }
  }, [open, editingProduct, categories]);

  if (!open) return null;

  const baseOptions = products.filter(
    (p) => !p.isRecipe && !isItemPrepared(p) && !isItemCombo(p) && p.id !== editingProduct?.id
  );

  const estimatedComboCost = comboItems.reduce((acc, ci) => {
    const p = products.find((x) => x.id === ci.productId);
    return acc + (p ? getCostPrice(p) : 0) * ci.qty;
  }, 0);

  const handleAddComboItem = () => {
    if (!comboPickId) return;
    const prod = baseOptions.find((p) => p.id === comboPickId);
    if (!prod) return;
    const qty = Math.max(1, parseInt(comboPickQty || '1', 10) || 1);
    setComboItems((prev) => {
      const idx = prev.findIndex((c) => c.productId === prod.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { productId: prod.id, nombre: prod.nombre, qty }];
    });
    setComboPickId('');
    setComboPickQty('1');
    setComboError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const salePrice = parseFloat(price);
    if (!nombre.trim() || !salePrice || salePrice <= 0 || saving) return;
    if (isCombo && comboItems.length === 0) {
      setComboError('Agrega al menos 1 producto base al combo.');
      return;
    }
    setSaving(true);
    try {
      const parsedCost = parseFloat(cost || '0') || 0;
      const effectiveCost = isCombo && parsedCost <= 0 ? estimatedComboCost : parsedCost;
      await onSave({
        id: editingProduct?.id,
        nombre: nombre.trim(),
        codigo: codigo.trim(),
        categoria,
        precioCosto: effectiveCost,
        precioVenta: salePrice,
        stockMinimo: parseInt(stockMin || '5', 10) || 5,
        isUnlimited: isCombo ? false : unlimited,
        isPrepared: isCombo ? false : prepared,
        allowedOptionIds: !isCombo && prepared ? allowedIds : [],
        isCombo,
        comboItems: isCombo ? comboItems : [],
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="max-h-[88vh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-base font-bold text-indigo-400">
            {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="text"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Nombre *"
          required
          className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />

        <input
          type="text"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="Código de barras"
          className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
        />

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-slate-400">Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {!categories.includes(categoria) && <option value={categoria}>{categoria}</option>}
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={onOpenManageCategories}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-700 bg-slate-800 text-indigo-400 hover:bg-slate-700"
            title="Gestionar categorías"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs text-slate-400">
              {isCombo ? 'Costo ref. ($)' : 'Costo ($)'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder={isCombo ? estimatedComboCost.toFixed(2) : '0.00'}
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Venta ($) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              required
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-indigo-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {!isCombo && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-amber-400">
              <input
                type="checkbox"
                checked={unlimited}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUnlimited(checked);
                  if (checked) {
                    setPrepared(false);
                    setIsCombo(false);
                  }
                }}
                className="h-4 w-4 accent-amber-500"
              />
              <span>Ilimitado</span>
            </label>
            {!unlimited && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Stock mín:</span>
                <input
                  type="number"
                  min="0"
                  value={stockMin}
                  onChange={(e) => setStockMin(e.target.value)}
                  className="h-10 w-20 rounded-xl border border-slate-800 bg-slate-950 text-center font-mono text-xs font-bold text-rose-400"
                />
              </div>
            )}
          </div>
        )}

        <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-emerald-400">
            <input
              type="checkbox"
              checked={prepared}
              onChange={(e) => {
                const checked = e.target.checked;
                setPrepared(checked);
                if (checked) {
                  setUnlimited(false);
                  setIsCombo(false);
                }
              }}
              className="h-4 w-4 accent-emerald-500"
            />
            <span>Es Preparado (elige base al vender)</span>
          </label>
          {prepared && (
            <div className="max-h-28 space-y-1 overflow-y-auto border-t border-slate-800 pt-2">
              {baseOptions.map((bp) => (
                <label
                  key={bp.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs text-slate-200 hover:bg-slate-900"
                >
                  <input
                    type="checkbox"
                    checked={allowedIds.includes(bp.id)}
                    onChange={(e) =>
                      setAllowedIds((prev) =>
                        e.target.checked ? [...prev, bp.id] : prev.filter((id) => id !== bp.id)
                      )
                    }
                    className="h-3.5 w-3.5 accent-indigo-500"
                  />
                  <span>{bp.nombre}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-indigo-400">
            <input
              type="checkbox"
              checked={isCombo}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsCombo(checked);
                if (checked) {
                  setUnlimited(false);
                  setPrepared(false);
                }
                setComboError('');
              }}
              className="h-4 w-4 accent-indigo-500"
            />
            <Layers className="h-3.5 w-3.5" />
            <span>Es Combo / Paquete (descuenta ingredientes)</span>
          </label>

          {isCombo && (
            <div className="space-y-2.5 border-t border-slate-800 pt-2.5">
              <div className="flex gap-1.5">
                <select
                  value={comboPickId}
                  onChange={(e) => setComboPickId(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Elegir producto...</option>
                  {baseOptions.map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {bp.nombre} ({isItemUnlimited(bp) ? '∞' : `${bp.stockTotal || 0} pzs`})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={comboPickQty}
                  onChange={(e) => setComboPickQty(e.target.value)}
                  aria-label="Cantidad por combo"
                  className="h-10 w-14 rounded-xl border border-slate-800 bg-slate-900 text-center font-mono text-xs font-bold text-white focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddComboItem}
                  className="flex h-10 items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Agregar</span>
                </button>
              </div>

              {comboItems.length === 0 ? (
                <p className="py-1 text-center text-[11px] text-slate-500">
                  Agrega los productos que incluye este paquete.
                </p>
              ) : (
                <div className="max-h-32 space-y-1 overflow-y-auto">
                  {comboItems.map((ci) => {
                    const compProd = products.find((p) => p.id === ci.productId);
                    return (
                      <div
                        key={ci.productId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-semibold text-slate-200">
                          <span className="font-mono font-bold text-indigo-400">{ci.qty}x</span>{' '}
                          {compProd?.nombre || ci.nombre}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setComboItems((prev) =>
                              prev.filter((item) => item.productId !== ci.productId)
                            )
                          }
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-rose-400 hover:bg-slate-800"
                          aria-label="Quitar componente"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Costo estimado:{' '}
                  <strong className="font-mono text-amber-300">
                    {formatCurrency(estimatedComboCost)}
                  </strong>
                </span>
                {estimatedComboCost > 0 && (
                  <button
                    type="button"
                    onClick={() => setCost(estimatedComboCost.toFixed(2))}
                    className="font-bold text-indigo-400 hover:underline"
                  >
                    Aplicar costo
                  </button>
                )}
              </div>

              {comboError && (
                <p className="text-[11px] font-semibold text-rose-400">{comboError}</p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
          {editingProduct && (
            <button
              type="button"
              onClick={() => void onDelete(editingProduct.id)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white"
              title="Eliminar"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl bg-slate-800 px-4 text-xs font-bold text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-500"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

/* 2. Manage Categories Modal */
export const ManageCategoriesModal: React.FC<{
  open: boolean;
  categories: string[];
  onClose: () => void;
  onAdd: (name: string) => void;
  onRename: (oldName: string, newName: string) => void;
  onDelete: (name: string) => void;
}> = ({ open, categories, onClose, onAdd, onRename, onDelete }) => {
  const [newCat, setNewCat] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-indigo-400">Categorías</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newCat.trim()) return;
            onAdd(newCat.trim());
            setNewCat('');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Nueva categoría..."
            className="h-11 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-500"
          >
            Agregar
          </button>
        </form>

        <div className="max-h-56 space-y-1.5 overflow-y-auto">
          {categories.map((c) => (
            <div
              key={c}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-xs"
            >
              {editing === c ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editVal.trim()) onRename(c, editVal.trim());
                    setEditing(null);
                  }}
                  className="flex flex-1 gap-1.5"
                >
                  <input
                    type="text"
                    value={editVal}
                    onChange={(e) => setEditVal(e.target.value)}
                    autoFocus
                    className="h-8 flex-1 rounded-lg border border-indigo-500 bg-slate-900 px-2 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </form>
              ) : (
                <>
                  <span className="font-bold text-white">{c}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(c);
                        setEditVal(c);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-indigo-400 hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(c)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-400 hover:bg-slate-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};

/* 3. Expense Modal (With Insumos Category & Auto-Reset) */
export const ExpenseModal: React.FC<{
  open: boolean;
  editingExpense: Expense | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    concepto: string;
    categoria: ExpenseCategory;
    monto: number;
  }) => Promise<boolean>;
}> = ({ open, editingExpense, onClose, onSave }) => {
  const [concepto, setConcepto] = useState('');
  const [categoria, setCategoria] = useState<ExpenseCategory>('Insumos');
  const [monto, setMonto] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setConcepto(editingExpense?.concepto || '');
      const existingCat = editingExpense?.categoria as ExpenseCategory | undefined;
      setCategoria(
        existingCat && EXPENSE_CATEGORIES.includes(existingCat) ? existingCat : 'Insumos'
      );
      setMonto(editingExpense ? String(editingExpense.monto) : '');
      setSaving(false);
    } else {
      setConcepto('');
      setCategoria('Insumos');
      setMonto('');
    }
  }, [open, editingExpense]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(monto);
    if (!concepto.trim() || !amount || amount <= 0 || saving) return;
    setSaving(true);
    try {
      const ok = await onSave({
        id: editingExpense?.id,
        concepto: concepto.trim(),
        categoria,
        monto: amount,
      });
      if (ok) {
        setConcepto('');
        setCategoria('Insumos');
        setMonto('');
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-rose-400">
            {editingExpense ? 'Editar Gasto' : 'Registrar Gasto'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value as ExpenseCategory)}
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm font-semibold text-white focus:border-rose-500 focus:outline-none"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Concepto *</label>
            <input
              type="text"
              value={concepto}
              onChange={(e) => setConcepto(e.target.value)}
              placeholder="Ej. Hielo, vasos, luz, renta..."
              required
              autoFocus
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Monto ($) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="0.00"
              required
              className="h-12 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-base font-bold text-rose-400 focus:border-rose-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-2xl bg-slate-800 text-xs font-bold text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] flex-1 rounded-2xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-500"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 4. Edit Entrada Modal */
export const EditEntradaModal: React.FC<{
  entrada: Entrada | null;
  onClose: () => void;
  onSave: (entrada: Entrada, newQty: number, newCost: number) => Promise<void>;
}> = ({ entrada, onClose, onSave }) => {
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (entrada) {
      setQty(String(entrada.cantidad || 0));
      setCost(String(entrada.costoUnitario ?? entrada.costo ?? 0));
      setSaving(false);
    }
  }, [entrada]);

  if (!entrada) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nq = parseInt(qty || '0', 10);
    const nc = parseFloat(cost || '0');
    if (nq < 0 || nc < 0 || saving) return;
    setSaving(true);
    try {
      await onSave(entrada, nq, nc);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-indigo-400">Editar Entrada</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Producto</label>
            <input
              type="text"
              readOnly
              value={entrada.productoNombre}
              className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950/60 px-3 text-xs text-slate-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Cantidad</label>
              <input
                type="number"
                min="0"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-emerald-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Costo ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-white"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] flex-1 rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-500"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 5. Caja Chica Modal (+ WhatsApp Shift Summary) */
export const CajaModal: React.FC<{
  open: boolean;
  business: BusinessId;
  sales: Sale[];
  cajaMovs: CajaMovimiento[];
  expenses: Expense[];
  onClose: () => void;
  onAddMovement: (tipo: 'Ingreso' | 'Retiro', concepto: string, monto: number) => Promise<void>;
}> = ({ open, business, sales, cajaMovs, expenses, onClose, onAddMovement }) => {
  const storageKey = `pos_caja_inicial_${business}`;
  const [fondoInicial, setFondoInicial] = useState('0.00');
  const [blindCount, setBlindCount] = useState('');
  const [blindDiff, setBlindDiff] = useState<number | null>(null);
  const [movConcepto, setMovConcepto] = useState('');
  const [movMonto, setMovMonto] = useState('');

  useEffect(() => {
    if (open) {
      setFondoInicial(localStorage.getItem(storageKey) || '0.00');
      setBlindCount('');
      setBlindDiff(null);
      setMovConcepto('');
      setMovMonto('');
    }
  }, [open, storageKey]);

  if (!open) return null;

  const todayKey = getLocalDateKey(new Date());
  let efectivoHoy = 0;
  let tarjetaHoy = 0;
  let transferHoy = 0;

  sales
    .filter((s) => getLocalDateKey(s.fecha) === todayKey)
    .forEach((s) => {
      if (s.paymentSplits && s.paymentSplits.length > 0) {
        s.paymentSplits.forEach((sp) => {
          if (sp.method === 'Efectivo') efectivoHoy += sp.amount || 0;
          else if (sp.method === 'Tarjeta') tarjetaHoy += sp.amount || 0;
          else if (sp.method === 'Transferencia') transferHoy += sp.amount || 0;
        });
      } else if (s.metodo === 'Efectivo') efectivoHoy += s.total || 0;
      else if (s.metodo === 'Tarjeta') tarjetaHoy += s.total || 0;
      else if (s.metodo === 'Transferencia') transferHoy += s.total || 0;
      else if (s.metodo === 'Crédito') efectivoHoy += s.abonoInicial || 0;
    });

  const todayMovs = cajaMovs.filter((m) => getLocalDateKey(m.fecha) === todayKey);
  let ingresosExtra = 0;
  todayMovs
    .filter((m) => m.tipo === 'Ingreso')
    .forEach((m) => {
      if (m.metodo === 'Tarjeta') tarjetaHoy += m.monto || 0;
      else if (m.metodo === 'Transferencia') transferHoy += m.monto || 0;
      else ingresosExtra += m.monto || 0;
    });
  const retirosHoy = todayMovs
    .filter((m) => m.tipo === 'Retiro')
    .reduce((a, m) => a + (m.monto || 0), 0);

  const gastosHoy = expenses
    .filter((g) => getLocalDateKey(g.fecha) === todayKey)
    .reduce((a, g) => a + (g.monto || 0), 0);

  const fondoNum = parseFloat(fondoInicial) || 0;
  const totalEsperado = fondoNum + efectivoHoy + ingresosExtra - retirosHoy;

  const handleSaveFondo = (val: string) => {
    setFondoInicial(val);
    localStorage.setItem(storageKey, val);
  };

  const handleBlindDrop = () => {
    const counted = parseFloat(blindCount || '0');
    setBlindDiff(counted - totalEsperado);
  };

  const handleAddMov = async (tipo: 'Ingreso' | 'Retiro') => {
    const m = parseFloat(movMonto || '0');
    if (m <= 0) return;
    await onAddMovement(tipo, movConcepto.trim() || tipo, m);
    setMovConcepto('');
    setMovMonto('');
  };

  const handleSendCorteWhatsApp = () => {
    const msg =
      `*CORTE DE CAJA - ${getBusinessLabel(business)}*\n` +
      `Fecha: ${new Date().toLocaleDateString('es-MX')}\n` +
      `------------------------\n` +
      `Fondo inicial: ${formatCurrency(fondoNum)}\n` +
      `Efectivo ventas: ${formatCurrency(efectivoHoy)}\n` +
      `Tarjeta: ${formatCurrency(tarjetaHoy)}\n` +
      `SPEI: ${formatCurrency(transferHoy)}\n` +
      `Ingresos (+): ${formatCurrency(ingresosExtra)}\n` +
      `Retiros (-): ${formatCurrency(retirosHoy)}\n` +
      `Gastos del día: ${formatCurrency(gastosHoy)}\n` +
      `------------------------\n` +
      `*Efectivo esperado en caja:* ${formatCurrency(totalEsperado)}`;
    openWhatsAppUrl(msg, null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-amber-400">
            <Vault className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-white">Caja Chica</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Fondo Inicial ($)</label>
          <input
            type="number"
            step="0.01"
            value={fondoInicial}
            onChange={(e) => handleSaveFondo(e.target.value)}
            className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-emerald-400 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-xs">
          <div className="flex justify-between text-slate-400">
            <span>Efectivo Hoy</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {formatCurrency(efectivoHoy)}
            </span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Tarjeta Hoy</span>
            <span className="font-mono font-bold text-indigo-400 tabular-nums">
              {formatCurrency(tarjetaHoy)}
            </span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>SPEI Hoy</span>
            <span className="font-mono font-bold text-cyan-400 tabular-nums">
              {formatCurrency(transferHoy)}
            </span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Ingresos (+)</span>
            <span className="font-mono font-bold text-emerald-400 tabular-nums">
              {formatCurrency(ingresosExtra)}
            </span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Retiros (-)</span>
            <span className="font-mono font-bold text-rose-400 tabular-nums">
              {formatCurrency(retirosHoy)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-800 pt-2 font-bold text-white">
            <span>Total Esperado</span>
            <span className="font-mono text-sm text-amber-400 tabular-nums">
              {formatCurrency(totalEsperado)}
            </span>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-amber-500/30 bg-slate-950 p-3">
          <span className="block text-[11px] font-bold text-amber-400">Arqueo Ciego</span>
          <div className="flex gap-2">
            <input
              type="number"
              step="0.01"
              value={blindCount}
              onChange={(e) => setBlindCount(e.target.value)}
              placeholder="Efectivo contado"
              className="h-10 flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 font-mono text-xs font-bold text-amber-300 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleBlindDrop}
              className="h-10 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-500"
            >
              Validar
            </button>
          </div>
          {blindDiff !== null && (
            <p
              className={`rounded-xl p-2 text-center font-mono text-xs font-bold ${
                Math.abs(blindDiff) < 0.01
                  ? 'bg-emerald-950/60 text-emerald-300'
                  : blindDiff > 0
                    ? 'bg-amber-950/60 text-amber-300'
                    : 'bg-rose-950/60 text-rose-300'
              }`}
            >
              {Math.abs(blindDiff) < 0.01
                ? 'Cuadre perfecto'
                : blindDiff > 0
                  ? `Sobrante: +${formatCurrency(blindDiff)}`
                  : `Faltante: -${formatCurrency(Math.abs(blindDiff))}`}
            </p>
          )}
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950 p-3">
          <span className="block text-[11px] font-bold text-slate-400">Movimiento</span>
          <div className="flex gap-2">
            <input
              type="text"
              value={movConcepto}
              onChange={(e) => setMovConcepto(e.target.value)}
              placeholder="Concepto"
              className="h-10 flex-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-xs text-white"
            />
            <input
              type="number"
              step="0.01"
              value={movMonto}
              onChange={(e) => setMovMonto(e.target.value)}
              placeholder="Monto"
              className="h-10 w-24 rounded-xl border border-slate-800 bg-slate-900 px-2.5 font-mono text-xs font-bold text-white"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleAddMov('Ingreso')}
              className="min-h-[40px] flex-1 rounded-xl bg-emerald-600 text-xs font-bold text-white"
            >
              + Ingreso
            </button>
            <button
              type="button"
              onClick={() => void handleAddMov('Retiro')}
              className="min-h-[40px] flex-1 rounded-xl bg-rose-600 text-xs font-bold text-white"
            >
              - Retiro
            </button>
          </div>
        </div>

        {todayMovs.length > 0 && (
          <div className="max-h-24 space-y-1 overflow-y-auto">
            {todayMovs.map((m) => (
              <div
                key={m.id}
                className="flex justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs"
              >
                <span className="text-slate-300">{m.concepto}</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    m.tipo === 'Ingreso' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {m.tipo === 'Ingreso' ? '+' : '-'}
                  {formatCurrency(m.monto)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={handleSendCorteWhatsApp}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Corte WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-2xl bg-slate-800 px-4 text-xs font-bold text-slate-300"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

/* 6. Transfer SPEI Modal (Offline QR) */
export const TransferModal: React.FC<{
  open: boolean;
  business: BusinessId;
  onClose: () => void;
  onNotify: (msg: string) => void;
}> = ({ open, business, onClose, onNotify }) => {
  if (!open) return null;

  const info = BANK_DATA[business];

  const shareSpei = () => {
    const accountLine = info.account ? `\nCuenta: ${info.account}` : '';
    const msg = `*DATOS SPEI - ${getBusinessLabel(business)}*\n\nInstitución: ${info.bank}\nBeneficiario: ${info.owner}${accountLine}\nCLABE: ${info.clabe}\n\nEnvíanos tu comprobante. ¡Gracias!`;
    openWhatsAppUrl(msg, null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 text-center">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-cyan-400">
            Pago SPEI · {getBusinessLabel(business)}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto flex w-fit justify-center rounded-2xl border border-cyan-500/40 bg-white p-2">
          <QrPreview value={info.clabe} alt="QR SPEI" />
        </div>

        <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-left text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400">Institución</span>
            <span className="font-bold text-white">{info.bank}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Beneficiario</span>
            <span className="font-bold text-slate-200">{info.owner}</span>
          </div>
          {info.account && (
            <div className="flex justify-between">
              <span className="text-slate-400">Cuenta</span>
              <span className="font-mono font-bold text-amber-400">{info.account}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-800 pt-1.5">
            <span className="text-slate-400">CLABE</span>
            <span className="font-mono font-bold text-cyan-400">{info.clabe}</span>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={shareSpei}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Enviar por WhatsApp</span>
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(info.clabe);
                onNotify('CLABE copiada al portapapeles.');
              }}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-cyan-500/30 bg-slate-800 text-xs font-bold text-cyan-400"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copiar CLABE</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl bg-slate-800 px-4 text-xs font-bold text-slate-300"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 7. QR Menu Modal */
export const QrMenuModal: React.FC<{
  open: boolean;
  business: BusinessId;
  initialUrl: string;
  onSaveUrl: (url: string) => void;
  onClose: () => void;
}> = ({ open, business, initialUrl, onSaveUrl, onClose }) => {
  const [url, setUrl] = useState(initialUrl);

  useEffect(() => {
    if (open) {
      setUrl(
        initialUrl ||
          localStorage.getItem(`pos_qr_menu_link_${business}`) ||
          window.location.href
      );
    }
  }, [open, initialUrl, business]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 text-center">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-indigo-400">Menú QR</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto flex w-fit justify-center rounded-2xl border border-indigo-500/40 bg-white p-2">
          <QrPreview value={url} alt="Menú QR" />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Enlace de Carta / Menú</label>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-center font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onSaveUrl(url.trim())}
            className="min-h-[44px] flex-1 rounded-2xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-500"
          >
            Guardar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-2xl bg-slate-800 px-4 text-xs font-bold text-slate-300"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

/* 8. Logo Customization Modal */
export const LogoModal: React.FC<{
  open: boolean;
  currentUrl: string;
  onSave: (dataUrlOrHttp: string) => void;
  onReset: () => void;
  onClose: () => void;
}> = ({ open, currentUrl, onSave, onReset, onClose }) => {
  const [urlInput, setUrlInput] = useState(currentUrl);

  useEffect(() => {
    if (open) setUrlInput(currentUrl);
  }, [open, currentUrl]);

  if (!open) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        onSave(ev.target.result);
        onClose();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-indigo-400">Logo del Negocio</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-400">Subir imagen local</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="w-full rounded-2xl border border-slate-800 bg-slate-950 p-2.5 text-slate-300"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-400">O enlace de imagen</label>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://..."
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs text-white"
            />
          </div>
        </div>

        <div className="flex justify-between gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="min-h-[42px] rounded-xl bg-slate-800 px-3 text-xs font-bold text-rose-400"
          >
            Restablecer
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl bg-slate-800 px-3 text-xs font-bold text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                if (urlInput.trim()) {
                  onSave(urlInput.trim());
                  onClose();
                }
              }}
              className="min-h-[42px] rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white"
            >
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 9. Firebase JSON Config Modal */
export const ConfigModal: React.FC<{
  open: boolean;
  currentConfigJson: string;
  onSave: (jsonStr: string) => void;
  onClose: () => void;
  onCopied: () => void;
}> = ({ open, currentConfigJson, onSave, onClose, onCopied }) => {
  const [text, setText] = useState(currentConfigJson);

  useEffect(() => {
    if (open) setText(currentConfigJson);
  }, [open, currentConfigJson]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-3 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-indigo-400">
            <Database className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-white">Configuración DB</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <textarea
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-2xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-emerald-400 focus:border-indigo-500 focus:outline-none"
        />

        <div className="flex justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(text);
              onCopied();
            }}
            className="min-h-[42px] rounded-xl bg-slate-800 px-3 text-xs font-bold text-indigo-400"
          >
            Copiar JSON
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl bg-slate-800 px-3 text-xs font-bold text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onSave(text)}
              className="min-h-[42px] rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white"
            >
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
