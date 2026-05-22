// ============================================================================
// PricingPage.tsx — Página pública /pricing
// ============================================================================
// 4 planes acordados en `memory/project_pricing.md`:
//   Free / Essential 9,90€ / Pro 19,90€ ⭐ / Max 49,90€
// Tachado psicológico permanente (19,90 / 39,90 / 99,90) — Holded pattern.
// Toggle mensual/anual con -20% en anual.
// CTA por plan → /register?plan=<slug>.
// Stripe no se integra en esta iteración: el registro entrega al usuario
// dentro de la app con el plan elegido, el cobro real llega después.
// ============================================================================

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Star, ArrowRight, Sparkles } from 'lucide-react';
import { GainoraWordmark } from '@/components/brand/GainoraLogo';
import WaitlistModal from '@/components/waitlist/WaitlistModal';
import './LandingPage.css';

// Mismas tokens que LandingPage para coherencia visual de la marca.
const BRAND = {
  bg: '#050816',
  bgElevated: '#0A0F1F',
  primary: '#0A84FF',
  primaryHover: '#409CFF',
  accent: '#5E5CE6',
  glow: '#00D4FF',
  success: '#30D158',
  warn: '#FF9F0A',
  text: '#F5F7FA',
  textMuted: '#94A3B8',
  textDim: '#64748B',
  textFaint: '#334155',
  border: 'rgba(255,255,255,0.06)',
  borderStrong: 'rgba(255,255,255,0.10)',
  surface: 'rgba(255,255,255,0.02)',
  surfaceRaised: 'rgba(10,15,31,0.92)',
};

type BillingCycle = 'monthly' | 'annual';

interface Plan {
  slug: string;
  name: string;
  tagline: string;
  monthly: number; // precio promocional vigente
  monthlyStriked: number; // tachado psicológico (Holded-pattern)
  annualMonthly: number; // precio /mes si paga anual (-20%)
  features: string[];
  primary: string[]; // bullets clave que diferencian del anterior
  ctaLabel: string;
  highlighted?: boolean;
  badge?: string;
}

const PLANS: Plan[] = [
  {
    slug: 'free',
    name: 'Free',
    tagline: 'Para probar Gainora sin coste',
    monthly: 0,
    monthlyStriked: 0,
    annualMonthly: 0,
    features: [
      '5 facturas / mes',
      '3 clientes activos',
      'Modelos 303 y 130 con trazabilidad',
      'Calendario fiscal con avisos',
      'Soporte por comunidad',
      '100 MB de adjuntos',
    ],
    primary: ['Lo básico para hacer un trimestre completo sin pagar nada.'],
    ctaLabel: 'Empezar gratis',
  },
  {
    slug: 'essential',
    name: 'Essential',
    tagline: 'Autónomo individual con todo lo fiscal',
    monthly: 9.9,
    monthlyStriked: 19.9,
    annualMonthly: 7.9,
    features: [
      'Facturas y clientes ilimitados',
      'Modelos 303, 130, 390, 349, 347',
      'Importar Excel y Holded',
      'Plantillas PDF personalizadas',
      'Facturas recurrentes',
      'Adjuntos a facturas (5 GB)',
      'Recordatorios automáticos al cliente',
      'Asistente IA — 10 consultas/mes',
      'Soporte por email (48h)',
    ],
    primary: ['Todo lo fiscal que necesita un autónomo real, sin tope de facturas ni clientes.'],
    ctaLabel: 'Empezar con Essential',
  },
  {
    slug: 'pro',
    name: 'Pro',
    tagline: 'Verifactu real, IA sin límite, predicción de cashflow',
    monthly: 19.9,
    monthlyStriked: 39.9,
    annualMonthly: 15.9,
    features: [
      'Todo lo de Essential',
      'Verifactu real con envío AEAT',
      'TicketBAI para Euskadi',
      'Asistente IA ilimitado',
      'Predicción de cashflow 90 días',
      'Oportunidades fiscales automáticas',
      'Score de salud de tu negocio',
      'Conciliación bancaria por CSV',
      'Soporte por email y chat (24h)',
      '20 GB de adjuntos',
    ],
    primary: [
      'Verifactu real obligatorio desde julio 2025. Si quieres cumplir la norma sin sustos, es este plan.',
    ],
    ctaLabel: 'Empezar con Pro',
    highlighted: true,
    badge: 'MÁS POPULAR',
  },
  {
    slug: 'max',
    name: 'Max',
    tagline: 'Asesoría con hasta 50 clientes',
    monthly: 49.9,
    monthlyStriked: 99.9,
    annualMonthly: 39.9,
    features: [
      'Todo lo de Pro',
      'Modo asesor: hasta 50 clientes',
      'White-label parcial (logo y colores)',
      'Soporte dedicado + onboarding 1:1',
      '100 GB de adjuntos',
      'API sin límite de uso',
    ],
    primary: ['Para asesorías y autónomos que llevan a varios clientes desde una sola cuenta.'],
    ctaLabel: 'Hablar con ventas',
  },
];

