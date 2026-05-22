// ============================================================================
// AuthContext.tsx — Estado global de autenticación
// ============================================================================
// Provee: user, tenant, isAuthenticated, isLoading, login, register, logout
// Persiste tokens en localStorage. Restaura sesión al recargar la página.
// ============================================================================

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { api } from '@/lib/api';
import type { AuthUser, AuthTenant, AuthResponse } from '@/types';

// ---------------------------------------------------------------------------
// Tipos del contexto
// ---------------------------------------------------------------------------

interface AuthContextValue {
  user: AuthUser | null;
  tenant: AuthTenant | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** Si el ASESOR está operando bajo el tenant de un cliente vía switcher. */
  actingAsAsesor: boolean;
  login: (params: LoginParams) => Promise<void>;
  register: (params: RegisterParams) => Promise<void>;
  logout: () => void;
  updateUser: (partial: Partial<AuthUser>) => void;
  /** Modo asesor B2B2C: cambia tenant activo. Pasa null para volver al
   *  tenant propio del asesor. */
  switchTenant: (tenantId: string | null) => Promise<void>;
}

interface LoginParams {
  email: string;
  password: string;
}

interface RegisterParams {
  tenantName: string;
  tenantSlug: string;
  fullName: string;
  email: string;
  password: string;
}

// ---------------------------------------------------------------------------
// Helpers de localStorage
// ---------------------------------------------------------------------------

const STORAGE_KEYS = {
  accessToken: 'accessToken',
  refreshToken: 'refreshToken',
  user: 'hp_user',
  tenant: 'hp_tenant',
} as const;

function saveSession(res: AuthResponse) {
  localStorage.setItem(STORAGE_KEYS.accessToken, res.accessToken);
  localStorage.setItem(STORAGE_KEYS.refreshToken, res.refreshToken);
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(res.user));
  localStorage.setItem(STORAGE_KEYS.tenant, JSON.stringify(res.tenant));
}

function clearSession() {
  Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
}

function loadSession(): { user: AuthUser; tenant: AuthTenant } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.user);
    const rawTenant = localStorage.getItem(STORAGE_KEYS.tenant);
    const token = localStorage.getItem(STORAGE_KEYS.accessToken);
    if (!raw || !rawTenant || !token) return null;
    return {
      user: JSON.parse(raw) as AuthUser,
      tenant: JSON.parse(rawTenant) as AuthTenant,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Contexto
// ---------------------------------------------------------------------------

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY_ACTING = 'hp_acting_as_asesor';

function loadActingFlag(): boolean {
  return localStorage.getItem(STORAGE_KEY_ACTING) === 'true';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => loadSession()?.user ?? null);
  const [tenant, setTenant] = useState<AuthTenant | null>(() => loadSession()?.tenant ?? null);
  const [actingAsAsesor, setActingAsAsesor] = useState<boolean>(() => loadActingFlag());
  const [isLoading] = useState(false);

  const login = useCallback(async (params: LoginParams) => {
    const res = await api.post<AuthResponse>('/auth/login', params);
    saveSession(res);
    setUser(res.user);
    setTenant(res.tenant);
  }, []);

  const register = useCallback(async (params: RegisterParams) => {
    const res = await api.post<AuthResponse>('/auth/register', params);
    saveSession(res);
    setUser(res.user);
    setTenant(res.tenant);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setTenant(null);
  }, []);

  const updateUser = useCallback((partial: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...partial };
      localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const switchTenant = useCallback(
    async (tenantId: string | null) => {
      interface SwitchResponse {
        accessToken: string;
        tenantId: string;
        tenantName?: string;
        tenantSlug?: string;
        actingAsAsesor: boolean;
        message: string;
      }
      const res = await api.post<SwitchResponse>('/v1/asesor/switch-tenant', { tenantId });
      // Sustituimos el accessToken por el nuevo (lleva el tenantId del cliente).
      localStorage.setItem(STORAGE_KEYS.accessToken, res.accessToken);
      // Actualizamos el tenant en estado y storage para que las llamadas
      // posteriores reflejen el contexto correcto.
      const newTenant: AuthTenant = {
        id: res.tenantId,
        name: res.tenantName ?? tenant?.name ?? '',
        slug: res.tenantSlug ?? tenant?.slug ?? '',
      };
      setTenant(newTenant);
      localStorage.setItem(STORAGE_KEYS.tenant, JSON.stringify(newTenant));
      setActingAsAsesor(res.actingAsAsesor);
      if (res.actingAsAsesor) {
        localStorage.setItem(STORAGE_KEY_ACTING, 'true');
      } else {
        localStorage.removeItem(STORAGE_KEY_ACTING);
      }
    },
    [tenant],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant,
        isAuthenticated: !!user,
        isLoading,
        actingAsAsesor,
        login,
        register,
        logout,
        updateUser,
        switchTenant,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
