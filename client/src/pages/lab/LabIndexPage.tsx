// ============================================================================
// LabIndexPage.tsx — Hub de funciones nuevas integradas del back
// ============================================================================
// Cada tarjeta lleva a una página /lab/<feature> que usa los servicios puros
// portados a `client/src/lib/insights/`. Sin tocar BD — datos demo locales.
// ============================================================================

import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  Heart,
  Crown,
  Calculator,
  FileCheck,
  AlertTriangle,
  Calendar,
  Repeat,
  Tags,
  Mail,
  Upload,
  Hash,
  CalendarDays,
  BarChart3,
  Download,
  ShieldCheck,
  LineChart,
  Activity,
  PieChart,
  GitCompare,
  Clock,
  ScrollText,
  BarChartHorizontal,
  Sparkles,
  ArrowRightLeft,
  BellRing,
  Link as LinkIcon,
  Timer,
  Briefcase,
  MoonStar,
  IdCard,
  History,
  Anchor,
  Snowflake,
} from 'lucide-react';
import Heading from '@/components/ui/Heading';
import Banner from '@/components/ui/Banner';
import Pill from '@/components/ui/Pill';

interface LabCard {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  category: 'Fiscal' | 'Insights' | 'Validación' | 'Asesor' | 'Comms';
}

const CARDS: LabCard[] = [
  {
    href: '/lab/cashflow',
    icon: <TrendingUp className="w-5 h-5" />,
    title: 'Cashflow 30/60/90',
    description: 'Predicción del saldo bancario con inflows/outflows previstos.',
    category: 'Insights',
  },
  {
    href: '/lab/clientes-salud',
    icon: <Heart className="w-5 h-5" />,
    title: 'Salud de clientes',
    description: 'Score 0-100 por cliente con señales de riesgo.',
    category: 'Insights',
  },
  {
    href: '/lab/recomendar-plan',
    icon: <Crown className="w-5 h-5" />,
    title: 'Recomendador de plan',
    description: 'Qué plan te conviene según tu uso real.',
    category: 'Insights',
  },
  {
    href: '/lab/modelo-100',
    icon: <Calculator className="w-5 h-5" />,
    title: 'Modelo 100 IRPF',
    description: 'Calculadora anual con 6 tramos progresivos 2026.',
    category: 'Fiscal',
  },
  {
    href: '/lab/modelo-130-forecast',
    icon: <LineChart className="w-5 h-5" />,
    title: 'Modelo 130 forecast',
    description: 'Proyección trimestral con extrapolación lineal.',
    category: 'Fiscal',
  },
  {
    href: '/lab/validador-factura',
    icon: <FileCheck className="w-5 h-5" />,
    title: 'Validador factura legal',
    description: '15 reglas RD 1619/2012 + Verifactu antes de emitir.',
    category: 'Validación',
  },
  {
    href: '/lab/iva-libro',
    icon: <ShieldCheck className="w-5 h-5" />,
    title: 'Validador libro IVA',
    description: '9 reglas (E001-E007 + W001/W002) consistencia 303/390.',
    category: 'Validación',
  },
  {
    href: '/lab/sanciones',
    icon: <AlertTriangle className="w-5 h-5" />,
    title: 'Calculadora sanciones AEAT',
    description: 'Recargo art. 27 LGT + intereses demora.',
    category: 'Fiscal',
  },
  {
    href: '/lab/calendario-ics',
    icon: <Calendar className="w-5 h-5" />,
    title: 'Exportar calendario .ics',
    description: 'Plazos AEAT importables a Google/Apple Calendar.',
    category: 'Fiscal',
  },
  {
    href: '/lab/facturas-recurrentes',
    icon: <Repeat className="w-5 h-5" />,
    title: 'Facturas recurrentes',
    description: 'Generador con prorrateo del primer periodo.',
    category: 'Insights',
  },
  {
    href: '/lab/clasificador-gastos',
    icon: <Tags className="w-5 h-5" />,
    title: 'Clasificador de gastos',
    description: '13 categorías AEAT con 90+ patrones merchants ES.',
    category: 'Insights',
  },
  {
    href: '/lab/email-score',
    icon: <Mail className="w-5 h-5" />,
    title: 'Score deliverability email',
    description: 'Predice si caerá en SPAM antes de enviar.',
    category: 'Comms',
  },
  {
    href: '/lab/validador-csv',
    icon: <Upload className="w-5 h-5" />,
    title: 'Validador CSV import',
    description: 'Encoding, BOM, NIF checksum, duplicados, tipos.',
    category: 'Validación',
  },
  {
    href: '/lab/numeracion',
    icon: <Hash className="w-5 h-5" />,
    title: 'Numeración correlativa',
    description: 'Próximo número, gaps, duplicados (RD 1619/2012).',
    category: 'Validación',
  },
  {
    href: '/lab/festivos',
    icon: <CalendarDays className="w-5 h-5" />,
    title: 'Festivos ES 2026',
    description: 'Nacionales + 17 CCAA, días hábiles.',
    category: 'Fiscal',
  },
  {
    href: '/lab/asesor-kpis',
    icon: <BarChart3 className="w-5 h-5" />,
    title: 'KPIs SaaS asesor',
    description: 'MRR, ARR, churn, LTV, CAC payback.',
    category: 'Asesor',
  },
  {
    href: '/lab/rgpd-export',
    icon: <Download className="w-5 h-5" />,
    title: 'Export RGPD',
    description: 'Bundle ZIP con 8 archivos JSON+CSV (art. 20).',
    category: 'Asesor',
  },
  {
    href: '/lab/clientes-lifecycle',
    icon: <Activity className="w-5 h-5" />,
    title: 'Etapas del cliente',
    description: 'Prospect / New / Active / Growing / Dormant / Lost / Recovered.',
    category: 'Insights',
  },
  {
    href: '/lab/atribucion-ingresos',
    icon: <PieChart className="w-5 h-5" />,
    title: 'Atribución de ingresos',
    description: 'Qué canal te trae cada euro, ROI por fuente.',
    category: 'Insights',
  },
  {
    href: '/lab/comparar-anos',
    icon: <GitCompare className="w-5 h-5" />,
    title: 'Comparador años fiscales',
    description: 'Detecta drift sospechoso vs año anterior.',
    category: 'Fiscal',
  },
  {
    href: '/lab/scheduler-emision',
    icon: <Clock className="w-5 h-5" />,
    title: 'Scheduler emisión',
    description: 'Mejor día para emitir factura para optimizar cashflow.',
    category: 'Insights',
  },
  {
    href: '/lab/conciliacion-iva',
    icon: <ScrollText className="w-5 h-5" />,
    title: 'Conciliación IVA ↔ 303',
    description: 'Verifica que tu 303 coincide con el libro de IVA.',
    category: 'Validación',
  },
  {
    href: '/lab/benchmark-sector',
    icon: <BarChartHorizontal className="w-5 h-5" />,
    title: 'Benchmark por sector',
    description: 'Compara tu facturación con el promedio de tu sector.',
    category: 'Insights',
  },
  {
    href: '/lab/optimizar-irpf',
    icon: <Sparkles className="w-5 h-5" />,
    title: 'Optimizador IRPF',
    description: 'Acciones fin-de-año para reducir tu factura IRPF.',
    category: 'Fiscal',
  },
  {
    href: '/lab/presupuesto-a-factura',
    icon: <ArrowRightLeft className="w-5 h-5" />,
    title: 'Presupuesto → factura',
    description: 'Convierte presupuesto aceptado en factura con anticipo.',
    category: 'Insights',
  },
  {
    href: '/lab/recordatorios-cobro',
    icon: <BellRing className="w-5 h-5" />,
    title: 'Calendario recordatorios',
    description: 'Secuencia escalada de emails de cobro.',
    category: 'Comms',
  },
  {
    href: '/lab/enlaces-pago',
    icon: <LinkIcon className="w-5 h-5" />,
    title: 'Enlaces de pago',
    description: 'Bloque para email con SEPA + Bizum + PayPal + portal.',
    category: 'Comms',
  },
  {
    href: '/lab/resumen-horas',
    icon: <Timer className="w-5 h-5" />,
    title: 'Resumen horas',
    description: 'Agrupa entradas por cliente, proyecto y tipo.',
    category: 'Insights',
  },
  {
    href: '/lab/rentabilidad-proyectos',
    icon: <Briefcase className="w-5 h-5" />,
    title: 'Rentabilidad proyectos',
    description: 'Ingresos − coste horas − gastos directos.',
    category: 'Insights',
  },
  {
    href: '/lab/inactividad',
    icon: <MoonStar className="w-5 h-5" />,
    title: 'Detector inactividad',
    description: 'Clientes y proyectos sin actividad reciente.',
    category: 'Insights',
  },
  {
    href: '/validar-nif',
    icon: <IdCard className="w-5 h-5" />,
    title: 'Validar NIF/NIE/CIF',
    description: 'Validador con checksum AEAT, identifica tipo entidad.',
    category: 'Validación',
  },
  {
    href: '/lab/versiones-documento',
    icon: <History className="w-5 h-5" />,
    title: 'Versionado documentos',
    description: 'Timeline de cambios con diff campo a campo.',
    category: 'Validación',
  },
  {
    href: '/lab/calculadora-igic',
    icon: <Anchor className="w-5 h-5" />,
    title: 'Calculadora IGIC Canarias',
    description: 'Modelo 420: 6 tipos IGIC (0/3/7/9.5/15/20%).',
    category: 'Fiscal',
  },
  {
    href: '/lab/estacionalidad',
    icon: <Snowflake className="w-5 h-5" />,
    title: 'Detector estacionalidad',
    description: 'Coeficientes por mes y trimestre para forecast realista.',
    category: 'Insights',
  },
];