interface FeatureRow {
  label: string;
  free: string | boolean;
  essential: string | boolean;
  pro: string | boolean;
  max: string | boolean;
}

const FEATURE_TABLE: { section: string; rows: FeatureRow[] }[] = [
  {
    section: 'Lo básico',
    rows: [
      {
        label: 'Facturas al mes',
        free: '5',
        essential: 'Ilimitadas',
        pro: 'Ilimitadas',
        max: 'Ilimitadas',
      },
      {
        label: 'Clientes activos',
        free: '3',
        essential: 'Ilimitados',
        pro: 'Ilimitados',
        max: 'Ilimitados',
      },
      {
        label: 'Modelos 303 y 130 con trazabilidad',
        free: true,
        essential: true,
        pro: true,
        max: true,
      },
      { label: 'Calendario fiscal con avisos', free: true, essential: true, pro: true, max: true },
      {
        label: '"Ver desglose" en cada cifra fiscal',
        free: true,
        essential: true,
        pro: true,
        max: true,
      },
    ],
  },
  {
    section: 'Modelos AEAT extendidos',
    rows: [
      { label: 'Modelo 390 anual', free: false, essential: true, pro: true, max: true },
      { label: 'Modelo 349 intracomunitario', free: false, essential: true, pro: true, max: true },
      { label: 'Modelos 347, 111, 115, 100', free: false, essential: true, pro: true, max: true },
      {
        label: 'Verifactu real con envío AEAT',
        free: false,
        essential: false,
        pro: true,
        max: true,
      },
      { label: 'TicketBAI (Euskadi)', free: false, essential: false, pro: true, max: true },
    ],
  },
  {
    section: 'Productividad',
    rows: [
      {
        label: 'Importar desde Excel y Holded',
        free: false,
        essential: true,
        pro: true,
        max: true,
      },
      {
        label: 'Plantillas PDF personalizadas',
        free: false,
        essential: true,
        pro: true,
        max: true,
      },
      { label: 'Facturas recurrentes', free: false, essential: true, pro: true, max: true },
      {
        label: 'Adjuntos a facturas',
        free: '100 MB',
        essential: '5 GB',
        pro: '20 GB',
        max: '100 GB',
      },
      {
        label: 'Recordatorios automáticos al cliente',
        free: false,
        essential: true,
        pro: true,
        max: true,
      },
    ],
  },
  {
    section: 'Inteligencia',
    rows: [
      {
        label: 'Asistente IA conversacional',
        free: false,
        essential: '10 / mes',
        pro: 'Ilimitado',
        max: 'Ilimitado',
      },
      { label: 'Predicción de cashflow', free: false, essential: false, pro: true, max: true },
      { label: 'Oportunidades fiscales auto', free: false, essential: false, pro: true, max: true },
      {
        label: 'Score de salud de tu negocio',
        free: false,
        essential: false,
        pro: true,
        max: true,
      },
      {
        label: 'Conciliación bancaria por CSV',
        free: false,
        essential: false,
        pro: true,
        max: true,
      },
    ],
  },
  {
    section: 'Trabajo en equipo',
    rows: [
      {
        label: 'Multi-cliente (modo asesor)',
        free: false,
        essential: false,
        pro: false,
        max: 'Hasta 50',
      },
      {
        label: 'White-label (logo y colores)',
        free: false,
        essential: false,
        pro: false,
        max: true,
      },
    ],
  },
  {
    section: 'Soporte',
    rows: [
      {
        label: 'Soporte',
        free: 'Comunidad',
        essential: 'Email 48h',
        pro: 'Email + chat 24h',
        max: 'Dedicado + onboarding',
      },
      { label: 'Rate limit API', free: 'Bajo', essential: 'Medio', pro: 'Alto', max: 'Sin límite' },
    ],
  },
];

