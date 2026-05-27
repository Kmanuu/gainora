// ============================================================================
// expenseClassifier.ts — Clasifica gastos en categorías AEAT con score
// ============================================================================
// Toma una descripción libre ("Mercadona Carrer Major 21,30€") y devuelve la
// categoría AEAT más probable con un score de confianza 0-1. Sin ML — sólo
// reglas léxicas + diccionario de proveedores conocidos. Es predecible,
// auditable y rápido. Score puede usarse para decidir si requerir
// confirmación manual.
//
// Diseñado para autónomos profesionales en estimación directa. Las
// categorías mapean directamente con las partidas deducibles del IRPF:
//
//   - SUMINISTROS         (luz, agua, gas, internet, teléfono)
//   - COMBUSTIBLE         (gasolina, gasoil — sólo deducible parcial)
//   - DIETAS              (manutención hasta 26,67€/día España)
//   - VIAJES              (transporte profesional, taxi, AVE, hotel)
//   - MATERIAL_OFICINA    (papelería, tinta, software <300€)
//   - SERVICIOS_PROFESIONALES (asesoría, gestoría, abogado)
//   - FORMACION           (cursos, libros profesionales)
//   - PUBLICIDAD          (Google Ads, Meta Ads, dominios web)
//   - SEGUROS             (RC profesional, salud, vehículo)
//   - CUOTAS              (colegios profesionales, asociaciones)
//   - REPARACIONES        (mantenimiento, suministros oficina)
//   - ALIMENTACION        (supermercado — generalmente NO deducible)
//   - OTROS               (catch-all)
// ============================================================================

export type ExpenseCategory =
  | 'SUMINISTROS'
  | 'COMBUSTIBLE'
  | 'DIETAS'
  | 'VIAJES'
  | 'MATERIAL_OFICINA'
  | 'SERVICIOS_PROFESIONALES'
  | 'FORMACION'
  | 'PUBLICIDAD'
  | 'SEGUROS'
  | 'CUOTAS'
  | 'REPARACIONES'
  | 'ALIMENTACION'
  | 'OTROS';

export interface ClassificationResult {
  category: ExpenseCategory;
  /** Score 0-1 de confianza. */
  confidence: number;
  /** Reglas que dispararon el match (para auditoría). */
  matchedRules: string[];
  /** Categorías alternativas ordenadas por score (top 3). */
  alternatives: Array<{ category: ExpenseCategory; confidence: number }>;
  /** True si el score es alto (>0.7), false si necesita confirmación manual. */
  highConfidence: boolean;
}

// ---- Diccionario de proveedores conocidos ----------------------------------

