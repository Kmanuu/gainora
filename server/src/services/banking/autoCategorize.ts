// ============================================================================
// autoCategorize.ts — Categorización automática de movimientos bancarios
// ============================================================================
// PLAN_UNICIDAD Ola U8.2 — dado un movimiento bancario, asigna categoría
// + confianza. Heurística determinista (sin LLM) basada en patterns de
// descripciones reales de bancos españoles.
//
// El usuario corrige una vez y la próxima vez se sugiere igual (regla
// personal). Sin Gemini todavía — fallback determinista.
// ============================================================================

export type ExpenseCategory =
  | 'SUMINISTROS' // luz, agua, gas, internet, teléfono
  | 'ALQUILER' // renta, oficina
  | 'COMIDA' // restaurantes, bares, cafeterías
  | 'TRANSPORTE' // taxi, gasolina, parking, transporte público
  | 'FORMACION' // cursos, libros, suscripciones formación
  | 'HARDWARE' // ordenadores, móviles, equipo
  | 'SOFTWARE' // suscripciones software, SaaS
  | 'HONORARIOS' // asesoría, gestoría, abogado
  | 'COMERCIO' // compras genéricas (Amazon, Carrefour)
  | 'SUPERMERCADO' // mercadona, lidl, etc.
  | 'BANCO' // comisiones, intereses
  | 'IMPUESTOS' // hacienda, ayuntamiento, ss
  | 'NOMINA' // nóminas a empleados
  | 'INVERSION' // compra-venta acciones, criptos
  | 'OCIO' // entretenimiento, cine, streaming
  | 'PERSONAL' // gastos personales (NO deducibles)
  | 'UNCATEGORIZED'; // no detectada

export interface CategorizationResult {
  category: ExpenseCategory;
  /** Confianza 0-100 */
  confidence: number;
  /** % deducible típico para la categoría (0-100) */
  defaultDeductibility: number;
  /** Razón del match */
  reason: string;
  /** Si necesita confirmación manual (confidence < 80) */
  needsConfirmation: boolean;
}

interface CategoryRule {
  category: ExpenseCategory;
  /** Keywords que aparecen en el concepto bancario */
  keywords: RegExp[];
  /** Deducibilidad por defecto */
  deductibility: number;
}

