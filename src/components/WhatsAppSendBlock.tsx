import React, { useEffect, useState } from 'react';
import { MessageCircle, Send, Users, X } from 'lucide-react';

interface WhatsAppSendBlockProps {
  customerId?: string | null;
  customerName?: string | null;
  savedPhone?: string | null;
  primaryLabel?: string;
  compact?: boolean;
  defaultExpanded?: boolean;
  onSend: (phone?: string | null) => void;
  onSaveCustomerPhone?: (customerId: string, phone: string) => Promise<void>;
  resetKey?: string | null;
}

export const WhatsAppSendBlock: React.FC<WhatsAppSendBlockProps> = ({
  customerId,
  customerName,
  savedPhone,
  primaryLabel,
  compact = false,
  defaultExpanded = false,
  onSend,
  onSaveCustomerPhone,
  resetKey,
}) => {
  const [phoneInput, setPhoneInput] = useState('');
  const [expanded, setExpanded] = useState(defaultExpanded);

  useEffect(() => {
    setPhoneInput('');
    setExpanded(defaultExpanded);
  }, [resetKey, customerId, defaultExpanded]);

  const cleanSaved = (savedPhone || '').replace(/\D/g, '');
  const hasSavedPhone = cleanSaved.length >= 10;
  const canSaveCustomer = Boolean(customerId && customerId !== 'General' && onSaveCustomerPhone);

  const cleanTyped = phoneInput.replace(/\D/g, '');
  const canSendTyped = cleanTyped.length >= 10;

  const handlePrimaryClick = () => {
    if (hasSavedPhone) {
      onSend(cleanSaved);
      return;
    }
    setExpanded((v) => !v);
  };

  const handleSaveAndSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSendTyped) return;
    if (canSaveCustomer && customerId && onSaveCustomerPhone) {
      void onSaveCustomerPhone(customerId, cleanTyped);
    }
    onSend(cleanTyped);
  };

  const buttonClasses = compact
    ? 'flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500'
    : 'flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-xs font-bold text-white transition-colors hover:bg-emerald-500 sm:text-sm';

  return (
    <div className={compact && !expanded ? '' : 'space-y-2'}>
      {!defaultExpanded && (
        <button type="button" onClick={handlePrimaryClick} className={buttonClasses}>
          <MessageCircle className="h-4 w-4 shrink-0" />
          <span className="truncate">{primaryLabel || 'WhatsApp'}</span>
        </button>
      )}

      {!hasSavedPhone && expanded && (
        <div className="space-y-2 rounded-2xl border border-emerald-500/25 bg-slate-950/95 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-semibold text-slate-400">
              {canSaveCustomer && customerName
                ? `Agregar teléfono a ${customerName}`
                : 'Enviar directo al chat'}
            </span>
            {!defaultExpanded && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Cerrar"
                className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <form onSubmit={handleSaveAndSend} className="flex gap-2">
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="10 dígitos"
              autoFocus
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!canSendTyped}
              className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{canSaveCustomer ? 'Guardar' : 'Enviar'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => onSend(null)}
            className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 text-xs font-semibold text-emerald-300 transition-colors hover:bg-slate-800"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Entrar a la agenda</span>
          </button>
        </div>
      )}
    </div>
  );
};