const MERCHANT_HINTS: Array<{
  patterns: RegExp[];
  category: ExpenseCategory;
  weight: number;
}> = [
  // Suministros
  {
    patterns: [
      /\biberdrola\b/i,
      /\bendesa\b/i,
      /\bnaturgy\b/i,
      /\brepsol\s+(luz|energ)/i,
      /\bedp\s+energ/i,
      /\bholaluz\b/i,
      /\bcanal\s+isabel/i,
      /\baqualia\b/i,
      /\bemasesa\b/i,
    ],
    category: 'SUMINISTROS',
    weight: 0.95,
  },
  {
    patterns: [
      /\bmovistar\b/i,
      /\bvodafone\b/i,
      /\borange\b/i,
      /\beuskaltel\b/i,
      /\bjazztel\b/i,
      /\bmasmovil\b/i,
      /\byoigo\b/i,
      /\bpepephone\b/i,
      /\bdigi\b/i,
      /\blowi\b/i,
    ],
    category: 'SUMINISTROS',
    weight: 0.9,
  },
  // Combustible
  {
    patterns: [
      /\brepsol\b/i,
      /\bcepsa\b/i,
      /\bgalp\b/i,
      /\bbp\s/i,
      /\bshell\b/i,
      /\bavia\b/i,
      /\bgasolinera\b/i,
      /\bgaslan\b/i,
      /\bgasolin/i,
    ],
    category: 'COMBUSTIBLE',
    weight: 0.9,
  },
  // Viajes
  {
    patterns: [/\brenfe\b/i, /\bave\b/i, /\bavlo\b/i, /\biryo\b/i, /\bouigo\b/i, /\balsa\b/i],
    category: 'VIAJES',
    weight: 0.95,
  },
  {
    patterns: [
      /\bcabify\b/i,
      /\buber\b/i,
      /\bbolt\b/i,
      /\bfree\s*now\b/i,
      /\btaxi\b/i,
      /\bmytaxi\b/i,
    ],
    category: 'VIAJES',
    weight: 0.9,
  },
  {
    patterns: [
      /\bbooking\.com\b/i,
      /\bairbnb\b/i,
      /\bhotel\b/i,
      /\bhostal\b/i,
      /\bparador\b/i,
      /\bnh\s+hotels/i,
      /\biberostar\b/i,
      /\bmelia\b/i,
    ],
    category: 'VIAJES',
    weight: 0.9,
  },
  {
    patterns: [
      /\bryanair\b/i,
      /\biberia\b/i,
      /\bvueling\b/i,
      /\bair\s+europa\b/i,
      /\beasyjet\b/i,
      /\bbinter\b/i,
    ],
    category: 'VIAJES',
    weight: 0.95,
  },
  // Material oficina
  {
    patterns: [
      /\bamazon\b/i,
      /\bcarrefour\s+office/i,
      /\bworten\b/i,
      /\bmediamarkt\b/i,
      /\bpccomponent/i,
      /\babadia\b/i,
      /\bel\s+corte\s+ingl/i,
    ],
    category: 'MATERIAL_OFICINA',
    weight: 0.55, // ambiguo: amazon puede ser cualquier cosa
  },
  // Publicidad
  {
    patterns: [
      /\bgoogle\s+ads\b/i,
      /\bgoogle\s+adwords\b/i,
      /\bmeta\s+ads\b/i,
      /\bfacebook\s+ads\b/i,
      /\blinkedin\s+ads\b/i,
      /\btiktok\s+ads\b/i,
      /\bgodaddy\b/i,
      /\bnamecheap\b/i,
      /\bionos\b/i,
      /\b\.com\b/i,
      /\b\.es\b/i,
    ],
    category: 'PUBLICIDAD',
    weight: 0.85,
  },
  // Servicios profesionales
  {
    patterns: [
      /\bgesti[oó]n\b/i,
      /\basesor/i,
      /\bnotar[ií]a\b/i,
      /\babogado/i,
      /\bregistro\s+mercantil/i,
      /\bgestori/i,
    ],
    category: 'SERVICIOS_PROFESIONALES',
    weight: 0.9,
  },
  // Alimentación / supermercados
  {
    patterns: [
      /\bmercadona\b/i,
      /\blidl\b/i,
      /\baldi\b/i,
      /\bdia\b/i,
      /\beroski\b/i,
      /\bconsum\b/i,
      /\bahorramas\b/i,
      /\bcaprabo\b/i,
      /\bcondis\b/i,
      /\bsupermercado\b/i,
      /\balcampo\b/i,
    ],
    category: 'ALIMENTACION',
    weight: 0.95,
  },
  // Dietas (restaurante con importe bajo)
  {
    patterns: [
      /\brestaurante\b/i,
      /\bbar\s/i,
      /\bcaf[eé]\b/i,
      /\bbrasserie\b/i,
      /\bcerveceria\b/i,
      /\bmenu\s+del\s+d/i,
      /\btasca\b/i,
      /\bvinoteca\b/i,
    ],
    category: 'DIETAS',
    weight: 0.65, // ambiguo: podría ser personal
  },
  // Seguros
  {
    patterns: [
      /\bmapfre\b/i,
      /\bmutua\s+madrile/i,
      /\bsanitas\b/i,
      /\badeslas\b/i,
      /\bdkv\b/i,
      /\baxa\b/i,
      /\ballianz\b/i,
      /\bzurich\b/i,
      /\bcaser\b/i,
      /\bgenerali\b/i,
      /\bseguro\b/i,
    ],
    category: 'SEGUROS',
    weight: 0.85,
  },
  // Cuotas
  {
    patterns: [
      /\bcolegio\s+oficial/i,
      /\bcolegio\s+profesional/i,
      /\bcoa[a-z]\b/i,
      /\bcgae\b/i,
      /\bcot[oó]\b/i,
      /\basociaci[oó]n\b/i,
    ],
    category: 'CUOTAS',
    weight: 0.85,
  },
  // Formación
  {
    patterns: [
      /\budemy\b/i,
      /\bcoursera\b/i,
      /\bpluralsight\b/i,
      /\bdomestika\b/i,
      /\bcursos?\b/i,
      /\bm[aá]ster\b/i,
      /\bbootcamp\b/i,
      /\blinkedin\s+learning\b/i,
      /\beditorial\b/i,
      /\blibrer[ií]a\b/i,
    ],
    category: 'FORMACION',
    weight: 0.8,
  },
  // Software SaaS (material oficina cuando <300€)
  {
    patterns: [
      /\bnotion\b/i,
      /\bslack\b/i,
      /\bzoom\b/i,
      /\bdropbox\b/i,
      /\bgoogle\s+workspace\b/i,
      /\bmicrosoft\s+365\b/i,
      /\boffice\s+365\b/i,
      /\badobe\b/i,
      /\bfigma\b/i,
      /\bgithub\b/i,
      /\bvercel\b/i,
      /\baws\b/i,
    ],
    category: 'MATERIAL_OFICINA',
    weight: 0.85,
  },
];

// ---- Reglas semánticas adicionales -----------------------------------------

