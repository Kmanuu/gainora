import { useState, useMemo } from 'react';
import LabPageShell from './LabPageShell';
import { buildPaymentLinks } from '@/lib/insights/paymentLinkBuilder';
import NumberInput from '@/components/ui/NumberInput';
import Pill from '@/components/ui/Pill';
import Switch from '@/components/ui/Switch';
import { Copy } from 'lucide-react';

export default function PaymentLinksLabPage() {
  const [amount, setAmount] = useState(1210.5);
  const [iban, setIban] = useState('ES91 2100 0418 4502 0005 1332');
  const [bizum, setBizum] = useState('666555444');
  const [paypal, setPaypal] = useState('manuel');
  const [portal, setPortal] = useState('https://gainora.app/pay/abc123');

  const [useIban, setUseIban] = useState(true);
  const [useBizum, setUseBizum] = useState(true);
  const [usePaypal, setUsePaypal] = useState(true);
  const [usePortal, setUsePortal] = useState(true);

  const result = useMemo(
    () =>
      buildPaymentLinks({
        invoiceNumber: '2026/042',
        amount,
        iban: useIban ? iban : undefined,
        beneficiaryName: 'Manuel Laguna',
        bizumPhone: useBizum ? bizum : undefined,
        paypalUser: usePaypal ? paypal : undefined,
        portalUrl: usePortal ? portal : undefined,
      }),
    [amount, useIban, iban, useBizum, bizum, usePaypal, paypal, usePortal, portal],
  );

  return (
    <LabPageShell
      title="Enlaces de pago multimétodo"
      category="Comms"
      description="Genera un bloque listo para email con SEPA + Bizum + PayPal + portal cliente. Sin pasarela externa, sin Stripe."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px] space-y-3">
          <h3 className="text-[14px] font-semibold">Configuración</h3>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Importe
            </label>
            <NumberInput
              value={amount}
              onChange={setAmount}
              min={0}
              step={50}
              decimals={2}
              suffix="€"
            />
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--color-border)]">
            <div className="flex items-center justify-between gap-3">
              <Switch checked={useIban} onChange={setUseIban} label="SEPA" />
              <input
                value={iban}
                onChange={(e) => setIban(e.target.value)}
                disabled={!useIban}
                className="flex-1 max-w-[260px] h-8 px-2 text-[12px] font-mono rounded-[6px] border border-[var(--color-border-medium)] bg-[var(--color-surface)]"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Switch checked={useBizum} onChange={setUseBizum} label="Bizum" />
              <input
                value={bizum}
                onChange={(e) => setBizum(e.target.value)}
                disabled={!useBizum}
                className="flex-1 max-w-[260px] h-8 px-2 text-[12px] font-mono rounded-[6px] border border-[var(--color-border-medium)] bg-[var(--color-surface)]"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Switch checked={usePaypal} onChange={setUsePaypal} label="PayPal" />
              <input
                value={paypal}
                onChange={(e) => setPaypal(e.target.value)}
                disabled={!usePaypal}
                className="flex-1 max-w-[260px] h-8 px-2 text-[12px] font-mono rounded-[6px] border border-[var(--color-border-medium)] bg-[var(--color-surface)]"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Switch checked={usePortal} onChange={setUsePortal} label="Portal" />
              <input
                value={portal}
                onChange={(e) => setPortal(e.target.value)}
                disabled={!usePortal}
                className="flex-1 max-w-[260px] h-8 px-2 text-[12px] font-mono rounded-[6px] border border-[var(--color-border-medium)] bg-[var(--color-surface)]"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {result.methods.map((m) => (
            <div
              key={m.type}
              className={`p-4 bg-[var(--color-surface)] border rounded-[12px] ${m.available ? 'border-[var(--color-border)]' : 'border-[var(--color-border)] opacity-50'}`}
            >
              <div className="flex items-center justify-between mb-1">
                <Pill tone={m.available ? 'green' : 'gray'} size="sm">
                  {m.type}
                </Pill>
                {m.available && m.uri && (
                  <button
                    onClick={() => navigator.clipboard?.writeText(m.uri!)}
                    className="text-[11px] text-[var(--color-blue)] inline-flex items-center gap-1 hover:underline"
                  >
                    <Copy className="w-3 h-3" /> Copiar URI
                  </button>
                )}
              </div>
              <p className="text-[12.5px] text-[var(--color-text-secondary)]">
                {m.humanInstructions}
              </p>
              {m.uri && (
                <p className="text-[11px] font-mono mt-1 text-[var(--color-text-tertiary)] truncate">
                  {m.uri}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[14px]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[14px] font-semibold">Bloque para email (copiar)</h3>
          <button
            onClick={() => navigator.clipboard?.writeText(result.emailBlock)}
            className="text-[12.5px] text-[var(--color-blue)] inline-flex items-center gap-1.5 hover:underline"
          >
            <Copy className="w-3 h-3" /> Copiar
          </button>
        </div>
        <pre className="text-[12px] whitespace-pre-wrap font-mono bg-[var(--color-surface-alt)] p-3 rounded-[8px]">
          {result.emailBlock}
        </pre>
      </div>
    </LabPageShell>
  );
}
