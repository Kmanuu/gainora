// ============================================================================
// useDraftPersistence — autosave de borradores en localStorage
// ============================================================================
// V0.2 del roadmap maestro. Adriana lo exige: "yo escribo media factura, me
// llaman, vuelvo y... ¿se ha perdido? PÁNICO".
//
// Estrategia: persistir el state del formulario en localStorage con debounce.
// Al re-abrir el modal, restaurar el borrador. Al guardar exitosamente,
// limpiar el borrador para no contaminar el siguiente nuevo.
//
// Por qué localStorage y no DB: crear un DRAFT real en la BD a cada cambio
// genera drafts huérfanos si el usuario cierra sin terminar. localStorage es
// privado del navegador, no contamina la BD, y es 100% client-side (sin
// llamadas al servidor en cada keystroke).
// ============================================================================

import { useEffect, useRef, useState } from 'react';

const DEBOUNCE_MS = 1500;
const SAVED_FLASH_MS = 200;

export type DraftStatus = 'idle' | 'saving' | 'saved';

export interface DraftPersistence {
  status: DraftStatus;
  lastSavedAt: Date | null;
  clear: () => void;
  /** Indica si al montar se restauró un borrador previo (útil para mostrar
   *  un aviso "Hemos restaurado el borrador que tenías guardado"). */
  restoredFromDraft: boolean;
}

/**
 * Persiste `state` en localStorage[key] con debounce. Llama a `restore(valor)`
 * UNA sola vez al montar si encuentra un borrador previo.
 *
 * @param key - clave estable en localStorage (ej. 'gainora.draft.new-invoice').
 * @param active - cuando false, NO escribe ni restaura (ej. modal cerrado).
 * @param state - el estado a serializar. Debe ser JSON-friendly.
 * @param restore - callback al montar si hay borrador previo válido.
 * @param isMeaningful - opcional: predicado que decide si el state vale la
 *   pena persistir. Si devuelve false, se considera "vacío" y se limpia
 *   cualquier borrador previo. Evita guardar formularios literalmente vacíos.
 */
export function useDraftPersistence<T>(
  key: string,
  active: boolean,
  state: T,
  restore: (value: T) => void,
  isMeaningful?: (value: T) => boolean,
): DraftPersistence {
  const [status, setStatus] = useState<DraftStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const restoredRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedFlashRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restauración al activarse — UNA sola vez por ciclo de active=true.
  // El setState va dentro de un microtask para no encadenar renders en el
  // mismo tick (ESLint react-hooks/set-state-in-effect).
  useEffect(() => {
    if (!active) {
      restoredRef.current = false;
      return;
    }
    if (restoredRef.current) return;
    restoredRef.current = true;
    let parsed: T | null = null;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) parsed = JSON.parse(raw) as T;
    } catch {
      parsed = null;
    }
    if (parsed != null) {
      restore(parsed);
      queueMicrotask(() => setRestoredFromDraft(true));
    } else {
      queueMicrotask(() => setRestoredFromDraft(false));
    }
  }, [active, key, restore]);

  // Autosave con debounce.
  useEffect(() => {
    if (!active) return;
    // Salimos si NO estamos restaurando ya (evita escribir lo mismo que
    // acabamos de leer) — la restauración pone restoredRef.current=true antes.
    if (!restoredRef.current) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      try {
        const meaningful = isMeaningful ? isMeaningful(state) : true;
        if (!meaningful) {
          window.localStorage.removeItem(key);
          // Si no es meaningful, no marcamos como 'saved' — no había nada que guardar.
          return;
        }
        setStatus('saving');
        window.localStorage.setItem(key, JSON.stringify(state));
        const now = new Date();
        setLastSavedAt(now);
        // Pequeño flash visual antes de pasar a 'saved'.
        if (savedFlashRef.current) clearTimeout(savedFlashRef.current);
        savedFlashRef.current = setTimeout(() => setStatus('saved'), SAVED_FLASH_MS);
      } catch {
        // localStorage lleno o modo privado: ignoramos silenciosamente.
        setStatus('idle');
      }
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [active, key, state, isMeaningful]);

  // Cleanup al desmontar (deshacer timeouts pendientes).
  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (savedFlashRef.current) clearTimeout(savedFlashRef.current);
    },
    [],
  );

  function clear() {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignorar */
    }
    setStatus('idle');
    setLastSavedAt(null);
    setRestoredFromDraft(false);
  }

  return { status, lastSavedAt, clear, restoredFromDraft };
}
