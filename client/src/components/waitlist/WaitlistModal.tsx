// ============================================================================
// WaitlistModal.tsx — Captura email en /pricing antes de Stripe
// ============================================================================
// Diego: hasta que Stripe Checkout esté listo, los usuarios interesados en
// planes Essential/Pro/Max dejan su email y los contactamos cuando puedan
// pagar. Modal sencillo, sin auth, posteo a `POST /v1/waitlist`.
//
// Reaparece OK si el usuario ya estaba apuntado al mismo plan (el backend
// trata el duplicado como éxito silencioso). Cierra con CTA secundario "ya
// tengo cuenta — iniciar sesión" para no perder a quienes ya están dentro.
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, X, Mail, Loader2, Check } from 'lucide-react';
import { api } from '@/lib/api';

interface WaitlistModalProps {
  open: boolean;
  plan: 'essential' | 'pro' | 'max';
  cycle?: 'monthly' | 'annual';
  onClose: () => void;
}

const PLAN_COPY: Record<
  WaitlistModalProps['plan'],
  { title: string; subtitle: string; tag: string }
> = {
  essential: {
    title: 'Apúntate al plan Essential',
    subtitle:
      'Cuando el cobro esté activo, te avisamos. Mientras tanto, puedes seguir explorando con el plan Free.',
    tag: 'Essential — 9,90€/mes',
  },
  pro: {
    title: 'Apúntate al plan Pro',
    subtitle:
      'Verifactu real, asistente IA sin límite, predicción de cashflow. Te avisamos en cuanto el cobro esté abierto.',
    tag: 'Pro — 19,90€/mes',
  },
  max: {
    title: 'Hablemos del plan Max',
    subtitle:
      'Asesoría con hasta 50 clientes, white-label, soporte dedicado. Te contactamos para entender tu caso.',
    tag: 'Max — 49,90€/mes',
  },
};

export default function WaitlistModal({ open, plan, cycle, onClose }: WaitlistModalProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset al abrir / cerrar para que cada apertura sea limpia.
  useEffect(() => {
    if (open) {
      setEmail('');
      setSubmitting(false);
      setDone(null);
      setError(null);
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [open]);

  // ESC para cerrar — modal estándar.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const copy = PLAN_COPY[plan];

  async function handleSubmit() {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Pon un email válido (ejemplo@dominio.com).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>('/v1/waitlist', {
        email: trimmed,
        plan,
        cycle,
        source: 'pricing-page',
      });
      setDone(res.message ?? 'Te avisaremos cuando esté disponible.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar tu email. Inténtalo otra vez.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'rgba(5,8,22,0.65)', backdropFilter: 'blur(8px)' }}
    >
      <div
        className="relative w-full max-w-[440px] rounded-[20px] overflow-hidden animate-fade-up"
        style={{
          background: '#0A0F1F',
          border: '1px solid rgba(255,255,255,0.10)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.5), 0 0 80px rgba(10,132,255,0.10)',
          color: '#F5F7FA',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-3 right-3 w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
          style={{ color: '#94A3B8' }}
        >
          <X className="w-4 h-4" strokeWidth={2.2} />
        </button>

        <div className="px-6 pt-8 pb-6">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full mb-4"
            style={{
              background: 'rgba(10,132,255,0.12)',
              color: '#409CFF',
              fontSize: 11.5,
              fontWeight: 700,
              letterSpacing: 0.3,
            }}
          >
            <Sparkles className="w-3 h-3" strokeWidth={2.4} />
            {copy.tag}
          </div>

          <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 8 }}>
            {copy.title}
          </h2>
          <p style={{ fontSize: 14, color: '#94A3B8', lineHeight: 1.55, marginBottom: 20 }}>
            {copy.subtitle}
          </p>

          {done ? (
            <div className="space-y-3">
              <div
                className="inline-flex w-12 h-12 rounded-full items-center justify-center"
                style={{ background: 'rgba(48,209,88,0.15)' }}
              >
                <Check className="w-5 h-5" strokeWidth={2.4} style={{ color: '#30D158' }} />
              </div>
              <p style={{ fontSize: 15, fontWeight: 600 }}>Apuntado a la lista</p>
              <p style={{ fontSize: 13, color: '#94A3B8', lineHeight: 1.55 }}>{done}</p>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-[10px] text-[13px] font-semibold"
                  style={{ background: 'rgba(255,255,255,0.08)', color: '#F5F7FA' }}
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register?plan=free')}
                  className="px-4 py-2 rounded-[10px] text-[13px] font-semibold"
                  style={{ background: '#0A84FF', color: 'white' }}
                >
                  Probar Free mientras tanto
                </button>
              </div>
            </div>
          ) : (
            <>
              <label htmlFor="waitlist-email" className="sr-only">
                Email
              </label>
              <div className="flex items-center gap-2">
                <div
                  className="flex-1 inline-flex items-center gap-2 px-3 py-2.5 rounded-[12px]"
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.10)',
                  }}
                >
                  <Mail className="w-4 h-4" strokeWidth={2} style={{ color: '#94A3B8' }} />
                  <input
                    ref={inputRef}
                    id="waitlist-email"
                    type="email"
                    autoComplete="email"
                    placeholder="tu@email.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSubmit();
                    }}
                    disabled={submitting}
                    className="flex-1 bg-transparent outline-none text-[14px]"
                    style={{ color: '#F5F7FA' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-[12px] text-[13px] font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
                  style={{ background: '#0A84FF', color: 'white' }}
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Avísame'}
                </button>
              </div>
              {error && <p style={{ fontSize: 12, color: '#FF6B6B', marginTop: 8 }}>{error}</p>}
              <p style={{ fontSize: 11, color: '#64748B', marginTop: 14, lineHeight: 1.55 }}>
                Sólo te usamos el email para avisarte cuando esté el plan disponible. Sin spam,
                cancelas con un click cuando lo recibas.
              </p>
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="text-[12px]"
                  style={{ color: '#94A3B8' }}
                >
                  Ya tengo cuenta — Iniciar sesión
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