const RULES: CategoryRule[] = [
  // SUMINISTROS
  {
    category: 'SUMINISTROS',
    keywords: [
      /\bmovistar\b/i,
      /\borange\b/i,
      /\bvodafone\b/i,
      /\bmasmovil\b/i,
      /\bo2\b/i,
      /\bjazztel\b/i,
      /\bdigi\s/i,
      /\biberdrola\b/i,
      /\bendesa\b/i,
      /\bnaturgy\b/i,
      /\brepsol\s+electric/i,
      /\bcanal\s+isabel/i,
      /\baqualia\b/i,
      /\bnedgia\b/i,
    ],
    deductibility: 80, // hay autónomos con oficina y otros home-office
  },
  // ALQUILER
  {
    category: 'ALQUILER',
    keywords: [
      /\balquiler\b/i,
      /\bcobro\s+alquiler/i,
      /\brenta\s+local/i,
      /\boficina\b/i,
      /coworking/i,
    ],
    deductibility: 100,
  },
  // SUPERMERCADO
  {
    category: 'SUPERMERCADO',
    keywords: [
      /\bmercadona\b/i,
      /\blidl\b/i,
      /\bcarrefour\b/i,
      /\balcampo\b/i,
      /\beroski\b/i,
      /\bdia\s/i,
      /\bdia\b/i,
      /\bahorramas\b/i,
      /\bsupermercado\b/i,
    ],
    deductibility: 0, // por defecto personal, NO deducible
  },
  // COMIDA / RESTAURANTES
  {
    category: 'COMIDA',
    keywords: [
      /\brestaurante\b/i,
      /\bbar\b/i,
      /\bcafeteria\b/i,
      /\bcafetería\b/i,
      /\bmcdonalds\b/i,
      /\bburger\b/i,
      /\bstarbucks\b/i,
      /\bglovo\b/i,
      /\buber\s*eats\b/i,
      /\bjust\s*eat\b/i,
      /\bdeliveroo\b/i,
    ],
    deductibility: 50, // comidas con clientes 100, personal 0
  },
  // TRANSPORTE
  {
    category: 'TRANSPORTE',
    keywords: [
      /\bcabify\b/i,
      /\buber\b/i,
      /\btaxi\b/i,
      /\brenfe\b/i,
      /\bave\b/i,
      /\bvueling\b/i,
      /\bryanair\b/i,
      /\biberia\b/i,
      /\bmetro\b/i,
      /\bemt\b/i,
      /\brepsol\b/i,
      /\bcepsa\b/i,
      /\bbp\b/i,
      /\bgalp\b/i,
      /\bgasolina\b/i,
      /\bparking\b/i,
      /\bsaba\b/i,
      /peaje/i,
    ],
    deductibility: 80,
  },
  // FORMACION
  {
    category: 'FORMACION',
    keywords: [
      /\budemy\b/i,
      /\bcoursera\b/i,
      /\bplatzi\b/i,
      /\bdomestika\b/i,
      /libros?/i,
      /\bamazon\s+kindle/i,
      /\bblinkist\b/i,
      /curso/i,
      /formaci[oó]n/i,
    ],
    deductibility: 100,
  },
  // SOFTWARE
  {
    category: 'SOFTWARE',
    keywords: [
      /\bgithub\b/i,
      /\bnotion\b/i,
      /\bfigma\b/i,
      /\badobe\b/i,
      /\boffice\s*365\b/i,
      /\bmicrosoft\b/i,
      /\bzoom\b/i,
      /\bslack\b/i,
      /\bgoogle\s+workspace\b/i,
      /\bdropbox\b/i,
      /\baws\b/i,
      /\bvercel\b/i,
      /\bcloudflare\b/i,
      /\bstripe\b/i,
      /\bnetlify\b/i,
      /linear\.app/i,
    ],
    deductibility: 100,
  },
  // HARDWARE
  {
    category: 'HARDWARE',
    keywords: [
      /\bapple\s+store\b/i,
      /\bmediamarkt\b/i,
      /\bworten\b/i,
      /\bpccomponentes\b/i,
      /\bmacbook\b/i,
      /\bipad\b/i,
      /\biphone\b/i,
      /\bsamsung\b/i,
      /\bdell\b/i,
      /\bhp\b/i,
      /\blenovo\b/i,
    ],
    deductibility: 80,
  },
  // HONORARIOS
  {
    category: 'HONORARIOS',
    keywords: [
      /asesor[íi]a/i,
      /gestor[íi]a/i,
      /\babogado\b/i,
      /\bnotario\b/i,
      /\bregistro\s+mercantil\b/i,
    ],
    deductibility: 100,
  },
  // BANCO
  {
    category: 'BANCO',
    keywords: [
      /comisi[oó]n/i,
      /intereses\s+deudores/i,
      /mantenimiento\s+cuenta/i,
      /transferencia\s+enviada/i,
      /transferencia\s+sepa/i,
    ],
    deductibility: 100,
  },
  // IMPUESTOS
  {
    category: 'IMPUESTOS',
    keywords: [
      /\baeat\b/i,
      /agencia\s+tributaria/i,
      /seguridad\s+social/i,
      /tgss/i,
      /modelo\s+(303|130|111|115|349|390|347|100)/i,
      /ayuntamiento/i,
      /\bibi\b/i,
    ],
    deductibility: 0, // se contabiliza diferente, no es "gasto deducible"
  },
  // INVERSION
  {
    category: 'INVERSION',
    keywords: [
      /\bbinance\b/i,
      /\bcoinbase\b/i,
      /\bkraken\b/i,
      /\bdegiro\b/i,
      /\binteractive\s+brokers\b/i,
      /trading/i,
    ],
    deductibility: 0,
  },
  // OCIO
  {
    category: 'OCIO',
    keywords: [
      /\bnetflix\b/i,
      /\bspotify\b/i,
      /\bdisney\b/i,
      /\bhbo\b/i,
      /\bamazon\s+prime\b/i,
      /cine/i,
      /teatro/i,
      /gimnasio/i,
    ],
    deductibility: 0,
  },
  // COMERCIO genérico
  {
    category: 'COMERCIO',
    keywords: [/\bamazon\b/i, /\bel\s+corte\s+ingl[eé]s\b/i, /\bzara\b/i],
    deductibility: 50, // depende mucho del producto
  },
];

export function autoCategorize(description: string): CategorizationResult {
  for (const rule of RULES) {
    for (const kw of rule.keywords) {
      if (kw.test(description)) {
        return {
          category: rule.category,
          confidence: 85,
          defaultDeductibility: rule.deductibility,
          reason: `Coincidencia con keyword "${kw.source}"`,
          needsConfirmation: rule.deductibility !== 0 && rule.deductibility !== 100,
        };
      }
    }
  }

  return {
    category: 'UNCATEGORIZED',
    confidence: 0,
    defaultDeductibility: 0,
    reason: 'No se detectó categoría — necesita asignación manual',
    needsConfirmation: true,
  };
}

/**
 * Personaliza la categorización aprendiendo del histórico del usuario:
 * si Adriana siempre marca "Movistar" como SUMINISTROS al 100% deducible
 * (porque su factura es 100% empresarial), la regla aprendida lo refleja.
 */
export interface LearnedRule {
  /** Substring del concepto que identifica el patrón */
  conceptPattern: string;
  category: ExpenseCategory;
  deductibility: number;
  /** Veces que el usuario lo confirmó */
  timesConfirmed: number;
}

export function applyLearnedRules(
  description: string,
  rules: LearnedRule[],
): CategorizationResult | null {
  // Las reglas aprendidas tienen PRIORIDAD sobre las heurísticas globales
  for (const rule of rules) {
    if (description.toLowerCase().includes(rule.conceptPattern.toLowerCase())) {
      return {
        category: rule.category,
        confidence: Math.min(99, 70 + rule.timesConfirmed * 5),
        defaultDeductibility: rule.deductibility,
        reason: `Regla personal aprendida (${rule.timesConfirmed} confirmaciones)`,
        needsConfirmation: rule.timesConfirmed < 3,
      };
    }
  }
  return null;
}
