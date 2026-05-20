// ============================================================================
// contractConstants.ts — Mapas visuales compartidos para Contratos
// ============================================================================
// Extraídos de ContractsTab.tsx para satisfacer la regla react-refresh/
// only-export-components: un componente y sus constantes exportadas juntas
// rompen el Fast Refresh de Vite. Aquí viven aisladas, sin componentes.
// ============================================================================

import type { ContractTier, ContractStatus, ExtendedBillingMode } from '@/types';

export const TIER_LABEL: Record<ContractTier, string> = {
  FREE: 'Básico',
  PRO: 'Pro',
  MAX: 'Élite',
};

export const TIER_BADGE: Record<ContractTier, 'gray' | 'blue' | 'purple'> = {
  FREE: 'gray',
  PRO: 'blue',
  MAX: 'purple',
};

export const BILLING_LABEL: Record<ExtendedBillingMode, string> = {
  FIXED: 'Cerrado',
  HOURLY: 'Por horas',
  HYBRID: 'Mixto',
  SUBSCRIPTION: 'Suscripción',
};

export const BILLING_BADGE: Record<ExtendedBillingMode, 'blue' | 'orange' | 'green' | 'purple'> = {
  FIXED: 'blue',
  HOURLY: 'orange',
  HYBRID: 'green',
  SUBSCRIPTION: 'purple',
};

export const STATUS_LABEL: Record<ContractStatus, string> = {
  ACTIVE: 'Activo',
  PAUSED: 'Pausado',
  CANCELLED: 'Cancelado',
};

export const STATUS_BADGE: Record<ContractStatus, 'green' | 'orange' | 'red'> = {
  ACTIVE: 'green',
  PAUSED: 'orange',
  CANCELLED: 'red',
};
