// ============================================================================
// queryParser.ts — Parser de búsqueda en lenguaje natural castellano
// ============================================================================
// PLAN_UNICIDAD Ola U1.5 — "Pregúntale a Gainora". Caja de búsqueda principal
// que entiende frases tipo:
//   - "muestra mis gastos de comida en febrero"
//   - "qué pagué a Movistar el año pasado"
//   - "cuánto facturé este trimestre"
//   - "facturas a Pedro mayores de 1000€"
//
// Sin Gemini todavía — empezamos con parser determinista basado en patterns.
// Cuando Manuel conecte Gemini Flash, este módulo se mantiene como fallback
// y como interpretación visible "te entendí esto, ¿es correcto?".
// ============================================================================

export type Intent =
  | 'search-expenses'
  | 'search-invoices'
  | 'search-payments'
  | 'tax-summary'
  | 'calculate'
  | 'unknown';

export interface DateRange {
  /** ISO YYYY-MM-DD inclusive */
  from: string;
  /** ISO YYYY-MM-DD inclusive */
  to: string;
  /** Descripción humana para mostrar */
  humanLabel: string;
}

export interface ParsedQuery {
  intent: Intent;
  /** Filtro por nombre de cliente/proveedor (búsqueda parcial case-insens) */
  partyName?: string;
  /** Filtro por categoría */
  category?: string;
  /** Rango de fechas si se detecta */
  dateRange?: DateRange;
  /** Filtro por importe mínimo */
  amountMin?: number;
  /** Filtro por importe máximo */
  amountMax?: number;
  /** Confianza del parser (0-100) */
  confidence: number;
  /** Texto humano de cómo se interpretó la query */
  humanInterpretation: string;
  /** Query original */
  rawQuery: string;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  COMIDA: ['comida', 'restaurante', 'restaurantes', 'almuerzo', 'cena', 'café'],
  TRANSPORTE: ['transporte', 'taxi', 'uber', 'tren', 'avión', 'gasolina', 'parking'],
  SUMINISTROS: ['luz', 'agua', 'gas', 'internet', 'teléfono', 'movistar', 'orange', 'vodafone'],
  ALQUILER: ['alquiler', 'arrendamiento', 'local', 'oficina'],
  HONORARIOS: ['asesoría', 'gestoría', 'abogado', 'asesor'],
  FORMACION: ['curso', 'formación', 'libro', 'libros', 'udemy', 'coursera'],
  HARDWARE: ['ordenador', 'portátil', 'iphone', 'monitor', 'teclado'],
  SOFTWARE: ['software', 'suscripción', 'figma', 'notion', 'github'],
};

const MONTH_NAMES: Record<string, number> = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

function detectIntent(q: string): Intent {
  const lower = q.toLowerCase();
  if (/(facturas?|cobr[éo]|emit[íi]|ingres[éo])/.test(lower)) {
    if (/(cu[áa]nto|total|suma)/.test(lower)) return 'tax-summary';
    return 'search-invoices';
  }
  if (/(gast[éoa]s?|pag[uéo]|compr[éo])/.test(lower)) {
    return 'search-expenses';
  }
  if (/(303|130|390|349|347|111|115|trimestre|iva)/.test(lower)) {
    return 'tax-summary';
  }
  if (/(cu[áa]nto|cu[aá]nta|cuanto|cuanta)/.test(lower)) {
    return 'calculate';
  }
  if (/^(facturas|gastos|pagos)/.test(lower)) {
    if (lower.includes('factura')) return 'search-invoices';
    if (lower.includes('gasto')) return 'search-expenses';
    return 'search-payments';
  }
  return 'unknown';
}

function detectCategory(q: string): string | undefined {
  const lower = q.toLowerCase();
  // Quitar "gastos" / "factura" / "pago" para no matchear con "gas" en "gastos"
  const cleaned = lower.replace(/\b(gastos?|facturas?|pagos?|cobros?)\b/g, '');
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const k of keywords) {
      const re = new RegExp(`\\b${k}\\b`, 'i');
      if (re.test(cleaned)) return cat;
    }
  }
  return undefined;
}

function detectPartyName(q: string): string | undefined {
  // Patrones: "a Pedro", "de Movistar", "con Carlos", "a la empresa X"
  const lower = q.toLowerCase();
  const patterns = [
    /(?:\ba\s+|\bcon\s+|\bde\s+)([A-Z][\wáéíóú]+(?:\s+[A-Z][\wáéíóú]+)*)/,
    /(?:\ba\s+|\bcon\s+|\bde\s+)([a-záéíóú]+)/,
  ];
  for (const p of patterns) {
    const m = q.match(p);
    if (m) {
      const candidate = m[1]!.trim();
      // Excluir palabras-puente
      const blacklist = ['mes', 'trimestre', 'año', 'pasado', 'este', 'estos', 'todos'];
      if (!blacklist.includes(candidate.toLowerCase())) {
        return candidate;
      }
    }
  }
  return undefined;
}