const CATEGORY_TONE = {
  Fiscal: 'blue',
  Insights: 'green',
  Validación: 'orange',
  Asesor: 'purple',
  Comms: 'pink',
} as const;

export default function LabIndexPage() {
  const navigate = useNavigate();
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1200px] mx-auto space-y-6">
      <header className="space-y-2">
        <Heading level={1}>Lab — 35 herramientas activas</Heading>
        <p className="text-sm text-[var(--color-text-secondary)] max-w-[640px]">
          Calculadoras fiscales, validadores AEAT, análisis de negocio y herramientas de
          comunicación. Cada una usa datos reales del backend, sin tocar tu BD.
        </p>
      </header>

      <Banner variant="info" title="Herramientas del laboratorio Gainora">
        Cada herramienta arranca con datos de ejemplo editables, calcula al vuelo y muestra el
        resultado real del servicio.
      </Banner>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {CARDS.map((card) => (
          <button
            key={card.href}
            onClick={() => navigate(card.href)}
            className="text-left p-4 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-blue,#0A84FF)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.06)] transition-all"
          >
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 rounded-[10px] bg-[var(--color-surface-alt)] inline-flex items-center justify-center text-[var(--color-text-secondary)]">
                {card.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-[14px] font-semibold text-[var(--color-text)] truncate">
                    {card.title}
                  </h3>
                </div>
                <p className="text-[12.5px] text-[var(--color-text-secondary)] leading-snug">
                  {card.description}
                </p>
                <div className="mt-2">
                  <Pill tone={CATEGORY_TONE[card.category]} size="sm">
                    {card.category}
                  </Pill>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
