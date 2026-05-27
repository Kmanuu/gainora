// ============================================================================
// router/index.tsx — Definición de rutas con React Router
// ============================================================================

/* eslint-disable react-refresh/only-export-components */

import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import AppLayout from '@/components/layout/AppLayout';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import DashboardPage from '@/pages/DashboardPage';
import NotFoundPage from '@/pages/NotFoundPage';
import type { ReactNode } from 'react';

// Lazy-load: páginas pesadas o secundarias se cargan bajo demanda. La
// landing además incluye CSS propio que no debe cargar para usuarios
// autenticados.
const LandingPage = lazy(() => import('@/pages/LandingPage'));
const LegalPage = lazy(() => import('@/pages/LegalPage'));
const PricingPage = lazy(() => import('@/pages/PricingPage'));
const ProjectsPage = lazy(() => import('@/pages/ProjectsPage'));
const HorasPage = lazy(() => import('@/pages/HorasPage'));
const FixedCostsPage = lazy(() => import('@/pages/FixedCostsPage'));
const VarCostsPage = lazy(() => import('@/pages/VarCostsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const ProjectDetailPage = lazy(() => import('@/pages/ProjectDetailPage'));
const ClientsPage = lazy(() => import('@/pages/ClientsPage'));
const PlansPage = lazy(() => import('@/pages/PlansPage'));
const ContractDetailPage = lazy(() => import('@/pages/ContractDetailPage'));
const CobrosPage = lazy(() => import('@/pages/CobrosPage'));
const InvoicesPage = lazy(() => import('@/pages/InvoicesPage'));
const ReportsPage = lazy(() => import('@/pages/ReportsPage'));
const HelpPage = lazy(() => import('@/pages/HelpPage'));
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const ValidarNifPage = lazy(() => import('@/pages/ValidarNifPage'));
const DevComponentsPage = lazy(() => import('@/pages/DevComponentsPage'));
const LabIndexPage = lazy(() => import('@/pages/lab/LabIndexPage'));
const CashflowLabPage = lazy(() => import('@/pages/lab/CashflowLabPage'));
const ClientHealthLabPage = lazy(() => import('@/pages/lab/ClientHealthLabPage'));
const PricingPlanLabPage = lazy(() => import('@/pages/lab/PricingPlanLabPage'));
const Modelo100LabPage = lazy(() => import('@/pages/lab/Modelo100LabPage'));
const InvoiceValidatorLabPage = lazy(() => import('@/pages/lab/InvoiceValidatorLabPage'));
const PenaltyLabPage = lazy(() => import('@/pages/lab/PenaltyLabPage'));
const IcsCalendarLabPage = lazy(() => import('@/pages/lab/IcsCalendarLabPage'));
const RecurringInvoicesLabPage = lazy(() => import('@/pages/lab/RecurringInvoicesLabPage'));
const ExpenseClassifierLabPage = lazy(() => import('@/pages/lab/ExpenseClassifierLabPage'));
const EmailScoreLabPage = lazy(() => import('@/pages/lab/EmailScoreLabPage'));
const CsvValidatorLabPage = lazy(() => import('@/pages/lab/CsvValidatorLabPage'));
const NumberingLabPage = lazy(() => import('@/pages/lab/NumberingLabPage'));
const HolidaysLabPage = lazy(() => import('@/pages/lab/HolidaysLabPage'));
const AsesorKpisLabPage = lazy(() => import('@/pages/lab/AsesorKpisLabPage'));
const GdprExportLabPage = lazy(() => import('@/pages/lab/GdprExportLabPage'));
const VatBookLabPage = lazy(() => import('@/pages/lab/VatBookLabPage'));
const Model130ForecastLabPage = lazy(() => import('@/pages/lab/Model130ForecastLabPage'));
const ClientLifecycleLabPage = lazy(() => import('@/pages/lab/ClientLifecycleLabPage'));
const RevenueAttributionLabPage = lazy(() => import('@/pages/lab/RevenueAttributionLabPage'));
const TaxYearComparatorLabPage = lazy(() => import('@/pages/lab/TaxYearComparatorLabPage'));
const DueDateSchedulerLabPage = lazy(() => import('@/pages/lab/DueDateSchedulerLabPage'));
const VatReconciliationLabPage = lazy(() => import('@/pages/lab/VatReconciliationLabPage'));
const SectorBenchmarkLabPage = lazy(() => import('@/pages/lab/SectorBenchmarkLabPage'));
const IrpfOptimizerLabPage = lazy(() => import('@/pages/lab/IrpfOptimizerLabPage'));
const QuoteToInvoiceLabPage = lazy(() => import('@/pages/lab/QuoteToInvoiceLabPage'));
const ReminderScheduleLabPage = lazy(() => import('@/pages/lab/ReminderScheduleLabPage'));
const PaymentLinksLabPage = lazy(() => import('@/pages/lab/PaymentLinksLabPage'));
const TimeTrackingLabPage = lazy(() => import('@/pages/lab/TimeTrackingLabPage'));
const ProjectProfitabilityLabPage = lazy(() => import('@/pages/lab/ProjectProfitabilityLabPage'));
const InactivityLabPage = lazy(() => import('@/pages/lab/InactivityLabPage'));
const IgicCalculatorLabPage = lazy(() => import('@/pages/lab/IgicCalculatorLabPage'));
const SeasonalityLabPage = lazy(() => import('@/pages/lab/SeasonalityLabPage'));
const DocumentVersioningLabPage = lazy(() => import('@/pages/lab/DocumentVersioningLabPage'));
const AsistentePage = lazy(() => import('@/pages/AsistentePage'));

/** Skeleton fallback mientras se descarga el chunk de la página. */
function PageFallback() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1100px] mx-auto space-y-4">
      <div className="skeleton h-8 w-48 mb-2" />
      <div className="skeleton h-32 rounded-[16px]" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="skeleton h-48 rounded-[16px]" />
        <div className="skeleton h-48 rounded-[16px]" />
      </div>
    </div>
  );
}