const FAQS = [
  {
    q: '¿Puedo cambiar de plan en cualquier momento?',
    a: 'Sí, sin penalización. Cambias al plan que quieras desde Ajustes y solo pagas la diferencia prorrateada. Si bajas de plan, lo siguiente que cobramos ya es el nuevo importe.',
  },
  {
    q: '¿Hay permanencia?',
    a: 'No. Cancelas cuando quieras desde la app, sin llamar a nadie. Si pagas anual y cancelas a mitad de año, mantienes el acceso hasta el final del periodo pagado.',
  },
  {
    q: '¿Verifactu está incluido en el plan Free?',
    a: 'Verifactu real (envío SOAP a AEAT) está solo en Pro y Max porque requiere certificado FNMT del autónomo y queue dedicada. El Free incluye la cadena hash interna (RD 1007/2023 Art. 8.1) que valida tus facturas pero no las envía a la AEAT.',
  },
  {
    q: '¿Y si supero el límite de 5 facturas/mes del Free?',
    a: 'La factura número 6 te muestra un aviso para subir a Essential. No pierdes nada de lo que ya tenías y nunca cobramos sin tu consentimiento. Puedes bajar de nuevo cuando quieras.',
  },
  {
    q: '¿Por qué hay precios tachados?',
    a: 'Los precios tachados son el precio "de mercado" de cada plan. La promoción de lanzamiento es indefinida: mientras seas usuario, pagas el precio promocional. Si subimos precio en el futuro, los usuarios existentes quedan grandfathereados en su precio actual.',
  },
];

// ─────────────────────────────────────────────────────────────────────────────

export function formatPrice(n: number): string {
  if (n === 0) return '0€';
  // 9,90 € — con coma decimal española.
  return `${n.toFixed(2).replace('.', ',')}€`;
}

export function annualTotalSavings(plan: Plan): number {
  if (plan.monthly === 0) return 0;
  // Lo que ahorras en un año pagando anual vs mensual a precio promocional.
  return Math.round((plan.monthly - plan.annualMonthly) * 12);
}

export function launchSavings(plan: Plan): number {
  // "Ahorras X€ en los 3 primeros meses": referencia 3 × (tachado - promocional).
  if (plan.monthly === 0) return 0;
  return Math.round((plan.monthlyStriked - plan.monthly) * 3);
}

export { PLANS, FEATURE_TABLE, FAQS };
export type { Plan, FeatureRow, BillingCycle };

// ─────────────────────────────────────────────────────────────────────────────

type WaitlistPlanSlug = 'essential' | 'pro' | 'max';