const SEMANTIC_RULES: Array<{
  test: (lower: string) => boolean;
  category: ExpenseCategory;
  weight: number;
  label: string;
}> = [
  {
    test: (s) => /\bgasolin|\bdi[eé]sel|\bgas[oó]il|\brepostaje\b/i.test(s),
    category: 'COMBUSTIBLE',
    weight: 0.9,
    label: 'palabra combustible',
  },
  {
    test: (s) => /\bluz|electricidad|agua|gas\s+natural|fibra|internet|tel[eé]fono\b/i.test(s),
    category: 'SUMINISTROS',
    weight: 0.85,
    label: 'palabra suministro',
  },
  {
    test: (s) => /\bvuelo|billete\s+tren|estaci[oó]n|aeropuerto|hotel|hospedaje\b/i.test(s),
    category: 'VIAJES',
    weight: 0.85,
    label: 'palabra viaje',
  },
  {
    test: (s) => /\bcomida|almuerzo|cena|men[uú]\s+del\s+d[ií]a|desayuno\b/i.test(s),
    category: 'DIETAS',
    weight: 0.75,
    label: 'palabra dieta',
  },
  {
    test: (s) => /\bcurso|formaci[oó]n|libro|manual|workshop\b/i.test(s),
    category: 'FORMACION',
    weight: 0.8,
    label: 'palabra formación',
  },
  {
    test: (s) => /\bseguro|p[oó]liza|prima\s+anual\b/i.test(s),
    category: 'SEGUROS',
    weight: 0.85,
    label: 'palabra seguro',
  },
  {
    test: (s) => /\bcuota|colegiaci[oó]n|asociaci[oó]n|sindicato\b/i.test(s),
    category: 'CUOTAS',
    weight: 0.8,
    label: 'palabra cuota',
  },
  {
    test: (s) => /\bdominio|hosting|servidor|saas|suscripci[oó]n\s+sw\b/i.test(s),
    category: 'PUBLICIDAD',
    weight: 0.6,
    label: 'palabra dominio',
  },
];

// ---- Helpers --------------------------------------------------------------

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // sin tildes
    .toLowerCase()
    .trim();
}

// ---- API ------------------------------------------------------------------

export function classifyExpense(description: string, amount?: number): ClassificationResult {
  if (!description || description.trim().length === 0) {
    return {
      category: 'OTROS',
      confidence: 0,
      matchedRules: [],
      alternatives: [],
      highConfidence: false,
    };
  }

  const normalized = normalize(description);
  const scores = new Map<ExpenseCategory, number>();
  const matchedRules: string[] = [];

  // 1. Match con merchants conocidos
  for (const hint of MERCHANT_HINTS) {
    for (const pattern of hint.patterns) {
      if (pattern.test(normalized)) {
        scores.set(hint.category, (scores.get(hint.category) ?? 0) + hint.weight);
        matchedRules.push(`merchant:${pattern.source}→${hint.category}`);
        break; // un patrón por hint
      }
    }
  }

  // 2. Reglas semánticas
  for (const rule of SEMANTIC_RULES) {
    if (rule.test(normalized)) {
      scores.set(rule.category, (scores.get(rule.category) ?? 0) + rule.weight);
      matchedRules.push(`semantic:${rule.label}→${rule.category}`);
    }
  }

  // 3. Boost por contexto de importe (sólo afina, no decide)
  if (amount !== undefined && amount > 0) {
    // Si supermercado y importe <50€, probablemente dietas/comida personal.
    if (scores.has('ALIMENTACION') && amount < 50) {
      // mantenemos categoría
    }
    // Restaurante con importe <30€ — más probable dieta deducible.
    if (scores.has('DIETAS') && amount <= 30) {
      scores.set('DIETAS', (scores.get('DIETAS') ?? 0) + 0.1);
    }
  }

  if (scores.size === 0) {
    return {
      category: 'OTROS',
      confidence: 0.2,
      matchedRules: ['fallback:no-match'],
      alternatives: [],
      highConfidence: false,
    };
  }

  // Ordenar por score descendente
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const topScore = ranked[0]![1];
  // Normalizar a 0-1 (los pesos pueden sumar >1 si varias reglas matchean)
  const top: ExpenseCategory = ranked[0]![0];
  const confidence = Math.min(1, topScore);

  const alternatives = ranked.slice(1, 4).map(([category, score]) => ({
    category,
    confidence: Math.min(1, score),
  }));

  return {
    category: top,
    confidence: Math.round(confidence * 100) / 100,
    matchedRules,
    alternatives,
    highConfidence: confidence > 0.7,
  };
}

/** Versión batch — clasifica varios gastos a la vez. */
export function classifyExpenses(
  rows: Array<{ description: string; amount?: number }>,
): ClassificationResult[] {
  return rows.map((r) => classifyExpense(r.description, r.amount));
}
