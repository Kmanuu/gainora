// ============================================================================
// matchEngine.ts — Match algorithm marketplace de autónomos Gainora
// ============================================================================
// PLAN_UNICIDAD Ola U11 — un autónomo necesita diseñador para un proyecto.
// Gainora muestra 5 diseñadores con tarifa, reseñas, disponibilidad,
// ranking por (reseñas + proximidad + precio + responsividad).
//
// Function pura: dado searchQuery + listado de profiles, devuelve ranking
// con score y razones. NO necesita ML.
// ============================================================================

export type ProfessionalCategory =
  | 'diseñador-grafico'
  | 'desarrollador-web'
  | 'desarrollador-mobile'
  | 'copywriter'
  | 'fotografo'
  | 'video-editor'
  | 'traductor'
  | 'asesor-fiscal'
  | 'abogado'
  | 'consultor-marketing'
  | 'community-manager'
  | 'otros';

export interface MarketplaceProfile {
  tenantId: string;
  displayName: string;
  category: ProfessionalCategory;
  /** Tarifa típica €/h */
  hourlyRate: number;
  /** Ciudad o región */
  city: string;
  region: string;
  /** Disponible para nuevos proyectos esta semana */
  availableNow: boolean;
  /** Resumen de skills/portfolio */
  shortBio: string;
  /** Número de reseñas */
  reviewCount: number;
  /** Media de reseñas (0-5) */
  averageRating: number;
  /** % de proyectos completados con éxito */
  completionRate: number;
  /** Tiempo medio de respuesta a mensaje en horas */
  averageResponseHours: number;
  /** Si participa en Verifactu (signal calidad fiscal) */
  hasVerifactu: boolean;
}

export interface MarketplaceSearchQuery {
  category: ProfessionalCategory;
  /** Ciudad/región preferida */
  preferredRegion?: string;
  /** Tarifa máxima €/h */
  maxHourlyRate?: number;
  /** Sólo quien esté disponible ahora */
  requireAvailable: boolean;
  /** Rating mínimo */
  minRating?: number;
  /** Texto libre para matchear contra shortBio */
  searchText?: string;
}

export interface MatchedProfile {
  profile: MarketplaceProfile;
  matchScore: number;
  reasons: string[];
}

function scoreProfile(
  profile: MarketplaceProfile,
  query: MarketplaceSearchQuery,
): { score: number; reasons: string[] } {
  if (profile.category !== query.category) return { score: 0, reasons: [] };

  let score = 0;
  const reasons: string[] = [];

  // Disponibilidad: si se exige y no tiene, descarta
  if (query.requireAvailable && !profile.availableNow) {
    return { score: 0, reasons: [] };
  }
  if (profile.availableNow) {
    score += 15;
    reasons.push('Disponible esta semana');
  }

  // Rating
  if (query.minRating && profile.averageRating < query.minRating) {
    return { score: 0, reasons: [] };
  }
  if (profile.averageRating >= 4.5) {
    score += 20;
    reasons.push(
      `Rating excelente (${profile.averageRating.toFixed(1)}★ con ${profile.reviewCount} reseñas)`,
    );
  } else if (profile.averageRating >= 4) {
    score += 12;
    reasons.push(`Buen rating (${profile.averageRating.toFixed(1)}★)`);
  } else if (profile.reviewCount === 0) {
    score += 5;
    reasons.push('Profesional nuevo en el marketplace');
  }

  // Tarifa
  if (query.maxHourlyRate && profile.hourlyRate > query.maxHourlyRate) {
    return { score: 0, reasons: [] };
  }
  if (query.maxHourlyRate) {
    const ratio = (query.maxHourlyRate - profile.hourlyRate) / query.maxHourlyRate;
    score += Math.round(ratio * 15);
    reasons.push(`Tarifa ajustada (${profile.hourlyRate}€/h)`);
  }

  // Región
  if (query.preferredRegion && profile.region === query.preferredRegion) {
    score += 15;
    reasons.push(`En tu región (${profile.region})`);
  }

  // Completion rate
  if (profile.completionRate >= 95) {
    score += 10;
    reasons.push(`${profile.completionRate}% de proyectos completados con éxito`);
  }

  // Responsividad
  if (profile.averageResponseHours <= 4) {
    score += 8;
    reasons.push('Responde rápido (<4h)');
  }

  // Verifactu
  if (profile.hasVerifactu) {
    score += 7;
    reasons.push('Facturación verificada con Verifactu');
  }

  // Match texto libre en bio
  if (query.searchText && query.searchText.length > 2) {
    const lowerBio = profile.shortBio.toLowerCase();
    const tokens = query.searchText.toLowerCase().split(/\s+/);
    let matches = 0;
    for (const t of tokens) {
      if (t.length > 2 && lowerBio.includes(t)) matches++;
    }
    if (matches > 0) {
      score += matches * 5;
      reasons.push(`Bio menciona "${tokens.filter((t) => lowerBio.includes(t)).join(', ')}"`);
    }
  }

  return { score: Math.min(100, score), reasons };
}

export function matchProfessionals(
  query: MarketplaceSearchQuery,
  profiles: MarketplaceProfile[],
): MatchedProfile[] {
  const results: MatchedProfile[] = [];
  for (const p of profiles) {
    const { score, reasons } = scoreProfile(p, query);
    if (score > 0) {
      results.push({ profile: p, matchScore: score, reasons });
    }
  }
  results.sort((a, b) => b.matchScore - a.matchScore);
  return results;
}

/**
 * Calcula el fee 5% que Gainora se lleva del primer contrato vía
 * marketplace. Aplicable solo a la PRIMERA factura entre las partes
 * (cobros recurrentes no fee).
 */
export interface FirstContractFeeInput {
  netAmount: number;
  /** ¿Es la primera factura entre estos 2 tenants vía marketplace? */
  isFirstContract: boolean;
}

export function computeMarketplaceFee(input: FirstContractFeeInput): {
  feeAmount: number;
  feeRate: number;
  reason: string;
} {
  if (!input.isFirstContract) {
    return {
      feeAmount: 0,
      feeRate: 0,
      reason: 'No es primera factura entre estas partes — sin fee.',
    };
  }
  const feeRate = 0.05;
  const feeAmount = Math.round(input.netAmount * feeRate * 100) / 100;
  return {
    feeAmount,
    feeRate,
    reason: `5% del primer contrato vía marketplace (${input.netAmount}€ × 5%)`,
  };
}
