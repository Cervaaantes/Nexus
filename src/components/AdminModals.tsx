import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  Check,
  Copy,
  Database,
  Landmark,
  Layers,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  Vault,
  X,
} from 'lucide-react';
import type {
  BusinessId,
  CajaMovimiento,
  ComboComponent,
  Entrada,
  Expense,
  ExpenseCategory,
  ExpenseUnit,
  Product,
  Sale,
} from '../types/pos';
import { EXPENSE_CATEGORIES, EXPENSE_UNITS } from '../types/pos';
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
import { ActionMenu } from './ActionMenu';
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
        className="nexus-modal-card max-h-[88vh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl border p-6"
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
              {!categoria && <option value="">Sin categoría</option>}
              {Boolean(categoria) && !categories.includes(categoria) && (
                <option value={categoria}>{categoria}</option>
              )}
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

  useEffect(() => {
    if (!open) {
      setEditing(null);
      setNewCat('');
    } else if (editing && !categories.includes(editing)) {
      setEditing(null);
    }
  }, [open, editing, categories]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="nexus-modal-card w-full max-w-sm space-y-4 rounded-3xl border p-5">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-400">
              <Layers className="h-4 w-4" />
            </span>
            <h3 className="font-display text-sm font-bold text-white">Categorías</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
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
                  <ActionMenu
                    size="xs"
                    ariaLabel={`Opciones de categoría ${c}`}
                    items={[
                      {
                        label: 'Editar',
                        icon: <Pencil className="h-3.5 w-3.5" />,
                        onClick: () => {
                          setEditing(c);
                          setEditVal(c);
                        },
                        tone: 'indigo',
                      },
                      {
                        label: 'Eliminar',
                        icon: <Trash2 className="h-3.5 w-3.5" />,
                        onClick: () => onDelete(c),
                        tone: 'danger',
                      },
                    ]}
                  />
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

/* 3. Expense Modal (With Insumos Category, Units Dropdown & Auto-Reset) */

export const ExpenseModal: React.FC<{
  open: boolean;
  editingExpense: Expense | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    concepto: string;
    categoria: ExpenseCategory;
    cantidad?: number;
    unidad?: string;
    monto: number;
  }) => Promise<boolean>;
}> = ({ open, editingExpense, onClose, onSave }) => {
  const [concepto, setConcepto] = useState('');
  const [categoria, setCategoria] = useState<ExpenseCategory>('Insumos');
  const [cantidad, setCantidad] = useState('');
  const [unidad, setUnidad] = useState<ExpenseUnit>('pz');
  const [monto, setMonto] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setConcepto(editingExpense?.concepto || '');
      const existingCat = editingExpense?.categoria as ExpenseCategory | undefined;
      setCategoria(
        existingCat && EXPENSE_CATEGORIES.includes(existingCat) ? existingCat : 'Insumos'
      );
      const existingQty = Number(editingExpense?.cantidad || 0);
      setCantidad(existingQty > 0 ? String(existingQty) : '');
      const existingUnit = editingExpense?.unidad as ExpenseUnit | undefined;
      setUnidad(existingUnit && EXPENSE_UNITS.includes(existingUnit) ? existingUnit : 'pz');
      setMonto(editingExpense ? String(editingExpense.monto) : '');
      setSaving(false);
    } else {
      setConcepto('');
      setCategoria('Insumos');
      setCantidad('');
      setUnidad('pz');
      setMonto('');
    }
  }, [open, editingExpense]);

  if (!open) return null;

  const parsedQty = parseFloat(cantidad);
  const parsedAmount = parseFloat(monto);
  const hasQty = Number.isFinite(parsedQty) && parsedQty > 0;
  const unitCostPreview =
    hasQty && Number.isFinite(parsedAmount) && parsedAmount > 0
      ? parsedAmount / parsedQty
      : null;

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
        cantidad: hasQty ? parsedQty : undefined,
        unidad: hasQty ? unidad : undefined,
        monto: amount,
      });
      if (ok) {
        setConcepto('');
        setCategoria('Insumos');
        setCantidad('');
        setUnidad('pz');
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
        className="nexus-modal-card w-full max-w-sm space-y-4 rounded-3xl border p-6"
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
              required
              autoFocus
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Cantidad</label>
              <input
                type="number"
                step="any"
                min="0"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                placeholder="0"
                className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-white focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Unidad</label>
              <select
                value={unidad}
                onChange={(e) => setUnidad(e.target.value as ExpenseUnit)}
                className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm font-semibold uppercase text-white focus:border-rose-500 focus:outline-none"
              >
                {EXPENSE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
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
            {unitCostPreview !== null && (
              <p className="mt-1 text-[11px] font-medium text-slate-400">
                Costo unitario:{' '}
                <span className="font-mono font-bold text-rose-300">
                  {formatCurrency(unitCostPreview)} / {unidad.toUpperCase()}
                </span>
              </p>
            )}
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
        className="nexus-modal-card w-full max-w-sm space-y-4 rounded-3xl border p-6"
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
  const [activeTool, setActiveTool] = useState<'movimiento' | 'arqueo'>('movimiento');

  useEffect(() => {
    if (open) {
      setFondoInicial(localStorage.getItem(storageKey) || '0.00');
      setBlindCount('');
      setBlindDiff(null);
      setMovConcepto('');
      setMovMonto('');
      setActiveTool('movimiento');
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
      <div className="nexus-modal-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border">
        {/* Executive Header + Balance Focal Hero */}
        <div className="nexus-vault-banner border-b border-white/[0.07] px-5 pb-4 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Vault className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold tracking-tight text-white">
                  Caja Chica
                </h3>
                <p className="text-[11px] font-medium text-slate-400">
                  {getBusinessLabel(business)} · Turno de hoy
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="block text-[11px] font-semibold text-slate-400">
                Efectivo esperado en caja
              </span>
              <span className="mt-0.5 block font-mono text-2xl font-bold text-amber-400 tabular-nums sm:text-3xl">
                {formatCurrency(totalEsperado)}
              </span>
            </div>
            <div className="sm:w-44">
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Fondo inicial ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={fondoInicial}
                onChange={(e) => handleSaveFondo(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/[0.08] bg-slate-950/90 px-3 font-mono text-sm font-bold text-emerald-400 tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5 sm:px-6">
          {/* Hairline Financial Breakdown (No Nested Cards) */}
          <div className="grid grid-cols-3 divide-x divide-white/[0.07] border-b border-white/[0.07] pb-3.5 text-center sm:text-left">
            <div className="pr-2.5">
              <span className="block text-[11px] text-slate-400">Efectivo</span>
              <span className="mt-0.5 block font-mono text-sm font-bold text-white tabular-nums">
                {formatCurrency(efectivoHoy)}
              </span>
            </div>
            <div className="px-2.5">
              <span className="block text-[11px] text-slate-400">Tarjeta</span>
              <span className="mt-0.5 block font-mono text-sm font-bold text-indigo-400 tabular-nums">
                {formatCurrency(tarjetaHoy)}
              </span>
            </div>
            <div className="pl-2.5">
              <span className="block text-[11px] text-slate-400">SPEI</span>
              <span className="mt-0.5 block font-mono text-sm font-bold text-cyan-400 tabular-nums">
                {formatCurrency(transferHoy)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3.5 text-xs">
            <div className="flex items-center gap-1.5">
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-slate-400">Ingresos:</span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                +{formatCurrency(ingresosExtra)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <ArrowUpRight className="h-3.5 w-3.5 text-rose-400" />
              <span className="text-slate-400">Retiros:</span>
              <span className="font-mono font-bold text-rose-400 tabular-nums">
                -{formatCurrency(retirosHoy)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Gastos:</span>
              <span className="font-mono font-semibold text-slate-200 tabular-nums">
                {formatCurrency(gastosHoy)}
              </span>
            </div>
          </div>

          {/* Segmented Operation Switch */}
          <div className="flex items-center gap-1 rounded-2xl border border-white/[0.07] bg-slate-950/75 p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTool('movimiento')}
              className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-bold whitespace-nowrap transition-all ${
                activeTool === 'movimiento'
                  ? 'btn-premium-indigo text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Movimientos</span>
              {todayMovs.length > 0 && (
                <span className="font-mono text-[10px] opacity-80 tabular-nums">
                  ({todayMovs.length})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('arqueo')}
              className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-bold whitespace-nowrap transition-all ${
                activeTool === 'arqueo'
                  ? 'btn-premium-amber text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>Arqueo Ciego</span>
            </button>
          </div>

          {activeTool === 'movimiento' ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={movConcepto}
                  onChange={(e) => setMovConcepto(e.target.value)}
                  placeholder="Concepto del movimiento..."
                  className="h-10 min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-slate-950/90 px-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="number"
                  step="0.01"
                  value={movMonto}
                  onChange={(e) => setMovMonto(e.target.value)}
                  placeholder="$0.00"
                  className="h-10 w-28 rounded-xl border border-white/[0.08] bg-slate-950/90 px-3 font-mono text-xs font-bold text-white tabular-nums focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleAddMov('Ingreso')}
                  className="btn-premium-emerald flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-white transition-all active:scale-[0.99]"
                >
                  <ArrowDownLeft className="h-3.5 w-3.5" />
                  <span>Ingreso</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleAddMov('Retiro')}
                  className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-all hover:bg-rose-500 active:scale-[0.99]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  <span>Retiro</span>
                </button>
              </div>

              {todayMovs.length > 0 && (
                <div className="max-h-28 divide-y divide-white/[0.06] overflow-y-auto border-t border-white/[0.07] pt-1">
                  {todayMovs.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-slate-300">{m.concepto}</span>
                      <span
                        className={`shrink-0 font-mono font-bold tabular-nums ${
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
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] text-slate-400">
                Ingresa el efectivo físico contado en caja para verificar diferencias al instante.
              </p>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={blindCount}
                  onChange={(e) => setBlindCount(e.target.value)}
                  placeholder="Efectivo contado ($)"
                  className="h-11 flex-1 rounded-xl border border-white/[0.08] bg-slate-950/90 px-3 font-mono text-sm font-bold text-amber-300 tabular-nums focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleBlindDrop}
                  className="btn-premium-amber h-11 rounded-xl px-4 text-xs font-bold text-white"
                >
                  Validar
                </button>
              </div>
              {blindDiff !== null && (
                <div
                  className={`rounded-xl border px-3 py-2.5 text-center font-mono text-xs font-bold tabular-nums ${
                    Math.abs(blindDiff) < 0.01
                      ? 'border-emerald-500/30 bg-emerald-950/50 text-emerald-300'
                      : blindDiff > 0
                        ? 'border-amber-500/30 bg-amber-950/50 text-amber-300'
                        : 'border-rose-500/30 bg-rose-950/50 text-rose-300'
                  }`}
                >
                  {Math.abs(blindDiff) < 0.01
                    ? 'Cuadre perfecto ($0.00 de diferencia)'
                    : blindDiff > 0
                      ? `Sobrante: +${formatCurrency(blindDiff)}`
                      : `Faltante: -${formatCurrency(Math.abs(blindDiff))}`}
                </div>
              )}
            </div>
          )}

          {/* Footer CTA */}
          <div className="flex gap-2 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={handleSendCorteWhatsApp}
              className="btn-premium-emerald flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-white transition-all active:scale-[0.99]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Enviar Corte WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-2xl border border-white/[0.07] bg-slate-800/80 px-4 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 6. Transfer SPEI Modal (Executive Private-Banking Pass + QR) */
export const TransferModal: React.FC<{
  open: boolean;
  business: BusinessId;
  onClose: () => void;
  onNotify: (msg: string) => void;
}> = ({ open, business, onClose, onNotify }) => {
  const [copiedField, setCopiedField] = useState<'clabe' | 'account' | null>(null);

  useEffect(() => {
    if (!open) setCopiedField(null);
  }, [open]);

  if (!open) return null;

  const info = BANK_DATA[business];
  const formattedClabe = info.clabe.replace(/(.{4})/g, '$1 ').trim();

  const handleCopy = (field: 'clabe' | 'account', value: string, label: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedField(field);
    onNotify(`${label} copiada al portapapeles.`);
    setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 1800);
  };

  const shareSpei = () => {
    const accountLine = info.account ? `\nCuenta: ${info.account}` : '';
    const msg = `*DATOS SPEI - ${getBusinessLabel(business)}*\n\nInstitución: ${info.bank}\nBeneficiario: ${info.owner}${accountLine}\nCLABE: ${info.clabe}\n\nEnvíanos tu comprobante. ¡Gracias!`;
    openWhatsAppUrl(msg, null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="nexus-modal-card w-full max-w-sm overflow-hidden rounded-3xl border">
        {/* Executive Header */}
        <div className="nexus-spei-banner flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <Landmark className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate font-display text-sm font-bold tracking-tight text-white">
                Transferencia SPEI
              </h3>
              <p className="truncate text-[11px] font-medium text-slate-400">
                {getBusinessLabel(business)} · Pago directo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Precision QR Mat */}
          <div className="flex flex-col items-center">
            <div className="relative rounded-2xl bg-white p-3 shadow-lg ring-1 ring-slate-950/10">
              <QrPreview value={info.clabe} alt="QR SPEI" />
            </div>
            <span className="mt-2.5 text-[11px] font-medium text-slate-400">
              Escanea desde tu app bancaria o copia la CLABE
            </span>
          </div>

          {/* Hairline Banking Ledger */}
          <div className="divide-y divide-white/[0.07] border-y border-white/[0.07] text-xs">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-slate-400">Institución</span>
              <span className="font-semibold text-white">{info.bank}</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-slate-400">Beneficiario</span>
              <span className="text-right font-semibold text-slate-200">{info.owner}</span>
            </div>
            {info.account && (
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-slate-400">Cuenta</span>
                <button
                  type="button"
                  onClick={() => handleCopy('account', info.account!, 'Cuenta')}
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-amber-400 tabular-nums transition-opacity hover:opacity-80"
                  title="Copiar número de cuenta"
                >
                  <span>{info.account}</span>
                  {copiedField === 'account' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 opacity-65" />
                  )}
                </button>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-slate-400">CLABE</span>
              <button
                type="button"
                onClick={() => handleCopy('clabe', info.clabe, 'CLABE')}
                className="inline-flex items-center gap-1.5 text-right font-mono text-[13px] font-bold tracking-wide text-cyan-400 tabular-nums transition-opacity hover:opacity-80"
                title="Copiar CLABE"
              >
                <span>{formattedClabe}</span>
                {copiedField === 'clabe' ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 opacity-70" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={shareSpei}
              className="btn-premium-emerald flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold text-white transition-all active:scale-[0.99]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Enviar ficha por WhatsApp</span>
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopy('clabe', info.clabe, 'CLABE')}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-cyan-500/25 bg-cyan-500/10 text-xs font-bold text-cyan-400 transition-colors hover:bg-cyan-500/20"
              >
                {copiedField === 'clabe' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">CLABE copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar CLABE</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-white/[0.07] bg-slate-800/80 px-4 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              >
                Cerrar
              </button>
            </div>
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
      <div className="nexus-modal-card w-full max-w-sm overflow-hidden rounded-3xl border">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-400">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-white">Menú QR</h3>
              <p className="text-[11px] font-medium text-slate-400">
                {getBusinessLabel(business)} · Carta digital
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-center">
          <div className="mx-auto flex w-fit justify-center rounded-2xl bg-white p-3 shadow-lg ring-1 ring-slate-950/10">
            <QrPreview value={url} alt="Menú QR" />
          </div>

          <div className="text-left">
            <label className="mb-1.5 block text-xs font-medium text-slate-400">
              Enlace de Carta / Menú
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="h-11 w-full rounded-2xl border border-white/[0.08] bg-slate-950/90 px-3 text-center font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onSaveUrl(url.trim())}
              className="btn-premium-indigo min-h-[44px] flex-1 rounded-2xl text-xs font-bold text-white"
            >
              Guardar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-2xl border border-white/[0.07] bg-slate-800/80 px-4 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              Cerrar
            </button>
          </div>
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
      <div className="nexus-modal-card w-full max-w-sm space-y-4 rounded-3xl border p-5">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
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

        <div className="flex justify-between gap-2 border-t border-white/[0.07] pt-3">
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
              className="btn-premium-indigo min-h-[42px] rounded-xl px-4 text-xs font-bold text-white"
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
      <div className="nexus-modal-card w-full max-w-sm space-y-3 rounded-3xl border p-5">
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
