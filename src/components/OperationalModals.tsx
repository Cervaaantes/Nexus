import React, { useEffect, useState } from 'react';
import {
  Check,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import type { BusinessId, Customer, Product, Sale, SaleItem } from '../types/pos';
import {
  buildDebtWhatsAppMessage,
  buildSaleWhatsAppMessage,
  formatCurrency,
  getFormattedTicketCode,
  getSalePrice,
  isItemPrepared,
  isItemUnlimited,
  normalizeTxt,
  openWhatsAppUrl,
} from '../utils/posHelpers';

/* 1. Custom Item Modal (Venta Libre) */
export const CustomItemModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onAdd: (name: string, price: number) => void;
}> = ({ open, onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setPrice('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseFloat(price);
    if (!p || p <= 0) return;
    onAdd(name.trim() || 'Venta Libre', p);
    setName('');
    setPrice('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-amber-400">Venta Libre</h3>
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
            <label className="mb-1 block text-xs text-slate-400">Concepto</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Servicio / Producto especial"
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Precio ($)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              required
              className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-base font-bold text-emerald-400 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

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
            className="min-h-[44px] flex-1 rounded-2xl bg-amber-600 text-xs font-bold text-white hover:bg-amber-500"
          >
            Agregar
          </button>
        </div>
      </form>
    </div>
  );
};

/* 2. Options Selector Modal (Preparados) */
export const OptionsSelectorModal: React.FC<{
  prepProduct: Product | null;
  products: Product[];
  onClose: () => void;
  onSelectOption: (prep: Product, opt: Product) => void;
}> = ({ prepProduct, products, onClose, onSelectOption }) => {
  if (!prepProduct) return null;

  let available = products.filter((p) => !p.isRecipe && !isItemPrepared(p));
  if (prepProduct.allowedOptionIds && prepProduct.allowedOptionIds.length > 0) {
    available = available.filter((p) => prepProduct.allowedOptionIds!.includes(p.id));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <h3 className="font-display text-sm font-bold text-amber-400">Elegir Base</h3>
            <p className="text-xs text-slate-300">{prepProduct.nombre}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {available.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No hay opciones asignadas a este preparado.
          </p>
        ) : (
          <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto">
            {available.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onSelectOption(prepProduct, opt);
                  onClose();
                }}
                className="flex min-h-[68px] flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 p-3 text-left transition-colors hover:border-amber-500 hover:bg-amber-500/10"
              >
                <span className="text-xs font-bold text-white">{opt.nombre}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {isItemUnlimited(opt) ? 'Ilimitado' : `${opt.stockTotal || 0} pzs`}
                </span>
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-2xl bg-slate-800 text-xs font-bold text-slate-300"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
};

/* 3. Table Modal (Nexus Bar only) */
export const TableModal: React.FC<{
  open: boolean;
  tablesState: Record<string, SaleItem[]>;
  activeTable: string;
  onSelectTable: (tableName: string) => void;
  onCreateTable: (tableName: string) => void;
  onClose: () => void;
}> = ({ open, tablesState, activeTable, onSelectTable, onCreateTable, onClose }) => {
  const [newTableName, setNewTableName] = useState('');

  useEffect(() => {
    if (open) setNewTableName('');
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-sm font-bold text-white">Mesas y Cuentas</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Cada mesa guarda su propio pedido abierto sin mezclarse hasta que lo cobras.
        </p>

        <div className="grid max-h-60 grid-cols-2 gap-2.5 overflow-y-auto sm:grid-cols-3">
          {Object.entries(tablesState).map(([name, items]) => {
            const count = items.reduce((acc, it) => acc + it.qty, 0);
            const sum = items.reduce((acc, it) => acc + it.price * it.qty, 0);
            const isActive = name === activeTable;

            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onSelectTable(name);
                  onClose();
                }}
                className={`flex min-h-[82px] flex-col justify-between rounded-2xl border p-3 text-left transition-colors ${
                  isActive
                    ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-700'
                }`}
              >
                <span className="truncate text-xs font-bold">{name}</span>
                <div>
                  <span
                    className={`block text-[11px] font-semibold ${
                      count > 0 ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {count > 0 ? `${count} arts.` : 'Libre'}
                  </span>
                  {count > 0 && (
                    <span className="font-mono text-xs font-bold text-white tabular-nums">
                      {formatCurrency(sum)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = newTableName.trim();
            if (!clean) return;
            onCreateTable(clean);
            setNewTableName('');
            onClose();
          }}
          className="flex gap-2 border-t border-slate-800 pt-3"
        >
          <input
            type="text"
            value={newTableName}
            onChange={(e) => setNewTableName(e.target.value)}
            placeholder="Nueva mesa o nombre (ej. Mesa 5)"
            className="h-11 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="flex h-11 items-center gap-1 rounded-xl bg-indigo-600 px-3.5 text-xs font-bold text-white hover:bg-indigo-500 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Crear</span>
          </button>
        </form>
      </div>
    </div>
  );
};

/* 4. Sale Detail & Refund Modal */
export const SaleDetailModal: React.FC<{
  sale: Sale | null;
  business: BusinessId;
  customers: Customer[];
  ticketSubtitle?: string;
  ticketFooter?: string;
  onClose: () => void;
  onRefund: (sale: Sale, quantities: Record<number, number>) => Promise<void>;
  onPrintSale?: (sale: Sale) => void;
}> = ({
  sale,
  business,
  customers,
  ticketSubtitle,
  ticketFooter,
  onClose,
  onRefund,
  onPrintSale,
}) => {
  const [refundMode, setRefundMode] = useState(false);
  const [refundQtyMap, setRefundQtyMap] = useState<Record<number, number>>({});
  const [phoneAsk, setPhoneAsk] = useState(false);
  const [phoneVal, setPhoneVal] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setRefundMode(false);
    setRefundQtyMap({});
    setPhoneAsk(false);
    setPhoneVal('');
    setSubmitting(false);
  }, [sale]);

  if (!sale) return null;

  const matchedCustomer = customers.find((c) => c.id === sale.clienteId);
  const savedPhone = matchedCustomer?.telefono?.replace(/\D/g, '') || '';

  const sendWhatsApp = (phone?: string | null) => {
    const msg = buildSaleWhatsAppMessage(sale, business, { ticketSubtitle, ticketFooter });
    openWhatsAppUrl(msg, phone);
  };

  const handleConfirmRefund = async () => {
    const totalPicked = Object.values(refundQtyMap).reduce((a, b) => a + b, 0);
    if (totalPicked <= 0 || submitting) return;
    setSubmitting(true);
    try {
      await onRefund(sale, refundQtyMap);
      setRefundMode(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="surface-card flex max-h-[90vh] w-full max-w-md flex-col space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3 className="font-display text-sm font-bold text-indigo-400">
            Ticket {getFormattedTicketCode(sale)}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400">Cliente</span>
            <span className="font-bold text-white">{sale.cliente || 'Cliente General'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Fecha</span>
            <span className="text-slate-300">
              {new Date(sale.fecha).toLocaleString('es-MX', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Método</span>
            <span className="font-bold text-indigo-400">
              {sale.metodo}
              {business === 'drinks' && sale.mesa ? ` · ${sale.mesa}` : ''}
            </span>
          </div>
          {sale.nota && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Nota</span>
              <span className="truncate font-medium text-slate-200">{sale.nota}</span>
            </div>
          )}
          {(sale.descuento || 0) > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-400">Descuento</span>
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                -{formatCurrency(sale.descuento || 0)}
              </span>
            </div>
          )}
          {sale.paymentSplits && sale.paymentSplits.length > 0 && (
            <div className="space-y-1 border-t border-slate-800/80 pt-1.5">
              {sale.paymentSplits.map((sp, i) => (
                <div key={i} className="flex justify-between text-[11px]">
                  <span className="text-slate-400">
                    Pago {sp.method === 'Transferencia' ? 'SPEI' : sp.method}
                  </span>
                  <span className="font-mono font-semibold text-indigo-300 tabular-nums">
                    {formatCurrency(sp.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-between border-t border-slate-800 pt-1.5 font-bold">
            <span className="text-slate-300">Total</span>
            <span className="font-mono text-sm text-emerald-400 tabular-nums">
              {formatCurrency(sale.total)}
            </span>
          </div>
          {(sale.pendiente || 0) > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-400">Pendiente</span>
              <span className="font-mono font-bold text-rose-400 tabular-nums">
                {formatCurrency(sale.pendiente)}
              </span>
            </div>
          )}
        </div>

        <div className="min-h-[120px] flex-1 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950 p-3">
          <p className="mb-2 text-[11px] font-bold text-slate-400">
            {refundMode ? 'Cantidad a devolver:' : 'Artículos:'}
          </p>
          <div className="divide-y divide-slate-800/80">
            {(sale.items || []).map((it, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-white">{it.nombre}</p>
                  <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {it.qty} × {formatCurrency(it.price)}
                  </p>
                </div>
                {refundMode ? (
                  <input
                    type="number"
                    min={0}
                    max={it.qty}
                    value={refundQtyMap[idx] ?? 0}
                    onChange={(e) => {
                      const v = Math.min(it.qty, Math.max(0, parseInt(e.target.value || '0', 10)));
                      setRefundQtyMap((prev) => ({ ...prev, [idx]: v }));
                    }}
                    className="h-9 w-16 rounded-xl border border-slate-700 bg-slate-900 text-center font-mono text-xs font-bold text-rose-400 focus:border-rose-500 focus:outline-none"
                  />
                ) : (
                  <span className="font-mono font-bold text-indigo-400 tabular-nums">
                    {formatCurrency(it.price * it.qty)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {!refundMode ? (
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => sendWhatsApp(savedPhone.length >= 10 ? savedPhone : null)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => setPhoneAsk((v) => !v)}
                className="min-h-[44px] flex-1 rounded-xl border border-emerald-500/30 bg-slate-800 text-xs font-bold text-emerald-400 hover:bg-slate-700"
              >
                A Número
              </button>
            </div>

            {phoneAsk && (
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={phoneVal}
                  onChange={(e) => setPhoneVal(e.target.value)}
                  placeholder="10 dígitos..."
                  className="h-10 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 font-mono text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => sendWhatsApp(phoneVal)}
                  className="h-10 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                >
                  Enviar
                </button>
              </div>
            )}

            <div className="flex gap-2 border-t border-slate-800 pt-2">
              {onPrintSale && (
                <button
                  type="button"
                  onClick={() => onPrintSale(sale)}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-950/50 text-xs font-bold text-indigo-300 hover:bg-indigo-900/50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Imprimir</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setRefundMode(true)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-950/60 text-xs font-bold text-rose-400 hover:bg-rose-900/60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Devolver</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 border-t border-slate-800 pt-2">
            <button
              type="button"
              onClick={() => setRefundMode(false)}
              className="min-h-[44px] flex-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmRefund()}
              className="min-h-[44px] flex-1 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {submitting ? 'Procesando...' : 'Reembolsar (NIP)'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* 5. Customer Create / Edit Modal */
export const CustomerModal: React.FC<{
  open: boolean;
  editingCustomer: Customer | null;
  prefillName?: string;
  onClose: () => void;
  onSave: (data: { id?: string; nombre: string; telefono: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}> = ({ open, editingCustomer, prefillName = '', onClose, onSave, onDelete }) => {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setNombre(editingCustomer ? editingCustomer.nombre : prefillName);
      setTelefono(editingCustomer?.telefono || '');
      setSaving(false);
    }
  }, [open, editingCustomer, prefillName]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({ id: editingCustomer?.id, nombre: nombre.trim(), telefono: telefono.trim() });
      setNombre('');
      setTelefono('');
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
          <h3 className="font-display text-sm font-bold text-indigo-400">
            {editingCustomer ? 'Editar Cliente' : 'Nuevo Cliente'}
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
            <label className="mb-1 block text-xs text-slate-400">Nombre *</label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              autoFocus
              className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Teléfono (WhatsApp)</label>
            <input
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="10 dígitos"
              className="h-11 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
          {editingCustomer && (
            <button
              type="button"
              onClick={() => void onDelete(editingCustomer.id)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white"
              title="Eliminar cliente"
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

/* 6. Consolidated Debt & History Modal */
export const DebtConsolidatedModal: React.FC<{
  customerId: string | null;
  business: BusinessId;
  customers: Customer[];
  sales: Sale[];
  filterMode: 'todos' | 'fiados' | 'top';
  onClose: () => void;
  onPayDebt: (customerId: string) => void;
}> = ({ customerId, business, customers, sales, filterMode, onClose, onPayDebt }) => {
  if (!customerId) return null;

  const customer = customers.find((c) => c.id === customerId) || {
    id: customerId,
    nombre: customerId,
    telefono: '',
    deuda: 0,
  };

  const pendingSales = sales.filter(
    (s) =>
      (s.pendiente || 0) > 0 &&
      (s.clienteId === customerId || normalizeTxt(s.cliente) === normalizeTxt(customer.nombre))
  );

  const historySales = sales
    .filter(
      (s) =>
        s.clienteId === customerId || normalizeTxt(s.cliente) === normalizeTxt(customer.nombre)
    )
    .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

  const showHistoryMode = filterMode === 'top' || pendingSales.length === 0;
  const listToRender = showHistoryMode ? historySales : pendingSales;
  const grandTotal = showHistoryMode
    ? historySales.reduce((acc, s) => acc + (s.total || 0), 0)
    : pendingSales.reduce((acc, s) => acc + (s.pendiente || 0), 0) ||
      Number(customer.deuda || 0);

  const handleSendWa = () => {
    const msg = buildDebtWhatsAppMessage(
      customer,
      pendingSales,
      historySales,
      business,
      showHistoryMode
    );
    openWhatsAppUrl(msg, customer.telefono);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <h3 className="font-display text-sm font-bold text-indigo-400">
              {showHistoryMode ? 'Historial de Cliente' : 'Cuenta por Cobrar'}
            </h3>
            <p className="text-xs font-semibold text-white">
              {customer.nombre} {customer.telefono ? `· ${customer.telefono}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
          <div>
            <span className="block text-[11px] text-slate-400">
              {showHistoryMode ? 'Total comprado' : 'Saldo pendiente'}
            </span>
            <span
              className={`font-mono text-xl font-extrabold tabular-nums ${
                showHistoryMode ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatCurrency(grandTotal)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleSendWa}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp</span>
          </button>
        </div>

        <div className="max-h-60 space-y-2 overflow-y-auto pr-0.5">
          {listToRender.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
              Sin tickets registrados.
            </p>
          ) : (
            listToRender.map((s) => (
              <div
                key={s.id}
                className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs"
              >
                <div className="flex justify-between border-b border-slate-800 pb-1">
                  <span className="font-mono font-bold text-indigo-400">
                    {getFormattedTicketCode(s)}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(s.fecha).toLocaleDateString('es-MX')}
                  </span>
                </div>
                <div className="space-y-1 text-slate-300">
                  {(s.items || []).map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        · {it.qty}x {it.nombre} ({formatCurrency(it.price)})
                      </span>
                      <span className="shrink-0 font-mono text-slate-200 tabular-nums">
                        {formatCurrency(it.price * it.qty)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-1">
                  <span className="text-slate-400">
                    Total: {formatCurrency(s.total)}
                  </span>
                  {!showHistoryMode && (
                    <span className="font-mono font-bold text-rose-400 tabular-nums">
                      Debe: {formatCurrency(s.pendiente)}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-between gap-2 border-t border-slate-800 pt-3">
          {!showHistoryMode && grandTotal > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPayDebt(customerId);
              }}
              className="min-h-[44px] rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-500"
            >
              Registrar Abono
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto min-h-[44px] rounded-xl bg-slate-800 px-4 text-xs font-bold text-slate-300"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
