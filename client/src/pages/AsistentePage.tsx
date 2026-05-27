import { useState, useEffect } from 'react';
import {
  Sparkles,
  Brain,
  FileText,
  TrendingUp,
  Calculator,
  ShieldCheck,
  Clock,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import AssistantDrawer from '@/components/assistant/AssistantDrawer';

interface AiStatus {
  configured: boolean;
  model: string;
  mockMode: boolean;
}

const CAPABILITIES: {
  icon: React.ElementType;
  color: string;
  bg: string;
  title: string;
  desc: string;
  question: string;
}[] = [
  {
    icon: Calculator,
    color: '#0A84FF',
    bg: 'rgba(10,132,255,0.10)',
    title: 'Modelo 303 y 130',
    desc: 'Calcula al instante tu cuota de IVA e IRPF con tus datos reales.',
    question: '¿Cuánto IVA tengo que pagar este trimestre (Modelo 303)?',
  },
  {
    icon: TrendingUp,
    color: '#30D158',
    bg: 'rgba(48,209,88,0.10)',
    title: 'Análisis de rentabilidad',
    desc: 'Identifica qué proyectos pierden dinero y cómo mejorar tu margen.',
    question: '¿Qué proyectos tienen mejor margen este año y cuál pierde dinero?',
  },
  {
    icon: FileText,
    color: '#FF9F0A',
    bg: 'rgba(255,159,10,0.10)',
    title: 'Facturas y cobros',
    desc: 'Descubre facturas vencidas, tendencias de pago y riesgo de morosidad.',
    question: '¿Tengo facturas vencidas o clientes con riesgo de impago?',
  },
  {
    icon: ShieldCheck,
    color: '#BF5AF2',
    bg: 'rgba(191,90,242,0.10)',
    title: 'Cumplimiento AEAT',
    desc: 'Avisos de plazos, sanciones y modelos 347, 349, 390 y 100.',
    question: '¿Tengo algún riesgo fiscal o plazo AEAT que no deba perder de vista?',
  },
  {
    icon: Brain,
    color: '#5E5CE6',
    bg: 'rgba(94,92,230,0.10)',
    title: 'Asesor en contexto',
    desc: 'Cada página de la app tiene su propio consejo personalizado en tiempo real.',
    question: '¿Qué me recomiendas hacer esta semana en mi negocio para estar al día fiscalmente?',
  },
  {
    icon: Clock,
    color: '#FF453A',
    bg: 'rgba(255,69,58,0.10)',
    title: 'Horas y utilización',
    desc: 'Analiza tu ratio de horas facturables y detecta baja utilización.',
    question: '¿Cuál es mi ratio de horas facturables y qué debería mejorar?',
  },
];

const SAMPLE_QUESTIONS = [
  '¿Cuánto IVA he facturado este trimestre?',
  '¿Qué cliente me paga peor y con cuántos días de retraso?',
  '¿Tengo riesgo de sanción AEAT esta declaración?',
  '¿Cuál es mi rentabilidad real este mes, descontando costes?',
  '¿Mis costes fijos son demasiado altos respecto a mis ingresos?',
  '¿Cuándo tengo que presentar el 303 y cuánto será aproximadamente?',
  '¿Algún proyecto pierde dinero o tiene margen negativo?',
  '¿Cuánto IRPF pagaré en la declaración anual (Modelo 100)?',
];

export default function AsistentePage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [initialQuestion, setInitialQuestion] = useState<string | undefined>();
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);

  useEffect(() => {
    api
      .get<AiStatus>('/v1/assistant/status')
      .then(setAiStatus)
      .catch(() => setAiStatus({ configured: false, model: 'mock', mockMode: true }));
  }, []);

  function openWithQuestion(q?: string) {
    setInitialQuestion(q);
    setDrawerOpen(true);
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1000px] mx-auto">
      {/* Header */}
      <header className="mb-8 animate-fade-up">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-[16px] bg-gradient-to-br from-purple-500/20 to-violet-500/10 border border-purple-500/20 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-[#BF5AF2]" strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="text-[28px] font-semibold text-[var(--color-text)] tracking-tight leading-tight">
                GainoraAI
              </h1>
              <p className="text-[13px] text-[var(--color-text-secondary)]">
                Tu asesor fiscal inteligente, disponible 24/7
              </p>
            </div>
          </div>

          {/* Status badge */}
          {aiStatus && (
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-medium border"
              style={
                aiStatus.mockMode
                  ? {
                      background: 'rgba(255,159,10,0.08)',
                      borderColor: 'rgba(255,159,10,0.25)',
                      color: '#875500',
                    }
                  : {
                      background: 'rgba(48,209,88,0.08)',
                      borderColor: 'rgba(48,209,88,0.25)',
                      color: '#1A7A3A',
                    }
              }
            >
              {aiStatus.mockMode ? (
                <AlertCircle className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
              )}
              {aiStatus.mockMode ? 'Modo demo' : `${aiStatus.model} · activo`}
            </div>
          )}
        </div>

        <p className="text-[15px] text-[var(--color-text-secondary)] max-w-[600px] leading-relaxed mt-4">
          Pregunta sobre IVA, IRPF, rentabilidad, cobros o cualquier dato de tu negocio. GainoraAI
          analiza tus números en tiempo real y responde con contexto fiscal español.
        </p>

        <button
          onClick={() => openWithQuestion()}
          className="mt-5 inline-flex items-center gap-2.5 px-5 py-3 rounded-[14px] font-semibold text-[14px] text-white transition-all duration-200 hover:opacity-90 hover:-translate-y-px active:translate-y-0"
          style={{
            background: 'linear-gradient(135deg, #BF5AF2, #5E5CE6)',
            boxShadow: '0 4px 20px rgba(191,90,242,0.35)',
          }}
        >
          <MessageSquare className="w-4 h-4" strokeWidth={2} />
          Abrir chat con GainoraAI
        </button>
      </header>

      {/* Capabilities grid */}
      <section
        className="animate-fade-up"
        style={{ animationDelay: '0.1s', animationFillMode: 'both' }}
      >
        <h2 className="text-[16px] font-semibold text-[var(--color-text)] mb-1 tracking-tight">
          ¿Qué puedo hacer por ti?
        </h2>
        <p className="text-[13px] text-[var(--color-text-tertiary)] mb-4">
          Haz clic en cualquier tarjeta para preguntar directamente.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {CAPABILITIES.map((cap, i) => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.title}
                onClick={() => openWithQuestion(cap.question)}
                className="text-left p-4 rounded-[16px] bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-all duration-150 hover:-translate-y-px group animate-fade-up"
                style={{ animationDelay: `${0.1 + i * 0.05}s`, animationFillMode: 'both' }}
              >
                <div
                  className="w-10 h-10 rounded-[12px] flex items-center justify-center mb-3 transition-transform group-hover:scale-105"
                  style={{ background: cap.bg }}
                >
                  <Icon className="w-5 h-5" style={{ color: cap.color }} strokeWidth={1.9} />
                </div>
                <p className="text-[13.5px] font-semibold text-[var(--color-text)] mb-1">
                  {cap.title}
                </p>
                <p className="text-[12.5px] text-[var(--color-text-tertiary)] leading-relaxed">
                  {cap.desc}
                </p>
                <p className="mt-2 text-[11px] text-[#BF5AF2] font-medium opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" strokeWidth={2} />
                  Preguntar ahora
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sample questions */}
      <section
        className="mt-8 animate-fade-up"
        style={{ animationDelay: '0.3s', animationFillMode: 'both' }}
      >
        <h2 className="text-[16px] font-semibold text-[var(--color-text)] mb-1 tracking-tight">
          Preguntas frecuentes
        </h2>
        <p className="text-[13px] text-[var(--color-text-tertiary)] mb-4">
          Clic para enviar directamente a GainoraAI.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SAMPLE_QUESTIONS.map((q, i) => (
            <button
              key={q}
              onClick={() => openWithQuestion(q)}
              className="flex items-center gap-2.5 px-4 py-3 rounded-[12px] bg-[var(--color-surface)] border border-[var(--color-border)] text-left text-[13px] text-[var(--color-text-secondary)] hover:text-[var(--color-text)] hover:border-[var(--color-border-strong)] hover:bg-[rgba(191,90,242,0.04)] transition-all duration-150 group animate-fade-up"
              style={{ animationDelay: `${0.3 + i * 0.04}s`, animationFillMode: 'both' }}
            >
              <Sparkles
                className="w-3.5 h-3.5 shrink-0 text-[#BF5AF2] opacity-60 group-hover:opacity-100 transition-opacity"
                strokeWidth={2}
              />
              {q}
            </button>
          ))}
        </div>
      </section>

      {/* Disclaimer */}
      <p
        className="mt-8 text-[11.5px] text-[var(--color-text-tertiary)] leading-relaxed max-w-[600px] animate-fade-up"
        style={{ animationDelay: '0.4s', animationFillMode: 'both' }}
      >
        GainoraAI usa los datos de tu cuenta para dar respuestas contextuales. Las respuestas son
        orientativas y no sustituyen el criterio de un asesor fiscal colegiado.
      </p>

      <AssistantDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setInitialQuestion(undefined);
        }}
        initialQuestion={initialQuestion}
      />
    </div>
  );
}