export default function PricingPage() {
  const navigate = useNavigate();
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [waitlistPlan, setWaitlistPlan] = useState<WaitlistPlanSlug | null>(null);

  function goToPlan(plan: Plan) {
    // Free → registro directo, ya está disponible.
    if (plan.slug === 'free') {
      navigate(`/register?plan=free`);
      return;
    }
    // Planes pagados → WaitlistModal hasta que Stripe Checkout esté
    // integrado. Capturamos email + plan deseado para contactar después.
    if (plan.slug === 'essential' || plan.slug === 'pro' || plan.slug === 'max') {
      setWaitlistPlan(plan.slug);
    }
  }

  return (
    <div
      className="landing-page"
      style={{
        minHeight: '100vh',
        background: BRAND.bg,
        color: BRAND.text,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif',
        padding: '0',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Glow del fondo (mismo lenguaje visual que la landing) */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: -200,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 900,
          height: 900,
          borderRadius: '50%',
          background:
            'radial-gradient(closest-side, rgba(10,132,255,0.15), rgba(94,92,230,0.08) 40%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Nav minimalista */}
      <header
        style={{
          position: 'relative',
          padding: '24px 40px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: 1280,
          margin: '0 auto',
        }}
      >
        <a
          href="/"
          aria-label="Ir a la página principal"
          style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
        >
          <GainoraWordmark height={26} />
        </a>
        <nav style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <a
            href="/"
            style={{
              color: BRAND.textMuted,
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            Producto
          </a>
          <a
            href="/login"
            style={{
              color: BRAND.textMuted,
              textDecoration: 'none',
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            Iniciar sesión
          </a>
          <button
            type="button"
            onClick={() => navigate('/register')}
            style={{
              padding: '8px 18px',
              borderRadius: 10,
              border: `1px solid ${BRAND.primary}`,
              background: BRAND.primary,
              color: 'white',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 150ms',
            }}
          >
            Empezar gratis
          </button>
        </nav>
      </header>

      {/* Hero pequeño */}
      <section
        style={{
          position: 'relative',
          padding: '60px 24px 30px',
          textAlign: 'center',
          maxWidth: 820,
          margin: '0 auto',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            background: 'rgba(10,132,255,0.10)',
            border: `1px solid rgba(10,132,255,0.25)`,
            borderRadius: 999,
            color: BRAND.primaryHover,
            fontSize: 12.5,
            fontWeight: 600,
            marginBottom: 22,
          }}
        >
          <Sparkles size={13} strokeWidth={2.2} /> Precios de lanzamiento
        </div>
        <h1
          style={{
            fontSize: 'clamp(40px, 5.5vw, 64px)',
            fontWeight: 800,
            letterSpacing: '-.035em',
            lineHeight: 1.05,
            marginBottom: 16,
            color: BRAND.text,
          }}
        >
          Empieza gratis.
          <br />
          <span style={{ color: BRAND.textMuted }}>Crece sin sorpresas.</span>
        </h1>
        <p
          style={{
            fontSize: 17,
            lineHeight: 1.55,
            color: BRAND.textMuted,
            maxWidth: 560,
            margin: '0 auto 28px',
          }}
        >
          4 planes pensados para acompañarte desde tu primer trimestre como autónomo hasta gestionar
          una asesoría con 50 clientes. Sin permanencia. Cancelas cuando quieras.
        </p>

        {/* Toggle mensual / anual */}
        <BillingToggle cycle={cycle} setCycle={setCycle} />
      </section>

      {/* 4 cards de planes */}
      <section
        style={{
          position: 'relative',
          padding: '0 24px',
          maxWidth: 1280,
          margin: '0 auto 80px',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 18,
            alignItems: 'stretch',
          }}
        >
          {PLANS.map((plan) => (
            <PlanCard key={plan.slug} plan={plan} cycle={cycle} onPick={() => goToPlan(plan)} />
          ))}
        </div>

        <p
          style={{
            textAlign: 'center',
            color: BRAND.textDim,
            fontSize: 13,
            marginTop: 28,
            lineHeight: 1.55,
            maxWidth: 720,
            margin: '28px auto 0',
          }}
        >
          Los precios tachados son el precio "sin promoción de lanzamiento". Mientras seas usuario,
          conservas tu precio promocional. Sin permanencia, sin letra pequeña.
        </p>
      </section>

      {/* Tabla comparativa completa */}
      <section
        style={{
          position: 'relative',
          padding: '60px 24px',
          maxWidth: 1080,
          margin: '0 auto',
        }}
      >
        <h2
          style={{
            fontSize: 'clamp(28px, 3.6vw, 40px)',
            fontWeight: 800,
            letterSpacing: '-.025em',
            textAlign: 'center',
            marginBottom: 12,
            color: BRAND.text,
          }}
        >
          Compara todas las funcionalidades
        </h2>
        <p
          style={{
            color: BRAND.textMuted,
            textAlign: 'center',
            fontSize: 15,
            marginBottom: 40,
          }}
        >
          Sin asteriscos. Lo que ves aquí es lo que pagas.
        </p>

        <FeatureComparisonTable />
      </section>

      {/* FAQ */}
      <section
        style={{
          position: 'relative',
          padding: '40px 24px 80px',
          maxWidth: 720,
          margin: '0 auto',
        }}
      >
        <h2
          style={{
            fontSize: 'clamp(26px, 3.4vw, 36px)',
            fontWeight: 800,
            letterSpacing: '-.025em',
            textAlign: 'center',
            marginBottom: 28,
            color: BRAND.text,
          }}
        >
          Preguntas frecuentes
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {FAQS.map((faq) => (
            <FaqItem key={faq.q} q={faq.q} a={faq.a} />
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section
        style={{
          position: 'relative',
          padding: '40px 24px 100px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            maxWidth: 640,
            margin: '0 auto',
            padding: '48px 32px',
            borderRadius: 24,
            background: BRAND.surfaceRaised,
            border: `1px solid ${BRAND.borderStrong}`,
            boxShadow: `0 0 80px rgba(10,132,255,.10)`,
          }}
        >
          <h3
            style={{
              fontSize: 'clamp(24px, 3vw, 32px)',
              fontWeight: 800,
              letterSpacing: '-.02em',
              marginBottom: 12,
              color: BRAND.text,
            }}
          >
            Cierra tu primer trimestre con Gainora gratis.
          </h3>
          <p style={{ color: BRAND.textMuted, fontSize: 15.5, marginBottom: 24, lineHeight: 1.55 }}>
            Sin tarjeta. Sin compromisos. Solo tú, tus facturas y un 303 que cuadra.
          </p>
          <button
            type="button"
            onClick={() => navigate('/register?plan=free')}
            style={{
              padding: '14px 28px',
              borderRadius: 12,
              border: 'none',
              background: BRAND.primary,
              color: 'white',
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            Empezar gratis ahora <ArrowRight size={17} strokeWidth={2.2} />
          </button>
        </div>
      </section>

      {/* WaitlistModal: se monta a nivel raíz para que cubra toda la página
          cuando un plan pagado abre la captura de email. */}
      <WaitlistModal
        open={waitlistPlan !== null}
        plan={(waitlistPlan ?? 'pro') as WaitlistPlanSlug}
        cycle={cycle}
        onClose={() => setWaitlistPlan(null)}
      />

      {/* Footer minimalista */}
      <footer
        style={{
          padding: '32px 24px',
          textAlign: 'center',
          color: BRAND.textDim,
          fontSize: 12.5,
          borderTop: `1px solid ${BRAND.border}`,
        }}
      >
        <div style={{ marginBottom: 8 }}>
          <a href="/privacy" style={{ color: BRAND.textMuted, marginRight: 18 }}>
            Privacidad
          </a>
          <a href="/terms" style={{ color: BRAND.textMuted, marginRight: 18 }}>
            Términos
          </a>
          <a href="/legal" style={{ color: BRAND.textMuted }}>
            Aviso legal
          </a>
        </div>
        <div>© 2026 Gainora · Hecho en España con cariño por autónomos para autónomos.</div>
      </footer>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Subcomponentes
// ─────────────────────────────────────────────────────────────────────────────

function BillingToggle({
  cycle,
  setCycle,
}: {
  cycle: BillingCycle;
  setCycle: (c: BillingCycle) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Ciclo de facturación"
      style={{
        display: 'inline-flex',
        padding: 4,
        borderRadius: 999,
        background: 'rgba(255,255,255,0.04)',
        border: `1px solid ${BRAND.borderStrong}`,
      }}
    >
      <ToggleButton active={cycle === 'monthly'} onClick={() => setCycle('monthly')}>
        Mensual
      </ToggleButton>
      <ToggleButton active={cycle === 'annual'} onClick={() => setCycle('annual')}>
        Anual
        <span
          style={{
            marginLeft: 8,
            padding: '2px 7px',
            borderRadius: 999,
            background: 'rgba(48,209,88,0.15)',
            color: BRAND.success,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 0.2,
          }}
        >
          –20%
        </span>
      </ToggleButton>
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        padding: '9px 20px',
        borderRadius: 999,
        border: 'none',
        background: active ? BRAND.primary : 'transparent',
        color: active ? 'white' : BRAND.textMuted,
        fontSize: 14,
        fontWeight: 600,
        cursor: 'pointer',
        transition: 'all 150ms',
        display: 'inline-flex',
        alignItems: 'center',
      }}
    >
      {children}
    </button>
  );
}

function PlanCard({
  plan,
  cycle,
  onPick,
}: {
  plan: Plan;
  cycle: BillingCycle;
  onPick: () => void;
}) {
  const isFree = plan.monthly === 0;
  const priceShown = cycle === 'annual' ? plan.annualMonthly : plan.monthly;
  const strikedShown = cycle === 'annual' ? plan.monthlyStriked : plan.monthlyStriked;
  const launchSave = launchSavings(plan);
  const annualSave = annualTotalSavings(plan);

  return (
    <article
      data-testid={`plan-${plan.slug}`}
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        padding: '32px 22px 26px',
        borderRadius: 22,
        background: plan.highlighted
          ? `linear-gradient(180deg, rgba(10,132,255,0.10) 0%, ${BRAND.surfaceRaised} 70%)`
          : BRAND.surfaceRaised,
        border: `1px solid ${plan.highlighted ? 'rgba(10,132,255,0.45)' : BRAND.borderStrong}`,
        boxShadow: plan.highlighted
          ? `0 0 60px rgba(10,132,255,.18), 0 0 0 1px rgba(255,255,255,.04) inset`
          : `0 0 0 1px rgba(255,255,255,.02) inset`,
        transform: plan.highlighted ? 'translateY(-6px)' : 'none',
        transition: 'transform 200ms',
      }}
    >
      {plan.badge && (
        <div
          style={{
            position: 'absolute',
            top: -12,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '5px 12px',
            background: BRAND.primary,
            color: 'white',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: '0.06em',
            borderRadius: 999,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Star size={11} strokeWidth={2.4} fill="white" /> {plan.badge}
        </div>
      )}

      <header style={{ marginBottom: 18 }}>
        <h3
          style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: '-.02em',
            color: BRAND.text,
            marginBottom: 4,
          }}
        >
          {plan.name}
        </h3>
        <p style={{ color: BRAND.textMuted, fontSize: 13, lineHeight: 1.5, minHeight: 36 }}>
          {plan.tagline}
        </p>
      </header>

      {/* Precio */}
      <div style={{ marginBottom: 18 }}>
        {!isFree && (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
            <span
              aria-label={`Precio anterior tachado ${formatPrice(strikedShown)}`}
              style={{
                color: BRAND.textDim,
                fontSize: 16,
                textDecoration: 'line-through',
                textDecorationColor: 'rgba(255,107,107,0.55)',
              }}
            >
              {formatPrice(strikedShown)}
            </span>
            {launchSave > 0 && cycle === 'monthly' && (
              <span
                style={{
                  color: BRAND.success,
                  fontSize: 11.5,
                  fontWeight: 700,
                  letterSpacing: 0.2,
                }}
              >
                Ahorras {launchSave}€ en 3 meses
              </span>
            )}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span
            style={{
              fontSize: 44,
              fontWeight: 800,
              letterSpacing: '-.03em',
              lineHeight: 1,
              color: BRAND.text,
            }}
          >
            {formatPrice(priceShown)}
          </span>
          {!isFree && <span style={{ color: BRAND.textMuted, fontSize: 13 }}>/mes</span>}
        </div>
        {!isFree && cycle === 'annual' && annualSave > 0 && (
          <p style={{ color: BRAND.success, fontSize: 12.5, marginTop: 6, fontWeight: 600 }}>
            Pagando anual: ahorras {annualSave}€ al año
          </p>
        )}
        {!isFree && cycle === 'monthly' && (
          <p style={{ color: BRAND.textDim, fontSize: 12, marginTop: 6 }}>
            o {formatPrice(plan.annualMonthly)}/mes pagando anual
          </p>
        )}
      </div>

      {/* CTA */}
      <button
        type="button"
        onClick={onPick}
        style={{
          padding: '12px 18px',
          borderRadius: 12,
          border: 'none',
          background: plan.highlighted ? BRAND.primary : 'rgba(255,255,255,0.08)',
          color: plan.highlighted ? 'white' : BRAND.text,
          fontSize: 14,
          fontWeight: 700,
          cursor: 'pointer',
          marginBottom: 18,
          transition: 'all 150ms',
        }}
      >
        {plan.ctaLabel}
      </button>

      {/* Features */}
      <ul
        style={{
          listStyle: 'none',
          padding: 0,
          margin: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
        }}
      >
        {plan.features.map((f) => (
          <li
            key={f}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 9,
              color: BRAND.text,
              fontSize: 13.5,
              lineHeight: 1.45,
            }}
          >
            <Check
              size={14}
              strokeWidth={2.6}
              style={{
                color: plan.highlighted ? BRAND.primaryHover : BRAND.success,
                marginTop: 4,
                flexShrink: 0,
              }}
            />
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function FeatureComparisonTable() {
  return (
    <div
      style={{
        overflowX: 'auto',
        borderRadius: 16,
        border: `1px solid ${BRAND.borderStrong}`,
        background: BRAND.surfaceRaised,
      }}
    >
      <table
        style={{
          width: '100%',
          minWidth: 700,
          borderCollapse: 'collapse',
          fontSize: 13.5,
        }}
      >
        <thead>
          <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
            <th
              style={{
                padding: '14px 18px',
                textAlign: 'left',
                color: BRAND.textMuted,
                fontWeight: 600,
                fontSize: 12,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              Funcionalidad
            </th>
            {PLANS.map((p) => (
              <th
                key={p.slug}
                style={{
                  padding: '14px 12px',
                  textAlign: 'center',
                  color: p.highlighted ? BRAND.primaryHover : BRAND.text,
                  fontWeight: 700,
                  fontSize: 13.5,
                }}
              >
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FEATURE_TABLE.map((section) => (
            <SectionRows key={section.section} section={section} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionRows({ section }: { section: { section: string; rows: FeatureRow[] } }) {
  return (
    <>
      <tr>
        <td
          colSpan={5}
          style={{
            padding: '18px 18px 8px',
            color: BRAND.textMuted,
            fontWeight: 700,
            fontSize: 11.5,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            borderTop: `1px solid ${BRAND.border}`,
          }}
        >
          {section.section}
        </td>
      </tr>
      {section.rows.map((row, idx) => (
        <tr key={row.label} style={{ borderTop: idx === 0 ? 'none' : `1px solid ${BRAND.border}` }}>
          <td style={{ padding: '12px 18px', color: BRAND.text }}>{row.label}</td>
          <Cell value={row.free} />
          <Cell value={row.essential} />
          <Cell value={row.pro} highlighted />
          <Cell value={row.max} />
        </tr>
      ))}
    </>
  );
}

function Cell({ value, highlighted }: { value: string | boolean; highlighted?: boolean }) {
  const isBoolTrue = value === true;
  const isBoolFalse = value === false;
  return (
    <td
      style={{
        padding: '12px',
        textAlign: 'center',
        color: highlighted ? BRAND.primaryHover : BRAND.text,
        fontSize: 13,
      }}
    >
      {isBoolTrue ? (
        <Check
          size={15}
          strokeWidth={2.6}
          style={{ color: highlighted ? BRAND.primaryHover : BRAND.success, display: 'inline' }}
          aria-label="Incluido"
        />
      ) : isBoolFalse ? (
        <span aria-label="No incluido" style={{ color: BRAND.textFaint }}>
          —
        </span>
      ) : (
        <span>{value}</span>
      )}
    </td>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      style={{
        background: BRAND.surfaceRaised,
        border: `1px solid ${BRAND.borderStrong}`,
        borderRadius: 14,
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        style={{
          width: '100%',
          padding: '18px 22px',
          background: 'transparent',
          border: 'none',
          color: BRAND.text,
          fontSize: 15,
          fontWeight: 600,
          textAlign: 'left',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <span>{q}</span>
        <span
          aria-hidden
          style={{
            color: BRAND.textMuted,
            fontSize: 20,
            transform: open ? 'rotate(45deg)' : 'rotate(0)',
            transition: 'transform 150ms',
          }}
        >
          +
        </span>
      </button>
      {open && (
        <div
          style={{
            padding: '0 22px 18px',
            color: BRAND.textMuted,
            fontSize: 14,
            lineHeight: 1.6,
          }}
        >
          {a}
        </div>
      )}
    </div>
  );
}
