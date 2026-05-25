// ============================================================================
// commandPalette.ts — Comando-K poderoso (CTRL+K abre acción)
// ============================================================================
// PLAN_UNICIDAD Ola U6.3 — Apple: desde CUALQUIER pantalla, CTRL+K abre
// un palette que ejecuta cualquier acción. "crear factura Pedro 1500€" →
// ejecuta. "ver 303 Q1" → te lleva ahí.
//
// Función pura: dado un input de texto, devuelve la acción interpretada
// + confianza. El frontend muestra "voy a hacer esto, ¿confirmas?".
// ============================================================================

export type CommandAction =
  | { kind: 'navigate'; path: string; label: string }
  | { kind: 'create-invoice'; clientName?: string; netAmount?: number; concept?: string }
  | { kind: 'create-expense'; partyName?: string; amount?: number }
  | { kind: 'create-client'; clientName: string }
  | { kind: 'search'; query: string }
  | { kind: 'show-tax-summary'; quarter?: number; year?: number }
  | { kind: 'show-help'; topic: string }
  | { kind: 'export'; what: 'invoices' | 'expenses' | 'clients'; format: 'csv' | 'pdf' }
  | { kind: 'unknown'; reason: string };

export interface CommandResult {
  action: CommandAction;
  confidence: number;
  /** Frase humana mostrando lo que entendió */
  interpretedAs: string;
  /** Si la acción requiere confirmación (write actions) */
  requiresConfirmation: boolean;
}

// Diccionario de aliases comunes
const NAV_ALIASES: Record<string, string> = {
  facturas: '/facturas',
  factura: '/facturas',
  clientes: '/clientes',
  cliente: '/clientes',
  gastos: '/gastos',
  proyectos: '/proyectos',
  proyecto: '/proyectos',
  contratos: '/contratos',
  ajustes: '/ajustes',
  configuración: '/ajustes',
  config: '/ajustes',
  panel: '/',
  inicio: '/',
  dashboard: '/',
  pricing: '/pricing',
  precios: '/pricing',
  ayuda: '/ayuda',
};

/**
 * Detecta intent de navegación: "ir a clientes", "abrir facturas".
 */
function detectNavigate(q: string): CommandAction | null {
  const lower = q.toLowerCase().trim();
  // patrón directo: "facturas", "ir a clientes", "abrir contratos"
  for (const [alias, path] of Object.entries(NAV_ALIASES)) {
    const re = new RegExp(`(?:^|\\s)(?:ir\\s+a\\s+|abrir\\s+|ver\\s+)?${alias}\\b`);
    if (re.test(lower)) {
      return { kind: 'navigate', path, label: alias };
    }
  }
  return null;
}

/**
 * Detecta intent crear-factura: "crear factura Pedro 1500", "nueva factura
 * a Manuel 800€ consultoría".
 */
function detectCreateInvoice(q: string): CommandAction | null {
  const lower = q.toLowerCase();
  if (!/(crear|nueva|nuevo|emitir|hacer)\s+factura/.test(lower)) return null;

  // Extraer cliente: "a Pedro", "para Manuel", o cualquier nombre tras "factura"
  const clientMatch = q.match(
    /(?:a|para|de|cliente)\s+([A-Z][\wáéíóúÁÉÍÓÚ]+(?:\s+[A-Z][\wáéíóúÁÉÍÓÚ]+)*)/,
  );

  // Extraer importe
  const amountMatch = q.match(/(\d+(?:[.,]\d+)?)\s*€?/);

  // Concepto: lo que queda tras quitar "crear factura", el cliente y el importe
  let concept: string | undefined;
  const conceptMatch = q.match(/(?:por|de concepto)\s+(.+?)(?:\s+\d|$)/i);
  if (conceptMatch) concept = conceptMatch[1]!.trim();

  const action: CommandAction = {
    kind: 'create-invoice',
  };
  if (clientMatch) action.clientName = clientMatch[1];
  if (amountMatch) action.netAmount = parseFloat(amountMatch[1]!.replace(',', '.'));
  if (concept) action.concept = concept;
  return action;
}

/**
 * Detecta intent crear gasto: "registrar gasto Movistar 50€".
 */
function detectCreateExpense(q: string): CommandAction | null {
  if (!/(registrar|nuevo|crear|añadir)\s+gasto/i.test(q)) return null;
  const partyMatch = q.match(/(?:de|a|en)\s+([A-Z][\wáéíóúÁÉÍÓÚ]+(?:\s+[A-Z][\wáéíóúÁÉÍÓÚ]+)*)/);
  const amountMatch = q.match(/(\d+(?:[.,]\d+)?)\s*€?/);
  const action: CommandAction = { kind: 'create-expense' };
  if (partyMatch) action.partyName = partyMatch[1];
  if (amountMatch) action.amount = parseFloat(amountMatch[1]!.replace(',', '.'));
  return action;
}

/**
 * Detecta intent ver-resumen-fiscal: "ver 303 Q1", "mi resumen fiscal Q2".
 */
