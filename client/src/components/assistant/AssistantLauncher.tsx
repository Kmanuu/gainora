// ============================================================================
// AssistantLauncher.tsx — Botón flotante para abrir el asistente IA
// ============================================================================

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import AssistantDrawer from './AssistantDrawer';

export default function AssistantLauncher() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Abrir asistente IA"
        className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+72px)] right-4 lg:bottom-8 lg:right-[88px] z-40 w-14 h-14 rounded-full inline-flex items-center justify-center text-white shadow-[0_10px_30px_rgba(10,132,255,0.40)] hover:scale-105 active:scale-95 transition-transform print:hidden"
        style={{
          background: 'linear-gradient(135deg, #0A84FF 0%, #AF52DE 100%)',
        }}
      >
        <Sparkles className="w-6 h-6" strokeWidth={2.2} />
      </button>
      <AssistantDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}
