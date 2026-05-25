// ============================================================================
// extensionContract.ts — Contrato JSON entre extensión y backend Gainora
// ============================================================================
// PLAN_UNICIDAD Ola U2 — define la API que consume la extensión navegador
// "Presento Contigo" cuando el autónomo está en sede.agenciatributaria.gob.es.
//
// La extensión detecta DOM, pide al backend "para tenant X, Q1, dame todas
// las casillas con valores y mapping AEAT". El backend devuelve este JSON.
// ============================================================================

import type { AeatField } from './aeatFieldMapper.js';

/** Petición de la extensión al backend */
export interface ExtensionStateRequest {
  /** Tenant del usuario (de la sesión Gainora) */
  tenantId: string;
  /** Modelo AEAT que se está rellenando */
  model: '303' | '130' | '390' | '349' | '347' | '111' | '115';
  /** Periodo: año + Q (o solo año para anuales) */
  year: number;
  quarter?: 1 | 2 | 3 | 4;
}

/** Respuesta del backend para alimentar la extensión */
export interface ExtensionStateResponse {
  /** Modelo + periodo confirmado */
  model: string;
  year: number;
  quarter?: number;
  /** Casillas mapeadas con valores calculados por Gainora */
  fields: AeatField[];
  /** Resumen ejecutivo para mostrar en el panel lateral */
  summary: {
    totalDevengado: number;
    totalDeducible: number;
    aIngresar: number;
    aCompensar: number;
  };
  /** Advertencias si Gainora ve algo raro al revisar */
  warnings: ExtensionWarning[];
  /** URL para volver a Gainora si el usuario quiere ver detalle */
  drillDownUrl: string;
  /** Cuándo se generaron estos números (ISO) */
  generatedAt: string;
}

export interface ExtensionWarning {
  field: number;
  severity: 'info' | 'warning' | 'critical';
  message: string;
}

/**
 * Selectores CSS estables que la extensión usa para detectar qué casilla
 * tiene el foco en sede.agenciatributaria.gob.es.
 *
 * IMPORTANTE: la AEAT puede cambiar el DOM en cualquier momento. Estos
 * selectores deben revisarse trimestralmente. Si rompen, hay fallback a
 * detección por atributo `aria-label` o `name`.
 */
export const AEAT_DOM_SELECTORS: Record<number, string[]> = {
  // Casilla X → array de selectores en orden de preferencia
  7: ['#cas07', 'input[name="cas07"]', 'input[aria-label*="casilla 07"]'],
  8: ['#cas08', 'input[name="cas08"]'],
  9: ['#cas09', 'input[name="cas09"]'],
  28: ['#cas28', 'input[name="cas28"]'],
  29: ['#cas29', 'input[name="cas29"]'],
  46: ['#cas46', 'input[name="cas46"]'],
  47: ['#cas47', 'input[name="cas47"]'],
  64: ['#cas64', 'input[name="cas64"]'],
  66: ['#cas66', 'input[name="cas66"]'],
  67: ['#cas67', 'input[name="cas67"]'],
  69: ['#cas69', 'input[name="cas69"]'],
  71: ['#cas71', 'input[name="cas71"]'],
  72: ['#cas72', 'input[name="cas72"]'],
};

/**
 * Manifest.json esqueleto que la extensión Chrome/Firefox usaría.
 * Se incluye aquí como referencia y para tests.
 */
export const EXTENSION_MANIFEST = {
  manifest_version: 3,
  name: 'Gainora — Presento Contigo',
  version: '0.1.0',
  description: 'Te acompaño en la sede AEAT mientras presentas tu trimestre',
  permissions: ['activeTab', 'storage'],
  host_permissions: ['https://sede.agenciatributaria.gob.es/*'],
  action: {
    default_title: 'Gainora — Presento Contigo',
    default_icon: 'icon-128.png',
  },
  content_scripts: [
    {
      matches: ['https://sede.agenciatributaria.gob.es/*'],
      js: ['content.js'],
      css: ['panel.css'],
      run_at: 'document_idle',
    },
  ],
  background: {
    service_worker: 'background.js',
  },
};

/**
 * Validador del JSON que devuelve el backend a la extensión.
 * Asegura que no llega data malformada que la extensión confunda.
 */
export class ExtensionContractError extends Error {}

export function validateExtensionResponse(data: unknown): ExtensionStateResponse {
  if (!data || typeof data !== 'object') {
    throw new ExtensionContractError('Response debe ser objeto');
  }
  const r = data as Partial<ExtensionStateResponse>;
  if (!r.model || !r.year) {
    throw new ExtensionContractError('Faltan model o year');
  }
  if (!Array.isArray(r.fields)) {
    throw new ExtensionContractError('fields debe ser array');
  }
  if (!r.summary || typeof r.summary !== 'object') {
    throw new ExtensionContractError('Falta summary');
  }
  if (!r.warnings || !Array.isArray(r.warnings)) {
    throw new ExtensionContractError('warnings debe ser array');
  }
  if (!r.generatedAt) {
    throw new ExtensionContractError('Falta generatedAt');
  }
  return r as ExtensionStateResponse;
}

/**
 * Helper: ¿qué casilla debería rellenarse según el DOM detectado por la
 * extensión? Recibe el elemento focado (por su id/name/aria-label) y
 * devuelve la casilla.
 */
export function detectFieldFromElement(elementInfo: {
  id?: string;
  name?: string;
  ariaLabel?: string;
}): number | null {
  for (const [fieldStr, selectors] of Object.entries(AEAT_DOM_SELECTORS)) {
    const field = Number(fieldStr);
    for (const sel of selectors) {
      // Selector tipo #cas07 → matchea id=cas07
      if (sel.startsWith('#') && elementInfo.id === sel.slice(1)) return field;
      // Selector tipo input[name="cas07"] → matchea name=cas07
      const nameMatch = sel.match(/name="([^"]+)"/);
      if (nameMatch && elementInfo.name === nameMatch[1]) return field;
      // Selector con aria-label
      const ariaMatch = sel.match(/aria-label\*="([^"]+)"/);
      if (ariaMatch && elementInfo.ariaLabel?.includes(ariaMatch[1])) return field;
    }
  }
  return null;
}