function detectDateRange(q: string, today: Date = new Date()): DateRange | undefined {
  const lower = q.toLowerCase();
  const year = today.getFullYear();

  // este mes
  if (/este\s+mes/.test(lower)) {
    const start = new Date(Date.UTC(year, today.getMonth(), 1));
    const end = new Date(Date.UTC(year, today.getMonth() + 1, 0));
    return rangeFor(start, end, 'este mes');
  }

  // mes pasado
  if (/(mes\s+pasado|el\s+mes\s+anterior)/.test(lower)) {
    const start = new Date(Date.UTC(year, today.getMonth() - 1, 1));
    const end = new Date(Date.UTC(year, today.getMonth(), 0));
    return rangeFor(start, end, 'el mes pasado');
  }

  // este año / año pasado
  if (/(a[ñn]o\s+pasado|el\s+a[ñn]o\s+anterior)/.test(lower)) {
    const start = new Date(Date.UTC(year - 1, 0, 1));
    const end = new Date(Date.UTC(year - 1, 11, 31));
    return rangeFor(start, end, `el año ${year - 1}`);
  }
  if (/este\s+a[ñn]o/.test(lower)) {
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, 11, 31));
    return rangeFor(start, end, 'este año');
  }

  // este trimestre / trimestre pasado
  if (/(este\s+trimestre)/.test(lower)) {
    const q = Math.floor(today.getMonth() / 3);
    const start = new Date(Date.UTC(year, q * 3, 1));
    const end = new Date(Date.UTC(year, q * 3 + 3, 0));
    return rangeFor(start, end, `este trimestre (Q${q + 1})`);
  }
  if (/(trimestre\s+pasado)/.test(lower)) {
    const q = Math.floor(today.getMonth() / 3) - 1;
    const startYear = q < 0 ? year - 1 : year;
    const adjQ = q < 0 ? 3 : q;
    const start = new Date(Date.UTC(startYear, adjQ * 3, 1));
    const end = new Date(Date.UTC(startYear, adjQ * 3 + 3, 0));
    return rangeFor(start, end, `el trimestre pasado`);
  }

  // mes nombre
  for (const [name, m] of Object.entries(MONTH_NAMES)) {
    if (new RegExp(`\\b${name}\\b`).test(lower)) {
      const start = new Date(Date.UTC(year, m, 1));
      const end = new Date(Date.UTC(year, m + 1, 0));
      return rangeFor(start, end, name);
    }
  }

  return undefined;
}

function rangeFor(start: Date, end: Date, label: string): DateRange {
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
    humanLabel: label,
  };
}

function detectAmounts(q: string): { amountMin?: number; amountMax?: number } {
  const lower = q.toLowerCase();
  const out: { amountMin?: number; amountMax?: number } = {};
  // mayores/más de X
  const minMatch = lower.match(/(?:mayores?|m[áa]s)\s+(?:de\s+|que\s+)?(\d+(?:[.,]\d+)?)/);
  if (minMatch) out.amountMin = parseFloat(minMatch[1]!.replace(',', '.'));
  const maxMatch = lower.match(/(?:menores?|menos)\s+(?:de\s+|que\s+)?(\d+(?:[.,]\d+)?)/);
  if (maxMatch) out.amountMax = parseFloat(maxMatch[1]!.replace(',', '.'));
  return out;
}

function buildHumanInterpretation(parsed: ParsedQuery): string {
  const parts: string[] = [];
  if (parsed.intent === 'search-expenses') parts.push('Tus gastos');
  else if (parsed.intent === 'search-invoices') parts.push('Tus facturas');
  else if (parsed.intent === 'search-payments') parts.push('Tus pagos');
  else if (parsed.intent === 'tax-summary') parts.push('Tu resumen fiscal');
  else if (parsed.intent === 'calculate') parts.push('Cálculo solicitado');
  else parts.push('Búsqueda');

  if (parsed.category) parts.push(`de categoría "${parsed.category}"`);
  if (parsed.partyName) parts.push(`con "${parsed.partyName}"`);
  if (parsed.dateRange) parts.push(`en ${parsed.dateRange.humanLabel}`);
  if (parsed.amountMin !== undefined) parts.push(`>${parsed.amountMin}€`);
  if (parsed.amountMax !== undefined) parts.push(`<${parsed.amountMax}€`);

  return parts.join(' ');
}

export interface ParseQueryOptions {
  /** Fecha de referencia para rangos relativos */
  today?: Date;
}

/**
 * Parsea una query en lenguaje natural castellano a estructura
 * de búsqueda. Confidence indica fiabilidad — si <50%, mostrar al
 * usuario "no estoy seguro de qué buscas, ¿es esto?".
 */
export function parseQuery(query: string, options: ParseQueryOptions = {}): ParsedQuery {
  const today = options.today ?? new Date();
  const intent = detectIntent(query);
  const category = detectCategory(query);
  const partyName = detectPartyName(query);
  const dateRange = detectDateRange(query, today);
  const { amountMin, amountMax } = detectAmounts(query);

  // Confidence heurístico
  let confidence = 0;
  if (intent !== 'unknown') confidence += 40;
  if (category) confidence += 15;
  if (partyName) confidence += 15;
  if (dateRange) confidence += 20;
  if (amountMin !== undefined || amountMax !== undefined) confidence += 10;
  confidence = Math.min(100, confidence);

  const parsed: ParsedQuery = {
    intent,
    confidence,
    rawQuery: query,
    humanInterpretation: '',
  };
  if (category !== undefined) parsed.category = category;
  if (partyName !== undefined) parsed.partyName = partyName;
  if (dateRange !== undefined) parsed.dateRange = dateRange;
  if (amountMin !== undefined) parsed.amountMin = amountMin;
  if (amountMax !== undefined) parsed.amountMax = amountMax;

  parsed.humanInterpretation = buildHumanInterpretation(parsed);
  return parsed;
}