function detectTaxSummary(q: string): CommandAction | null {
  const lower = q.toLowerCase();
  if (!/(303|130|390|349|trimestre|fiscal|iva|irpf)/.test(lower)) return null;
  const qMatch = q.match(/[qQ]([1-4])/);
  const yearMatch = q.match(/\b(202[5-9]|20[3-9]\d)\b/);
  const action: CommandAction = { kind: 'show-tax-summary' };
  if (qMatch) action.quarter = parseInt(qMatch[1]!, 10);
  if (yearMatch) action.year = parseInt(yearMatch[1]!, 10);
  return action;
}

/**
 * Detecta intent export: "exportar facturas csv", "descargar gastos pdf".
 */
function detectExport(q: string): CommandAction | null {
  const lower = q.toLowerCase();
  if (!/(exportar|descargar|export)/.test(lower)) return null;
  let what: 'invoices' | 'expenses' | 'clients' = 'invoices';
  if (lower.includes('gasto')) what = 'expenses';
  else if (lower.includes('cliente')) what = 'clients';
  const format: 'csv' | 'pdf' = lower.includes('pdf') ? 'pdf' : 'csv';
  return { kind: 'export', what, format };
}

/**
 * Detecta intent help: "ayuda con rectificativas", "cómo se hace el 303".
 */
function detectHelp(q: string): CommandAction | null {
  const lower = q.toLowerCase();
  if (!/(ayuda|cómo|como|qué\s+es|guía|tutorial)/.test(lower)) return null;
  const topic = lower
    .replace(/(?:ayuda|cómo|como|qué\s+es|guía|tutorial|sobre|con)\s*/g, '')
    .trim();
  return { kind: 'show-help', topic: topic || 'general' };
}

/**
 * Función principal: parsea comando libre.
 * Estrategia: probar parsers en orden de especificidad. El primero que
 * matchea gana, salvo que sea muy débil (confidence <30) y otro sea más
 * fuerte.
 */
export function parseCommand(input: string): CommandResult {
  const q = input.trim();
  if (q.length < 2) {
    return {
      action: { kind: 'unknown', reason: 'comando muy corto' },
      confidence: 0,
      interpretedAs: '',
      requiresConfirmation: false,
    };
  }

  // Probar parsers en orden de fortaleza
  const candidates: Array<{ action: CommandAction; conf: number; phrase: string }> = [];

  const create = detectCreateInvoice(q);
  if (create && create.kind === 'create-invoice') {
    let conf = 50;
    if (create.clientName) conf += 20;
    if (create.netAmount !== undefined) conf += 20;
    let phrase = 'Crear factura';
    if (create.clientName) phrase += ` para ${create.clientName}`;
    if (create.netAmount) phrase += ` por ${create.netAmount}€`;
    candidates.push({ action: create, conf, phrase });
  }

  const expense = detectCreateExpense(q);
  if (expense && expense.kind === 'create-expense') {
    let conf = 50;
    if (expense.partyName) conf += 20;
    if (expense.amount !== undefined) conf += 20;
    let phrase = 'Registrar gasto';
    if (expense.partyName) phrase += ` de ${expense.partyName}`;
    if (expense.amount) phrase += ` por ${expense.amount}€`;
    candidates.push({ action: expense, conf, phrase });
  }

  const tax = detectTaxSummary(q);
  if (tax && tax.kind === 'show-tax-summary') {
    let conf = 60;
    if (tax.quarter) conf += 15;
    if (tax.year) conf += 10;
    let phrase = 'Ver resumen fiscal';
    if (tax.quarter) phrase += ` Q${tax.quarter}`;
    if (tax.year) phrase += ` ${tax.year}`;
    candidates.push({ action: tax, conf, phrase });
  }

  const exp = detectExport(q);
  if (exp && exp.kind === 'export') {
    candidates.push({
      action: exp,
      conf: 70,
      phrase: `Exportar ${exp.what} en ${exp.format.toUpperCase()}`,
    });
  }

  const help = detectHelp(q);
  if (help && help.kind === 'show-help') {
    // Si tiene topic real (no 'general'), conf alto — claramente ayuda
    const conf = help.topic !== 'general' ? 75 : 40;
    candidates.push({
      action: help,
      conf,
      phrase: `Mostrar ayuda sobre "${help.topic}"`,
    });
  }

  const nav = detectNavigate(q);
  if (nav && nav.kind === 'navigate') {
    candidates.push({
      action: nav,
      conf: 65,
      phrase: `Ir a ${nav.label}`,
    });
  }

  // Si nada matchea, fallback a búsqueda
  if (candidates.length === 0) {
    return {
      action: { kind: 'search', query: q },
      confidence: 30,
      interpretedAs: `Buscar "${q}"`,
      requiresConfirmation: false,
    };
  }

  // Mejor candidato por confidence
  candidates.sort((a, b) => b.conf - a.conf);
  const best = candidates[0]!;

  const requiresConfirmation =
    best.action.kind === 'create-invoice' ||
    best.action.kind === 'create-expense' ||
    best.action.kind === 'create-client';

  return {
    action: best.action,
    confidence: best.conf,
    interpretedAs: best.phrase,
    requiresConfirmation,
  };
}
