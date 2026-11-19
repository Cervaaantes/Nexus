import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Check,
  CreditCard,
  Landmark,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import type { BusinessId, Customer, PaymentMethod, PaymentSplit } from '../types/pos';
import { BANK_DATA, formatCurrency } from '../utils/posHelpers';
import { CustomerPicker } from './CustomerPicker';

type SplitMethodOption = 'Efectivo' | 'Transferencia' | 'Tarjeta';

interface CheckoutModalProps {
  open: boolean;
  business: BusinessId;
  total: number;
  subtotal?: number;
  discount?: number;
  note?: string;
  customers: Customer[];
  selectedCustomerId: string;
  initialMethod?: PaymentMethod;
  isSubmitting: boolean;
  onSelectCustomer: (id: string, name: string) => void;
  onCreateCustomer: (prefillName?: string) => void;
  onClose: () => void;
  onConfirm: (params: {
    method: PaymentMethod;
    abonoInicial: number;
    montoRecibido: number;
    cambio: number;
    paymentSplits?: PaymentSplit[];
  }) => Promise<void>;
}

const METHODS: Array<{ value: PaymentMethod; label: string; icon: React.ReactNode }> = [
  { value: 'Efectivo', label: 'Efectivo', icon: <Banknote className="h-4 w-4" /> },
  { value: 'Tarjeta', label: 'Tarjeta', icon: <CreditCard className="h-4 w-4" /> },
  { value: 'Transferencia', label: 'SPEI', icon: <Landmark className="h-4 w-4" /> },
  { value: 'Crédito', label: 'Fiado', icon: <Wallet className="h-4 w-4" /> },
];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  business,
  total,
  subtotal,
  discount = 0,
  note = '',
  customers,
  selectedCustomerId,
  initialMethod = 'Efectivo',
  isSubmitting,
  onSelectCustomer,
  onCreateCustomer,
  onClose,
  onConfirm,
}) => {
  const [method, setMethod] = useState<PaymentMethod>(initialMethod);
  const [cashInput, setCashInput] = useState('');
  const [depositInput, setDepositInput] = useState('');
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [splitMethod1, setSplitMethod1] = useState<SplitMethodOption>('Efectivo');
  const [splitMethod2, setSplitMethod2] = useState<SplitMethodOption>('Transferencia');
  const [splitAmount1, setSplitAmount1] = useState('');

  // Automatic reset every time modal opens
  useEffect(() => {
    if (open) {
      setMethod(initialMethod);
      setCashInput('');
      setDepositInput('');
      setEditingCustomer(false);
      setSplitMethod1('Efectivo');
      setSplitMethod2('Transferencia');
      setSplitAmount1(total > 0 ? String(Math.floor((total / 2) * 100) / 100) : '');
    }
  }, [open, initialMethod, total]);

  if (!open) return null;

  const activeCustomer = customers.find((c) => c.id === selectedCustomerId);
  const customerDisplay =
    selectedCustomerId === 'General' || !activeCustomer
      ? 'Cliente General'
      : activeCustomer.nombre;

  const cashReceived = parseFloat(cashInput) || 0;
  const changeAmount = cashReceived > total ? cashReceived - total : 0;
  const initialDeposit = Math.min(total, Math.max(0, parseFloat(depositInput) || 0));
  const pendingAmount = Math.max(0, total - initialDeposit);

  const parsedSplit1 = Math.min(total, Math.max(0, parseFloat(splitAmount1) || 0));
  const parsedSplit2 = Math.max(0, Math.round((total - parsedSplit1) * 100) / 100);
  const isSplitInvalid =
    method === 'Mixto' &&
    (splitMethod1 === splitMethod2 || parsedSplit1 <= 0 || parsedSplit2 <= 0);

  const isCreditBlocked = method === 'Crédito' && selectedCustomerId === 'General';
  const bankInfo = BANK_DATA[business];

  // Dynamic smart cash denominations relevant to total
  const smartBills = Array.from(
    new Set(
      [
        Math.ceil(total / 50) * 50,
        Math.ceil(total / 100) * 100,
        50,
        100,
        200,
        500,
        1000,
      ].filter((v) => v > total)
    )
  )
    .sort((a, b) => a - b)
    .slice(0, 4);

  // Explicit click-only confirmation (Enter key NEVER submits checkout)
  const handleConfirmClick = async () => {
    if (isCreditBlocked || isSplitInvalid || isSubmitting) return;
    if (method === 'Mixto') {
      await onConfirm({
        method: 'Mixto',
        abonoInicial: total,
        montoRecibido: total,
        cambio: 0,
        paymentSplits: [
          { method: splitMethod1, amount: parsedSplit1 },
          { method: splitMethod2, amount: parsedSplit2 },
        ],
      });
      return;
    }
    await onConfirm({
      method,
      abonoInicial: method === 'Crédito' ? initialDeposit : total,
      montoRecibido: method === 'Efectivo' ? (cashReceived > 0 ? cashReceived : total) : total,
      cambio: method === 'Efectivo' ? changeAmount : 0,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="surface-card w-full max-w-md space-y-4 rounded-2xl border border-white/[0.08] bg-slate-900/95 p-5 backdrop-blur-xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-display text-base font-bold text-white">Cobrar Ticket</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean customer summary without giant dropdown */}
        <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <UserCheck className="h-4 w-4 shrink-0 text-indigo-400" />
              <div className="min-w-0">
                <span className="block text-[11px] text-slate-400">Cliente</span>
                <span className="block truncate text-sm font-semibold text-white">
                  {customerDisplay}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingCustomer((v) => !v)}
              className="min-h-[36px] shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-indigo-300 hover:bg-slate-800"
            >
              {editingCustomer ? 'Listo' : 'Cambiar'}
            </button>
          </div>

          {editingCustomer && (
            <div className="border-t border-slate-800 pt-2.5">
              <CustomerPicker
                customers={customers}
                selectedCustomerId={selectedCustomerId}
                onSelect={(id, name) => {
                  onSelectCustomer(id, name);
                  setEditingCustomer(false);
                }}
                onCreateNew={onCreateCustomer}
                compact
              />
            </div>
          )}

          {(discount > 0 || note.trim()) && (
            <div className="space-y-1 border-t border-slate-800 pt-2 text-xs">
              {discount > 0 && (
                <>
                  <div className="flex justify-between text-slate-400">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(subtotal ?? total + discount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-400">
                    <span>Descuento aplicado</span>
                    <span className="font-mono font-semibold tabular-nums">
                      -{formatCurrency(discount)}
                    </span>
                  </div>
                </>
              )}
              {note.trim() && (
                <p className="truncate text-[11px] text-slate-400">
                  Nota: <span className="text-slate-200">{note}</span>
                </p>
              )}
            </div>
          )}

          <div className="flex items-baseline justify-between border-t border-slate-800 pt-2.5">
            <span className="text-xs font-medium text-slate-400">Total a cobrar</span>
            <span className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {formatCurrency(total)}
            </span>
          </div>
        </div>

        {/* 4 Payment Method Options + Mixed Split Toggle */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-400">Método de pago</span>
          <div className="grid grid-cols-4 gap-2">
            {METHODS.map((m) => {
              const active = method === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMethod(m.value)}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-bold transition-all ${
                    active
                      ? m.value === 'Crédito'
                        ? 'btn-premium-amber border-amber-400/50 text-white'
                        : 'btn-premium-indigo border-indigo-400/50 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  {m.icon}
                  <span className="whitespace-nowrap">{m.label}</span>
                </button>
              );
            })}
          </div>
          {total > 1 && (
            <button
              type="button"
              onClick={() => setMethod((prev) => (prev === 'Mixto' ? 'Efectivo' : 'Mixto'))}
              className={`flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors ${
                method === 'Mixto'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Dividir pago en 2 métodos (Mixto)</span>
            </button>
          )}
        </div>

        {/* Cash calculator */}
        {method === 'Efectivo' && (
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="cashInputField" className="text-xs font-medium text-slate-300">
                Paga con ($)
              </label>
              <input
                id="cashInputField"
                type="number"
                step="0.01"
                min="0"
                value={cashInput}
                onChange={(e) => setCashInput(e.target.value)}
                placeholder={total.toFixed(2)}
                className="h-10 w-36 rounded-xl border border-slate-800 bg-slate-900 px-3 text-right font-mono text-sm font-bold text-white tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCashInput(total.toFixed(2))}
                className="min-h-[34px] rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                Exacto
              </button>
              {smartBills.map((bill) => (
                <button
                  key={bill}
                  type="button"
                  onClick={() => setCashInput(String(bill))}
                  className="min-h-[34px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 font-mono text-xs font-semibold text-slate-200 hover:border-slate-700 hover:bg-slate-800 tabular-nums"
                >
                  ${bill}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 pt-2">
              <span className="text-xs text-slate-400">Cambio</span>
              <span className="font-mono text-base font-bold text-amber-400 tabular-nums">
                {formatCurrency(changeAmount)}
              </span>
            </div>
          </div>
        )}

        {/* SPEI Info Summary */}
        {method === 'Transferencia' && (
          <div className="space-y-1 rounded-2xl border border-cyan-500/30 bg-slate-950 p-3.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Institución</span>
              <span className="font-bold text-white">{bankInfo.bank}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">CLABE</span>
              <span className="font-mono font-bold text-cyan-400 tabular-nums">
                {bankInfo.clabe}
              </span>
            </div>
          </div>
        )}

        {/* Credit / Fiado with optional initial advance/abono */}
        {method === 'Crédito' && (
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
            {isCreditBlocked && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                <span>Selecciona un cliente para fiar.</span>
                <button
                  type="button"
                  onClick={() => setEditingCustomer(true)}
                  className="font-bold underline"
                >
                  Elegir
                </button>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="depositInputField" className="text-xs font-medium text-slate-300">
                ¿Dejó algún adelanto? ($)
              </label>
              <input
                id="depositInputField"
                type="number"
                step="0.01"
                min="0"
                max={total}
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                placeholder="0.00"
                className="h-10 w-32 rounded-xl border border-slate-800 bg-slate-900 px-3 text-right font-mono text-sm font-bold text-emerald-400 tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between border-t border-slate-800 pt-2">
              <span className="text-xs text-slate-400">Saldo pendiente</span>
              <span className="font-mono text-base font-bold text-rose-400 tabular-nums">
                {formatCurrency(pendingAmount)}
              </span>
            </div>
          </div>
        )}

        {/* Mixed 2-method Split */}
        {method === 'Mixto' && (
          <div className="space-y-2.5 rounded-2xl border border-cyan-500/30 bg-slate-950 p-3.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">1er método</label>
                <select
                  value={splitMethod1}
                  onChange={(e) => {
                    const next = e.target.value as SplitMethodOption;
                    setSplitMethod1(next);
                    if (next === splitMethod2) {
                      setSplitMethod2(next === 'Efectivo' ? 'Transferencia' : 'Efectivo');
                    }
                  }}
                  className="h-10 w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-xs font-bold text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Transferencia">SPEI</option>
                  <option value="Tarjeta">Tarjeta</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Monto ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={total}
                  value={splitAmount1}
                  onChange={(e) => setSplitAmount1(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-right font-mono text-sm font-bold text-cyan-300 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 items-center gap-2 border-t border-slate-800 pt-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">2do método (resto)</label>
                <select
                  value={splitMethod2}
                  onChange={(e) => setSplitMethod2(e.target.value as SplitMethodOption)}
                  className="h-10 w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-xs font-bold text-white focus:border-cyan-500 focus:outline-none"
                >
                  {(['Efectivo', 'Transferencia', 'Tarjeta'] as SplitMethodOption[])
                    .filter((opt) => opt !== splitMethod1)
                    .map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'Transferencia' ? 'SPEI' : opt}
                      </option>
                    ))}
                </select>
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-slate-400">Restante</span>
                <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                  {formatCurrency(parsedSplit2)}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-2xl border border-white/[0.06] bg-slate-800/80 text-xs font-bold text-slate-300 hover:bg-slate-700"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSubmitting || isCreditBlocked || isSplitInvalid}
            onClick={() => void handleConfirmClick()}
            className="btn-premium-emerald flex min-h-[46px] flex-[2] items-center justify-center gap-2 rounded-2xl text-sm font-bold text-white transition-all disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            <Check className="h-4 w-4" />
            <span>{isSubmitting ? 'Procesando...' : 'Confirmar Cobro'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
