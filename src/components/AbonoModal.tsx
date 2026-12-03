import React, { useEffect, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  X,
} from 'lucide-react';
import type { BusinessId, Customer } from '../types/pos';
import {
  buildAbonoWhatsAppMessage,
  formatCurrency,
  openWhatsAppUrl,
} from '../utils/posHelpers';
import { WhatsAppSendBlock } from './WhatsAppSendBlock';

export type AbonoPaymentMethod = 'Efectivo' | 'Tarjeta' | 'Transferencia';

export interface AbonoReceiptInfo {
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod: AbonoPaymentMethod;
  amountPaid: number;
  previousDebt: number;
  newDebt: number;
  fecha: string;
}

interface AbonoModalProps {
  customer: Customer | null;
  business: BusinessId;
  busy: boolean;
  onClose: () => void;
  onConfirm: (params: {
    amount: number;
    paymentMethod: AbonoPaymentMethod;
  }) => Promise<AbonoReceiptInfo | null>;
  onSaveCustomerPhone?: (customerId: string, phone: string) => Promise<void>;
}

const ABONO_METHODS: Array<{
  value: AbonoPaymentMethod;
  label: string;
  icon: React.ReactNode;
}> = [
  { value: 'Efectivo', label: 'Efectivo', icon: <Banknote className="h-4 w-4" /> },
  { value: 'Transferencia', label: 'SPEI', icon: <Landmark className="h-4 w-4" /> },
  { value: 'Tarjeta', label: 'Tarjeta', icon: <CreditCard className="h-4 w-4" /> },
];

export const AbonoModal: React.FC<AbonoModalProps> = ({
  customer,
  business,
  busy,
  onClose,
  onConfirm,
  onSaveCustomerPhone,
}) => {
  const [amountInput, setAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<AbonoPaymentMethod>('Efectivo');
  const [receipt, setReceipt] = useState<AbonoReceiptInfo | null>(null);

  const currentDebt = customer
    ? Math.max(0, Number(customer.deuda ?? customer.deudaTotal ?? 0))
    : 0;

  useEffect(() => {
    if (customer) {
      setAmountInput(currentDebt > 0 ? String(currentDebt) : '');
      setPaymentMethod('Efectivo');
      setReceipt(null);
    } else {
      setReceipt(null);
    }
  }, [customer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClose = () => {
    setReceipt(null);
    onClose();
  };

  if (!customer && !receipt) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = parseFloat(amountInput);
    if (!parsed || parsed <= 0) return;
    const result = await onConfirm({ amount: parsed, paymentMethod });
    if (result) {
      setReceipt(result);
    }
  };

  const handleSendWhatsApp = (phoneToUse?: string | null) => {
    if (!receipt) return;
    const msg = buildAbonoWhatsAppMessage({
      customerName: receipt.customerName,
      business,
      paymentMethod: receipt.paymentMethod,
      amountPaid: receipt.amountPaid,
      previousDebt: receipt.previousDebt,
      newDebt: receipt.newDebt,
      fecha: receipt.fecha,
    });
    openWhatsAppUrl(msg, phoneToUse);
  };

  const handleSavePhoneFromReceipt = async (custId: string, phone: string) => {
    setReceipt((prev) => (prev ? { ...prev, customerPhone: phone } : prev));
    if (onSaveCustomerPhone) {
      await onSaveCustomerPhone(custId, phone);
    }
  };

  if (receipt) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
        <div className="w-full max-w-sm space-y-4 rounded-3xl border border-emerald-500/30 bg-slate-900 p-6 shadow-2xl">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-white">Abono Registrado</h3>
                <p className="text-xs font-semibold text-emerald-300">{receipt.customerName}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Método</span>
              <span className="font-semibold text-white">
                {receipt.paymentMethod === 'Transferencia' ? 'SPEI' : receipt.paymentMethod}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Saldo anterior</span>
              <span className="font-mono text-slate-300 tabular-nums">
                {formatCurrency(receipt.previousDebt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Abono recibido</span>
              <span className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                {formatCurrency(receipt.amountPaid)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-800 pt-2">
              <span className="text-slate-400">Saldo restante</span>
              <span
                className={`font-mono text-sm font-bold tabular-nums ${
                  receipt.newDebt <= 0.009 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {receipt.newDebt <= 0.009
                  ? '$0.00 (Liquidada)'
                  : formatCurrency(receipt.newDebt)}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <WhatsAppSendBlock
              customerId={receipt.customerId}
              customerName={receipt.customerName}
              savedPhone={receipt.customerPhone}
              primaryLabel="Enviar Comprobante por WhatsApp"
              onSend={handleSendWhatsApp}
              onSaveCustomerPhone={
                onSaveCustomerPhone ? handleSavePhoneFromReceipt : undefined
              }
              resetKey={`${receipt.customerId || ''}-${receipt.fecha}`}
            />
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[42px] w-full rounded-2xl bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              Listo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <h3 className="font-display text-sm font-bold text-emerald-400">Registrar Abono</h3>
            <p className="text-xs font-semibold text-white">{customer?.nombre}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-xs">
          <span className="text-slate-400">Adeudo actual</span>
          <span className="font-mono text-base font-bold text-rose-400 tabular-nums">
            {formatCurrency(currentDebt)}
          </span>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs text-slate-400">Forma de pago</span>
          <div className="grid grid-cols-3 gap-1.5">
            {ABONO_METHODS.map((m) => {
              const active = paymentMethod === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setPaymentMethod(m.value)}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    active
                      ? 'border-emerald-400 bg-emerald-600 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs text-slate-400">Monto del abono ($)</label>
            {currentDebt > 0 && (
              <button
                type="button"
                onClick={() => setAmountInput(String(currentDebt))}
                className="text-xs font-bold text-emerald-400 hover:underline"
              >
                Liquidar todo
              </button>
            )}
          </div>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            required
            autoFocus
            className="h-12 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-lg font-bold text-emerald-400 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] flex-1 rounded-2xl bg-slate-800 text-xs font-bold text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] flex-1 rounded-2xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {busy ? 'Aplicando...' : 'Aplicar Abono'}
          </button>
        </div>
      </form>
    </div>
  );
};
