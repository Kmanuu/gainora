// ============================================================================
// qualityBadge.ts — Sello "Verificado Gainora" para firma email
// ============================================================================
// PLAN_UNICIDAD Ola U4.2 — generador de imagen/HTML del sello que el
// autónomo añade a su firma email. Click → página pública de verificación.
//
// Diferenciador único: ningún competidor lo hace. CAC− por publicidad
// gratis en cada email del autónomo (que manda decenas al mes).
//
// Función pura: produce SVG + URL pública. El frontend monta la imagen.
// ============================================================================

export interface QualityBadgeInput {
  /** Slug público del autónomo */
  tenantSlug: string;
  /** Periodo verificado (ej "2026-Q1" o "2026") */
  period: string;
  /** Score de fiabilidad (0-100) opcional — por defecto 99 */
  reliabilityScore?: number;
  /** ¿Tiene Verifactu activo y validado en ese periodo? */
  hasVerifactu?: boolean;
  /** Tema del badge */
  theme?: 'light' | 'dark';
}

export interface QualityBadgeOutput {
  /** SVG inline para embeber en firma email */
  svg: string;
  /** URL pública de verificación al hacer click */
  verifyUrl: string;
  /** Texto alt para accesibilidad */
  altText: string;
  /** HTML completo listo para pegar en firma email */
  emailSignatureHtml: string;
}

const DEFAULT_BASE_URL = 'https://verifica.gainora.app';

/**
 * Construye SVG inline minimalista (256×64) compatible con la mayoría de
 * clientes email (Gmail, Outlook, Apple Mail).
 */
function buildSvg(input: Required<QualityBadgeInput>, theme: 'light' | 'dark'): string {
  const bg = theme === 'dark' ? '#0f1729' : '#ffffff';
  const fg = theme === 'dark' ? '#ffffff' : '#0f1729';
  const accent = '#1f4ed8';
  const successIcon = input.hasVerifactu ? '✓' : '○';

  // Compact, copy-pasteable into <img src="data:image/svg+xml;base64,...">
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="64" viewBox="0 0 256 64">
  <rect width="256" height="64" rx="8" fill="${bg}" stroke="${accent}" stroke-width="2"/>
  <text x="16" y="24" font-family="-apple-system,system-ui,sans-serif" font-size="11" font-weight="600" fill="${fg}">VERIFICADO</text>
  <text x="16" y="38" font-family="-apple-system,system-ui,sans-serif" font-size="16" font-weight="700" fill="${accent}">Gainora</text>
  <text x="16" y="56" font-family="-apple-system,system-ui,sans-serif" font-size="9" fill="${fg}" opacity="0.7">${input.period} · score ${input.reliabilityScore}/100</text>
  <text x="232" y="42" font-family="-apple-system,system-ui,sans-serif" font-size="22" fill="${accent}" text-anchor="middle">${successIcon}</text>
</svg>`;
}

export function buildQualityBadge(input: QualityBadgeInput): QualityBadgeOutput {
  const filled: Required<QualityBadgeInput> = {
    tenantSlug: input.tenantSlug,
    period: input.period,
    reliabilityScore: input.reliabilityScore ?? 99,
    hasVerifactu: input.hasVerifactu ?? false,
    theme: input.theme ?? 'light',
  };

  const verifyUrl = `${DEFAULT_BASE_URL}/badge/${encodeURIComponent(
    filled.tenantSlug,
  )}/${encodeURIComponent(filled.period)}`;

  const svg = buildSvg(filled, filled.theme);
  const altText = `Verificado por Gainora · ${filled.period} · score ${filled.reliabilityScore}/100`;

  // Email signature HTML — usa SVG inline como data URI para evitar dependencia
  // de hosting de imágenes externas.
  const svgB64 = Buffer.from(svg).toString('base64');
  const emailSignatureHtml = `<a href="${verifyUrl}" target="_blank" rel="noopener" style="text-decoration:none;display:inline-block;">
  <img src="data:image/svg+xml;base64,${svgB64}" alt="${altText}" width="256" height="64" style="display:block;border:0;outline:none;"/>
</a>`;

  return {
    svg,
    verifyUrl,
    altText,
    emailSignatureHtml,
  };
}

/**
 * Devuelve true si el tenant cumple condiciones MÍNIMAS para mostrar
 * el badge: 1+ trimestres presentados con Gainora y reliabilityScore >= 75.
 */
export interface BadgeEligibilityInput {
  quartersPresentedWithGainora: number;
  reliabilityScore: number;
  hasOpenSeriousIssues: boolean;
}

export function isBadgeEligible(input: BadgeEligibilityInput): {
  eligible: boolean;
  reason?: string;
} {
  if (input.hasOpenSeriousIssues) {
    return {
      eligible: false,
      reason:
        'Tienes una incidencia fiscal grave sin resolver. Cuando la cierres, el sello se activa.',
    };
  }
  if (input.quartersPresentedWithGainora < 1) {
    return {
      eligible: false,
      reason: 'Presenta al menos 1 trimestre fiscal con Gainora para desbloquear el sello.',
    };
  }
  if (input.reliabilityScore < 75) {
    return {
      eligible: false,
      reason: `Tu score de fiabilidad fiscal está en ${input.reliabilityScore}. Sube por encima de 75 (revisa los puntos detectados) para obtener el sello.`,
    };
  }
  return { eligible: true };
}
