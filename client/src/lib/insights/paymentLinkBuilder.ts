// ============================================================================
// paymentLinkBuilder.ts — Genera enlaces de pago multimétodo (sin Stripe)
// ============================================================================
// Para mandar al cliente un email con TODAS las formas de pago disponibles
// y que elija. Sin Stripe (presupuesto 0€):
//
//   - SEPA: muestra IBAN + concepto (cliente paga manualmente desde su banco)
//   - Bizum: link `bizum://send?phone=...&amount=...&concept=...`
//   - PayPal me: paypal.me/<user>/<amount>EUR
//   - Wise (TransferWise): pdf con datos para transferencia internacional
//   - Verifactu QR para validación
//
// El servicio genera la URL/IBAN de cada método y un objeto con todos.
// ============================================================================

export interface PaymentLinkInput {
  /** Número de factura → usado como concepto. */
  invoiceNumber: string;
  /** Importe en € a cobrar. */
  amount: number;
  /** IBAN del emisor para SEPA. */
  iban?: string;
  /** Beneficiario para SEPA. */
  beneficiaryName?: string;
  /** Teléfono Bizum (móvil ES sin prefijo). */
  bizumPhone?: string;
  /** Usuario PayPal.me. */
  paypalUser?: string;
  /** URL pública del portal cliente (para QR). */
  portalUrl?: string;
}

export interface PaymentMethod {
  type: 'SEPA' | 'BIZUM' | 'PAYPAL' | 'PORTAL';
  available: boolean;
  /** URL/URI o instrucciones humanas. */
  uri?: string;
  /** Texto amigable para mostrar al cliente. */
  humanInstructions: string;
}

export interface PaymentLinks {
  invoiceNumber: string;
  amount: number;
  concept: string;
  methods: PaymentMethod[];
  /** Texto plano listo para copiar al email. */
  emailBlock: string;
}

// ---- helpers --------------------------------------------------------------

function ensureMoneyFormat(amount: number): string {
  return amount.toFixed(2);
}

function urlencode(s: string): string {
  return encodeURIComponent(s);
}

// ---- API ------------------------------------------------------------------

export function buildPaymentLinks(input: PaymentLinkInput): PaymentLinks {
  const concept = `Factura ${input.invoiceNumber}`;
  const methods: PaymentMethod[] = [];

  // SEPA
  if (input.iban) {
    methods.push({
      type: 'SEPA',
      available: true,
      uri: `iban://${input.iban}`,
      humanInstructions: `Transferencia SEPA al IBAN ${input.iban}${input.beneficiaryName ? ` (${input.beneficiaryName})` : ''}. Concepto: "${concept}". Importe: ${ensureMoneyFormat(input.amount)} €.`,
    });
  } else {
    methods.push({ type: 'SEPA', available: false, humanInstructions: 'IBAN no configurado.' });
  }

  // Bizum
  if (input.bizumPhone) {
    const phoneClean = input.bizumPhone.replace(/[^0-9]/g, '');
    methods.push({
      type: 'BIZUM',
      available: true,
      uri: `bizum://send?phone=${phoneClean}&amount=${input.amount}&concept=${urlencode(concept)}`,
      humanInstructions: `Bizum al ${input.bizumPhone} con concepto "${concept}".`,
    });
  } else {
    methods.push({ type: 'BIZUM', available: false, humanInstructions: 'Bizum no configurado.' });
  }

  // PayPal
  if (input.paypalUser) {
    const cleanUser = input.paypalUser.replace(/^@/, '');
    methods.push({
      type: 'PAYPAL',
      available: true,
      uri: `https://paypal.me/${cleanUser}/${ensureMoneyFormat(input.amount)}EUR`,
      humanInstructions: `PayPal: paypal.me/${cleanUser} con ${ensureMoneyFormat(input.amount)} €.`,
    });
  } else {
    methods.push({ type: 'PAYPAL', available: false, humanInstructions: 'PayPal no configurado.' });
  }

  // Portal cliente
  if (input.portalUrl) {
    methods.push({
      type: 'PORTAL',
      available: true,
      uri: input.portalUrl,
      humanInstructions: `Pagar online en el portal: ${input.portalUrl}`,
    });
  } else {
    methods.push({ type: 'PORTAL', available: false, humanInstructions: 'Portal no configurado.' });
  }

  // Construir bloque de email
  const lines = [
    `Importe a pagar: ${ensureMoneyFormat(input.amount)} €`,
    `Concepto: ${concept}`,
    '',
    'Opciones de pago disponibles:',
    ...methods.filter((m) => m.available).map((m, i) => `${i + 1}) ${m.humanInstructions}`),
  ];
  const emailBlock = lines.join('\n');

  return {
    invoiceNumber: input.invoiceNumber,
    amount: input.amount,
    concept,
    methods,
    emailBlock,
  };
}
