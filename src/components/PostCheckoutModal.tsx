import React, { useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, Printer, Send, X } from 'lucide-react';
import type { BusinessId, Customer, Sale } from '../types/pos';
import {
  buildSaleWhatsAppMessage,
  formatCurrency,
  getFormattedTicketCode,
  openWhatsAppUrl,
} from '../utils/posHelpers';

interface PostCheckoutModalProps {
  sale: Sale | null;
  business: BusinessId;
  customers: Customer[];
  ticketSubtitle?: string;
  ticketFooter?: string;
  onClose: () => void;
  onPrintSale?: (sale: Sale) => void;
}

export const PostCheckoutModal: React.FC<PostCheckoutModalProps> = ({
  sale,
  business,
  customers,
  ticketSubtitle,
  ticketFooter,
  onClose,
  onPrintSale,
}) => {
  const [customPhone, setCustomPhone] = useState('');
  const [askPhone, setAskPhone] = useState(false);

  useEffect(() => {
    if (sale) {
      setCustomPhone('');
      setAskPhone(false);
    }
  }, [sale]);

  if (!sale) return null;

  const matchedCustomer = customers.find((c) => c.id === sale.clienteId);
  const savedPhone = matchedCustomer?.telefono?.replace(/\D/g, '') || '';
  const hasSavedPhone = savedPhone.length >= 10;

  const handleSendWhatsApp = (phoneToUse?: string | null) => {
    const msg = buildSaleWhatsAppMessage(sale, business, { ticketSubtitle, ticketFooter });
    openWhatsAppUrl(msg, phoneToUse);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="surface-card w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">Venta Registrada</h3>
              <p className="font-mono text-xs font-semibold text-indigo-400 tabular-nums">
                {getFormattedTicketCode(sale)} · {sale.metodo}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400">Cliente</span>
            <span className="font-semibold text-white">{sale.cliente || 'Cliente General'}</span>
          </div>
          {business === 'drinks' && sale.mesa && (
            <div className="flex justify-between">
              <span className="text-slate-400">Mesa</span>
              <span className="font-semibold text-amber-400">{sale.mesa}</span>
            </div>
          )}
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
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Desglose de pago
              </span>
              {sale.paymentSplits.map((sp, i) => (
                <div key={i} className="flex justify-between text-[11px]">
                  <span className="text-slate-300">
                    {sp.method === 'Transferencia' ? 'SPEI' : sp.method}
                  </span>
                  <span className="font-mono font-semibold text-indigo-300 tabular-nums">
                    {formatCurrency(sp.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-between border-t border-slate-800 pt-2">
            <span className="text-slate-400">Total</span>
            <span className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
              {formatCurrency(sale.total)}
            </span>
          </div>
          {sale.metodo === 'Efectivo' && (sale.cambio || 0) > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-400">Cambio</span>
              <span className="font-mono text-sm font-bold text-amber-400 tabular-nums">
                {formatCurrency(sale.cambio || 0)}
              </span>
            </div>
          )}
          {(sale.pendiente || 0) > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-400">Saldo pendiente</span>
              <span className="font-mono text-sm font-bold text-rose-400 tabular-nums">
                {formatCurrency(sale.pendiente)}
              </span>
            </div>
          )}
        </div>

        <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs">
          {(sale.items || []).map((it, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 text-slate-200">
              <span className="truncate">
                <span className="font-mono font-bold text-indigo-400">{it.qty}x</span> {it.nombre}
              </span>
              <span className="shrink-0 font-mono font-semibold tabular-nums">
                {formatCurrency(it.price * it.qty)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-2.5">
          {hasSavedPhone ? (
            <button
              type="button"
              onClick={() => handleSendWhatsApp(savedPhone)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Enviar Ticket a {matchedCustomer?.nombre}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSendWhatsApp(null)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Enviar Ticket por WhatsApp</span>
            </button>
          )}

          {!askPhone ? (
            <div className="flex gap-2">
              {onPrintSale && (
                <button
                  type="button"
                  onClick={() => onPrintSale(sale)}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-800 px-3.5 text-xs font-semibold text-indigo-300 hover:bg-slate-700"
                >
                  <Printer className="h-4 w-4" />
                  <span>Imprimir</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setAskPhone(true)}
                className="min-h-[44px] flex-1 rounded-2xl border border-slate-700 bg-slate-800 text-xs font-semibold text-emerald-400 hover:bg-slate-700"
              >
                Escribir número
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-2xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-500"
              >
                Nueva Venta
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="tel"
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
                placeholder="10 dígitos (ej. 5512345678)"
                className="h-11 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSendWhatsApp(customPhone)}
                className="flex h-11 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Enviar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
