// ============================================================================
// boeSubvenciones.ts — Detector de subvenciones BOE relevantes al usuario
// ============================================================================
// PLAN_UNICIDAD Ola U10.5 — Diego: "el BOE publica subvenciones cada
// semana. Nadie las lee. Si tu actividad encaja con Kit Digital, Bonos
// Movilidad, ICEX, etc, Gainora te avisa".
//
// Función pura: dado perfil del usuario + lista de subvenciones activas,
// devuelve las relevantes con score de match.
// ============================================================================

export interface SubvencionBOE {
  /** ID estable BOE */
  id: string;
  /** Título publicación */
  title: string;
  /** Organismo emisor */
  organismo: string;
  /** Fecha publicación BOE */
  publishedAt: string;
  /** Fecha límite solicitud */
  deadlineAt: string;
  /** Importe máximo por beneficiario (€) */
  maxAmount: number;
  /** Sectores / CNAEs que aplican (lista) */
  targetSectors: string[];
  /** Comunidades autónomas elegibles (vacío = todas) */
  eligibleRegions: string[];
  /** Tamaño empresa: 'autonomo' | 'pyme' | 'empresa-mediana' */
  eligibleSize: ('autonomo' | 'pyme' | 'empresa-mediana')[];
  /** URL al BOE */
  boeUrl: string;
  /** Descripción humana breve */
  shortDescription: string;
}

export interface UserBusinessProfile {
  /** CNAE del autónomo (4 dígitos) */
  cnaeCode?: string;
  /** Comunidad autónoma */
  region:
    | 'andalucia'
    | 'aragon'
    | 'asturias'
    | 'baleares'
    | 'canarias'
    | 'cantabria'
    | 'castilla-leon'
    | 'castilla-mancha'
    | 'cataluna'
    | 'extremadura'
    | 'galicia'
    | 'madrid'
    | 'murcia'
    | 'navarra'
    | 'pais-vasco'
    | 'rioja'
    | 'valencia'
    | 'ceuta'
    | 'melilla';
  /** Años como autónomo */
  yearsAsFreelance: number;
  /** Facturación año anterior (€) */
  previousYearRevenue: number;
  /** Si tiene empleados */
  hasEmployees: boolean;
}

export interface MatchedSubvencion {
  subvencion: SubvencionBOE;
  /** Score de match 0-100 */
  matchScore: number;
  /** Razones del match */
  reasons: string[];
  /** Días restantes para solicitar */
  daysToDeadline: number;
  /** Si necesita acción urgente */
  isUrgent: boolean;
}

export interface MatchSubvencionesInput {
  profile: UserBusinessProfile;
  subvenciones: SubvencionBOE[];
  today?: Date;
}

function daysBetween(a: Date, b: Date): number {
  return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function scoreMatch(
  subvencion: SubvencionBOE,
  profile: UserBusinessProfile,
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // Región (peso alto)
  if (
    subvencion.eligibleRegions.length === 0 ||
    subvencion.eligibleRegions.includes(profile.region)
  ) {
    score += 30;
    if (subvencion.eligibleRegions.includes(profile.region)) {
      reasons.push(`Aplica a tu comunidad (${profile.region})`);
    } else {
      reasons.push('Subvención de ámbito nacional');
    }
  } else {
    // Si está limitada a otras regiones, descartar de plano
    return { score: 0, reasons: [] };
  }

  // Tamaño empresa
  const userSize: 'autonomo' | 'pyme' | 'empresa-mediana' = !profile.hasEmployees
    ? 'autonomo'
    : profile.previousYearRevenue < 2_000_000
      ? 'pyme'
      : 'empresa-mediana';
  if (subvencion.eligibleSize.includes(userSize)) {
    score += 25;
    reasons.push(`Tu tamaño (${userSize}) es elegible`);
  } else {
    return { score: 0, reasons: [] };
  }

  // Sector CNAE
  if (profile.cnaeCode && subvencion.targetSectors.length > 0) {
    const cnae2digit = profile.cnaeCode.slice(0, 2);
    if (subvencion.targetSectors.some((s) => s === profile.cnaeCode || s === cnae2digit)) {
      score += 30;
      reasons.push(`Tu sector (CNAE ${profile.cnaeCode}) está listado`);
    }
  } else if (subvencion.targetSectors.length === 0) {
    score += 15;
    reasons.push('Subvención abierta a todos los sectores');
  }

  // Importe atractivo (>3000€)
  if (subvencion.maxAmount > 3000) {
    score += 10;
    reasons.push(`Importe alto (hasta ${subvencion.maxAmount}€)`);
  }

  // Antigüedad >2 años (algunas exigen antigüedad)
  if (profile.yearsAsFreelance >= 2) {
    score += 5;
    reasons.push('Antigüedad suficiente como autónomo');
  }

  return { score: Math.min(100, score), reasons };
}

export function matchSubvenciones(input: MatchSubvencionesInput): MatchedSubvencion[] {
  const today = input.today ?? new Date();
  const results: MatchedSubvencion[] = [];

  for (const s of input.subvenciones) {
    const deadline = new Date(s.deadlineAt);
    if (deadline.getTime() < today.getTime()) continue; // vencida
    const { score, reasons } = scoreMatch(s, input.profile);
    if (score < 50) continue; // solo mostrar matches relevantes
    const days = daysBetween(today, deadline);
    results.push({
      subvencion: s,
      matchScore: score,
      reasons,
      daysToDeadline: days,
      isUrgent: days <= 14,
    });
  }

  results.sort((a, b) => {
    if (a.isUrgent && !b.isUrgent) return -1;
    if (!a.isUrgent && b.isUrgent) return 1;
    return b.matchScore - a.matchScore;
  });

  return results;
}
