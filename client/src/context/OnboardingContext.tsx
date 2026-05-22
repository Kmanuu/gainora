// ============================================================================
// OnboardingContext.tsx — Estado global del tutorial de bienvenida
// ============================================================================
// Gestiona el flujo actual (el tutorial principal de 5 pasos, o
// un mini-tutorial específico de alguna página).
//
// La marca "ya hice el tutorial" se persiste a dos niveles:
//   1. Backend en `tenant.settings.onboardingDoneAt` (sobrevive a cambios
//      de navegador / portátil — antes era sólo localStorage y volvía a
//      salir el wizard si reinstalabas el navegador).
//   2. localStorage local como cache rápida — evita un fetch en cada
//      arranque y permite seguir funcionando offline.
// El flag de localStorage tiene la última palabra para skip rápido.
// ============================================================================

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

export type FlowType = 'main' | 'fixed_costs' | 'projects' | 'time' | null;

interface OnboardingContextValue {
  activeFlow: FlowType;
  currentStep: number;
  open: (flow?: FlowType) => void;
  close: () => void;
  next: (maxSteps?: number) => void;
  prev: () => void;
  goTo: (step: number) => void;
  resumeMain: (step: number) => void;
}

const STORAGE_KEY = 'hp_onboarding_done';

interface MeResponse {
  tenant?: { settings?: { onboardingDoneAt?: string | null } | null };
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

async function isOnboardingDoneBackend(): Promise<boolean> {
  try {
    const me = await api.get<MeResponse>('/v1/me');
    const at = me.tenant?.settings?.onboardingDoneAt;
    return typeof at === 'string' && at.length > 0;
  } catch {
    // Si el fetch falla, asumimos que NO está hecho para no perder el
    // tutorial — peor escenario es enseñárselo una segunda vez al
    // usuario, mejor que ocultarlo a alguien que lo necesita.
    return false;
  }
}

async function markOnboardingDoneBackend() {
  try {
    await api.patch('/v1/me/tenant', { onboardingDoneAt: new Date().toISOString() });
  } catch {
    // Silencioso: localStorage ya conserva el estado para esta sesión y
    // dispositivo. Volveremos a intentar la próxima vez que se cierre.
  }
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [activeFlow, setActiveFlow] = useState<FlowType>(null);
  const [currentStep, setCurrentStep] = useState(0);

  // Abre el tutorial principal automáticamente sólo para OWNER en su
  // primera visita. Otros roles (SUPERADMIN/ADMIN/EMPLOYEE/VIEWER) no
  // tienen un tenant que configurar — heredan del OWNER.
  useEffect(() => {
    if (user?.role !== 'OWNER') return;
    if (localStorage.getItem(STORAGE_KEY)) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    (async () => {
      // El usuario podría haber cerrado el tutorial en otro dispositivo
      // o navegador. Antes de abrirlo, comprobamos en el backend.
      const done = await isOnboardingDoneBackend();
      if (cancelled) return;
      if (done) {
        localStorage.setItem(STORAGE_KEY, 'true');
        return;
      }
      timer = setTimeout(() => {
        setActiveFlow('main');
        setCurrentStep(0);
      }, 800);
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [user?.role]);

  const open = useCallback((flow: FlowType = 'main') => {
    setCurrentStep(0);
    setActiveFlow(flow);
  }, []);

  const close = useCallback(() => {
    setActiveFlow(null);
    localStorage.setItem(STORAGE_KEY, 'true');
    void markOnboardingDoneBackend();
  }, []);

  const next = useCallback((maxSteps: number = 5) => {
    setCurrentStep((prev) => {
      if (prev >= maxSteps - 1) {
        setActiveFlow(null);
        localStorage.setItem(STORAGE_KEY, 'true');
        void markOnboardingDoneBackend();
        return prev;
      }
      return prev + 1;
    });
  }, []);

  const prev = useCallback(() => {
    setCurrentStep((prev) => Math.max(0, prev - 1));
  }, []);

  const goTo = useCallback((step: number) => {
    setCurrentStep(Math.max(0, step));
  }, []);

  const resumeMain = useCallback((step: number) => {
    setActiveFlow('main');
    setCurrentStep(step);
  }, []);

  return (
    <OnboardingContext.Provider
      value={{ activeFlow, currentStep, open, close, next, prev, goTo, resumeMain }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding debe usarse dentro de <OnboardingProvider>');
  return ctx;
}