function L({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>;
}

// ---------------------------------------------------------------------------
// Guards de ruta
// ---------------------------------------------------------------------------

/** Redirige a /login si no está autenticado */
function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

/** Redirige al dashboard si ya está autenticado */
function RequireGuest({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export const router = createBrowserRouter([
  // Raíz → Landing Page
  {
    path: '/',
    element: (
      <RequireGuest>
        <L>
          <LandingPage />
        </L>
      </RequireGuest>
    ),
  },

  // Pricing público (con/sin sesión)
  {
    path: '/pricing',
    element: (
      <L>
        <PricingPage />
      </L>
    ),
  },

  // Páginas legales públicas
  {
    path: '/privacy',
    element: (
      <L>
        <LegalPage doc="privacy" />
      </L>
    ),
  },
  {
    path: '/terms',
    element: (
      <L>
        <LegalPage doc="terms" />
      </L>
    ),
  },
  {
    path: '/legal',
    element: (
      <L>
        <LegalPage doc="legal" />
      </L>
    ),
  },
  {
    path: '/cookies',
    element: (
      <L>
        <LegalPage doc="cookies" />
      </L>
    ),
  },

  // Rutas públicas (auth)
  {
    path: '/login',
    element: (
      <RequireGuest>
        <LoginPage />
      </RequireGuest>
    ),
  },
  {
    path: '/register',
    element: (
      <RequireGuest>
        <RegisterPage />
      </RequireGuest>
    ),
  },
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/reset-password',
    element: <ResetPasswordPage />,
  },

  // Rutas protegidas (dentro del layout con sidebar)
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { path: '/dashboard', element: <DashboardPage /> },
      {
        path: '/proyectos',
        element: (
          <L>
            <ProjectsPage />
          </L>
        ),
      },
      {
        path: '/proyectos/:id',
        element: (
          <L>
            <ProjectDetailPage />
          </L>
        ),
      },
      {
        path: '/clientes',
        element: (
          <L>
            <ClientsPage />
          </L>
        ),
      },
      {
        path: '/planes',
        element: (
          <L>
            <PlansPage />
          </L>
        ),
      },
      {
        path: '/contratos/:id',
        element: (
          <L>
            <ContractDetailPage />
          </L>
        ),
      },
      {
        path: '/cobros',
        element: (
          <L>
            <CobrosPage />
          </L>
        ),
      },
      {
        path: '/facturas',
        element: (
          <L>
            <InvoicesPage />
          </L>
        ),
      },
      {
        path: '/horas',
        element: (
          <L>
            <HorasPage />
          </L>
        ),
      },
      {
        path: '/costes-fijos',
        element: (
          <L>
            <FixedCostsPage />
          </L>
        ),
      },
      {
        path: '/costes-variables',
        element: (
          <L>
            <VarCostsPage />
          </L>
        ),
      },
      {
        path: '/informes',
        element: (
          <L>
            <ReportsPage />
          </L>
        ),
      },
      {
        path: '/ayuda',
        element: (
          <L>
            <HelpPage />
          </L>
        ),
      },
      {
        path: '/ajustes',
        element: (
          <L>
            <SettingsPage />
          </L>
        ),
      },
      {
        path: '/admin',
        element: (
          <L>
            <AdminPage />
          </L>
        ),
      },
      {
        path: '/validar-nif',
        element: (
          <L>
            <ValidarNifPage />
          </L>
        ),
      },
      {
        path: '/dev/components',
        element: (
          <L>
            <DevComponentsPage />
          </L>
        ),
      },
      {
        path: '/lab',
        element: (
          <L>
            <LabIndexPage />
          </L>
        ),
      },
      {
        path: '/lab/cashflow',
        element: (
          <L>
            <CashflowLabPage />
          </L>
        ),
      },
      {
        path: '/lab/clientes-salud',
        element: (
          <L>
            <ClientHealthLabPage />
          </L>
        ),
      },
      {
        path: '/lab/recomendar-plan',
        element: (
          <L>
            <PricingPlanLabPage />
          </L>
        ),
      },
      {
        path: '/lab/modelo-100',
        element: (
          <L>
            <Modelo100LabPage />
          </L>
        ),
      },
      {
        path: '/lab/validador-factura',
        element: (
          <L>
            <InvoiceValidatorLabPage />
          </L>
        ),
      },
      {
        path: '/lab/sanciones',
        element: (
          <L>
            <PenaltyLabPage />
          </L>
        ),
      },
      {
        path: '/lab/calendario-ics',
        element: (
          <L>
            <IcsCalendarLabPage />
          </L>
        ),
      },
      {
        path: '/lab/facturas-recurrentes',
        element: (
          <L>
            <RecurringInvoicesLabPage />
          </L>
        ),
      },
      {
        path: '/lab/clasificador-gastos',
        element: (
          <L>
            <ExpenseClassifierLabPage />
          </L>
        ),
      },
      {
        path: '/lab/email-score',
        element: (
          <L>
            <EmailScoreLabPage />
          </L>
        ),
      },
      {
        path: '/lab/validador-csv',
        element: (
          <L>
            <CsvValidatorLabPage />
          </L>
        ),
      },
      {
        path: '/lab/numeracion',
        element: (
          <L>
            <NumberingLabPage />
          </L>
        ),
      },
      {
        path: '/lab/festivos',
        element: (
          <L>
            <HolidaysLabPage />
          </L>
        ),
      },
      {
        path: '/lab/asesor-kpis',
        element: (
          <L>
            <AsesorKpisLabPage />
          </L>
        ),
      },
      {
        path: '/lab/rgpd-export',
        element: (
          <L>
            <GdprExportLabPage />
          </L>
        ),
      },
      {
        path: '/lab/iva-libro',
        element: (
          <L>
            <VatBookLabPage />
          </L>
        ),
      },
      {
        path: '/lab/modelo-130-forecast',
        element: (
          <L>
            <Model130ForecastLabPage />
          </L>
        ),
      },
      {
        path: '/lab/clientes-lifecycle',
        element: (
          <L>
            <ClientLifecycleLabPage />
          </L>
        ),
      },
      {
        path: '/lab/atribucion-ingresos',
        element: (
          <L>
            <RevenueAttributionLabPage />
          </L>
        ),
      },
      {
        path: '/lab/comparar-anos',
        element: (
          <L>
            <TaxYearComparatorLabPage />
          </L>
        ),
      },
      {
        path: '/lab/scheduler-emision',
        element: (
          <L>
            <DueDateSchedulerLabPage />
          </L>
        ),
      },
      {
        path: '/lab/conciliacion-iva',
        element: (
          <L>
            <VatReconciliationLabPage />
          </L>
        ),
      },
      {
        path: '/lab/benchmark-sector',
        element: (
          <L>
            <SectorBenchmarkLabPage />
          </L>
        ),
      },
      {
        path: '/lab/optimizar-irpf',
        element: (
          <L>
            <IrpfOptimizerLabPage />
          </L>
        ),
      },
      {
        path: '/lab/presupuesto-a-factura',
        element: (
          <L>
            <QuoteToInvoiceLabPage />
          </L>
        ),
      },
      {
        path: '/lab/recordatorios-cobro',
        element: (
          <L>
            <ReminderScheduleLabPage />
          </L>
        ),
      },
      {
        path: '/lab/enlaces-pago',
        element: (
          <L>
            <PaymentLinksLabPage />
          </L>
        ),
      },
      {
        path: '/lab/resumen-horas',
        element: (
          <L>
            <TimeTrackingLabPage />
          </L>
        ),
      },
      {
        path: '/lab/rentabilidad-proyectos',
        element: (
          <L>
            <ProjectProfitabilityLabPage />
          </L>
        ),
      },
      {
        path: '/lab/inactividad',
        element: (
          <L>
            <InactivityLabPage />
          </L>
        ),
      },
      {
        path: '/lab/calculadora-igic',
        element: (
          <L>
            <IgicCalculatorLabPage />
          </L>
        ),
      },
      {
        path: '/lab/estacionalidad',
        element: (
          <L>
            <SeasonalityLabPage />
          </L>
        ),
      },
      {
        path: '/lab/versiones-documento',
        element: (
          <L>
            <DocumentVersioningLabPage />
          </L>
        ),
      },
      {
        path: '/asistente',
        element: (
          <L>
            <AsistentePage />
          </L>
        ),
      },
    ],
  },

  // 404
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
