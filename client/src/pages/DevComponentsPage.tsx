// ============================================================================
// DevComponentsPage.tsx — Showroom de componentes nuevos (ruta /dev/components)
// ============================================================================
// Página oculta para que Manuel pueda VER los componentes nuevos antes de
// integrarlos en flujos reales. No aparece en sidebar — sólo accesible
// escribiendo la URL.
//
// Componentes mostrados:
//   Wave 1: Money, Kbd, Gauge, Avatar, Tabs, Sheet, Skeleton, StatusDot
//   Wave 2: Tooltip, Progress, Switch, NumberInput (+ Toast/Segmented existentes)
// ============================================================================

import { useState } from 'react';
import { CheckCircle2, AlertCircle, FileText, HelpCircle, Bell } from 'lucide-react';
import { Money } from '@/components/ui/Money';
import { Kbd, KbdGroup } from '@/components/ui/Kbd';
import { Gauge } from '@/components/ui/Gauge';
import { Avatar } from '@/components/ui/Avatar';
import Tabs, { TabPanel } from '@/components/ui/Tabs';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import StatusDot from '@/components/ui/StatusDot';
import Button from '@/components/ui/Button';
import Tooltip from '@/components/ui/Tooltip';
import Progress from '@/components/ui/Progress';
import Switch from '@/components/ui/Switch';
import NumberInput from '@/components/ui/NumberInput';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { useToast } from '@/components/ui/Toast';
import Banner from '@/components/ui/Banner';
import Pill from '@/components/ui/Pill';
import DescriptionList from '@/components/ui/DescriptionList';
import TimeAgo from '@/components/ui/TimeAgo';
import Stepper from '@/components/ui/Stepper';
import BreadcrumbNav from '@/components/ui/BreadcrumbNav';
import Drawer from '@/components/ui/Drawer';
import ProgressDonut from '@/components/ui/ProgressDonut';
import KpiTrend from '@/components/ui/KpiTrend';
import Heading from '@/components/ui/Heading';
import ButtonGroup from '@/components/ui/ButtonGroup';
import SearchBox from '@/components/ui/SearchBox';
import Combobox from '@/components/ui/Combobox';

export default function DevComponentsPage() {
  const [tab, setTab] = useState<string>('overview');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [progressValue, setProgressValue] = useState(62);
  const [switchOn, setSwitchOn] = useState(true);
  const [switchOff, setSwitchOff] = useState(false);
  const [num1, setNum1] = useState(42);
  const [num2, setNum2] = useState(150.5);
  const [segValue, setSegValue] = useState<'month' | 'quarter' | 'year'>('quarter');
  const [stepIdx, setStepIdx] = useState(1);
  const [tags, setTags] = useState(['IVA 21%', 'Profesional', 'Q1 2026', 'Cliente activo']);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exportActive, setExportActive] = useState<string>('csv');
  const [searchValue, setSearchValue] = useState('');
  const [comboValue, setComboValue] = useState<string | null>(null);
  const { toast } = useToast();

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1100px] mx-auto space-y-10">
      {/* Header */}
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)] tracking-tight">
          Componentes — Showroom
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Ruta oculta <code className="text-[12px]">/dev/components</code> · No tocar layout de
          páginas reales.
        </p>
      </header>

      {/* SECTION — Money */}
      <Section
        title="Money — números tabulares"
        desc="font-variant-numeric: tabular-nums con es-ES y agrupación."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-[14px]">
          <Row label="Cero">
            <Money value={0} />
          </Row>
          <Row label="Pequeño">
            <Money value={123.45} />
          </Row>
          <Row label="Miles">
            <Money value={1234.56} />
          </Row>
          <Row label="Millón">
            <Money value={1234567.89} />
          </Row>
          <Row label="Negativo">
            <Money value={-456.78} />
          </Row>
          <Row label="Sin decimales">
            <Money value={9999} decimals={0} />
          </Row>
        </div>
      </Section>

      {/* SECTION — Kbd */}
      <Section title="Kbd — teclas inline" desc="Atajos de teclado al estilo Linear/Notion.">
        <div className="flex flex-wrap items-center gap-4 text-[13.5px] text-[var(--color-text-secondary)]">
          <span>
            Buscar <Kbd>⌘K</Kbd>
          </span>
          <span>
            Guardar <KbdGroup keys={['⌘', 'S']} />
          </span>
          <span>
            Atajos <KbdGroup keys={['⌘', 'Shift', '?']} />
          </span>
          <span>
            Cancelar <Kbd>Esc</Kbd>
          </span>
        </div>
      </Section>

      {/* SECTION — Gauge */}
      <Section
        title="Gauge — score 0-100"
        desc="Para AEAT score, salud financiera, etc. Color semáforo automático."
      >
        <div className="flex flex-wrap gap-6 items-center">
          <Gauge value={92} label="AEAT" />
          <Gauge value={58} label="Salud" />
          <Gauge value={23} label="Riesgo" />
        </div>
      </Section>

      {/* SECTION — Avatar */}
      <Section
        title="Avatar — iniciales + color determinista"
        desc="Color basado en hash del nombre."
      >
        <div className="flex flex-wrap gap-3 items-center">
          <Avatar name="Manuel Laguna" size={40} />
          <Avatar name="Elena Ruiz" size={40} />
          <Avatar name="Cliente Acme S.L." size={40} />
          <Avatar name="José Antonio Pérez" size={40} />
          <Avatar name="A" size={40} />
          <Avatar name="Beta Tester" size={40} />
        </div>
      </Section>

      {/* SECTION — StatusDot */}
      <Section
        title="StatusDot — estado factura"
        desc="Stripe-style: dot 8px + texto. Mejor que badge en tablas densas."
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
          <StatusDot status="draft" />
          <StatusDot status="issued" />
          <StatusDot status="paid" />
          <StatusDot status="overdue" label="120 días" pulse />
          <StatusDot status="voided" />
          <StatusDot status="rectified" />
          <StatusDot status="pending" />
          <StatusDot status="partial" />
          <StatusDot status="failed" />
        </div>
      </Section>

      {/* SECTION — Tabs */}
      <Section
        title="Tabs — underline animado"
        desc="Con teclado: ←/→/Home/End. Indicador anima 200ms ease-out."
      >
        <Tabs
          items={[
            { id: 'overview', label: 'Resumen', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'invoices', label: 'Facturas', badge: 12 },
            { id: 'expenses', label: 'Gastos', badge: 3 },
            { id: 'reports', label: 'Informes' },
            { id: 'archive', label: 'Archivado', disabled: true },
          ]}
          value={tab}
          onChange={setTab}
        />
        <TabPanel show={tab === 'overview'}>
          <p className="text-sm text-[var(--color-text-secondary)]">Panel resumen.</p>
        </TabPanel>
        <TabPanel show={tab === 'invoices'}>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Panel facturas — 12 abiertas.
          </p>
        </TabPanel>
        <TabPanel show={tab === 'expenses'}>
          <p className="text-sm text-[var(--color-text-secondary)]">Panel gastos — 3 pendientes.</p>
        </TabPanel>
        <TabPanel show={tab === 'reports'}>
          <p className="text-sm text-[var(--color-text-secondary)]">Panel informes.</p>
        </TabPanel>
      </Section>

      {/* SECTION — Sheet */}
      <Section
        title="Sheet — modal/bottom sheet"
        desc="Centrado en desktop, bottom sheet en móvil. ESC cierra. Backdrop blur."
      >
        <Button onClick={() => setSheetOpen(true)}>Abrir Sheet</Button>
        <Sheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="Confirmar acción"
          description="Esto es un ejemplo de modal/bottom sheet."
          footer={
            <>
              <Button variant="ghost" onClick={() => setSheetOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={() => setSheetOpen(false)}>Confirmar</Button>
            </>
          }
        >
          <div className="space-y-3 text-[14px] text-[var(--color-text-secondary)]">
            <p>
              <CheckCircle2 className="inline w-4 h-4 text-[var(--color-green)] mr-1" />
              Bloquea scroll del body cuando abre.
            </p>
            <p>
              <AlertCircle className="inline w-4 h-4 text-[var(--color-orange)] mr-1" />
              Focus management: primer focuseable al abrir.
            </p>
            <p>Responsive: en móvil aparece desde abajo con drag handle visual.</p>
          </div>
        </Sheet>
      </Section>

      {/* SECTION — Skeleton */}
      <Section
        title="Skeleton — loaders"
        desc="Wrapper consistente del shimmer existente. 4 variantes."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <p className="text-xs uppercase text-[var(--color-text-tertiary)] mb-2 tracking-wide">
              Texto
            </p>
            <Skeleton.Text lines={3} />
          </div>
          <div>
            <p className="text-xs uppercase text-[var(--color-text-tertiary)] mb-2 tracking-wide">
              Avatar + texto
            </p>
            <div className="flex items-center gap-3">
              <Skeleton.Avatar size={40} />
              <div className="flex-1">
                <Skeleton height={14} width="60%" />
                <Skeleton height={12} width="40%" className="mt-2" />
              </div>
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs uppercase text-[var(--color-text-tertiary)] mb-2 tracking-wide">
              Card
            </p>
            <Skeleton.Card />
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs uppercase text-[var(--color-text-tertiary)] mb-2 tracking-wide">
              Filas de tabla
            </p>
            <Skeleton.TableRow />
            <Skeleton.TableRow />
            <Skeleton.TableRow />
          </div>
        </div>
      </Section>

      {/* ─── Wave Front 2 ──────────────────────────────────────────────── */}
      <div className="pt-2">
        <div className="inline-block px-2 py-1 rounded-full bg-[var(--color-blue-subtle,rgba(10,132,255,0.10))] text-[10.5px] font-bold text-[var(--color-blue,#0A84FF)] uppercase tracking-wider">
          Wave Front 2
        </div>
      </div>

      {/* SECTION — Tooltip */}
      <Section
        title="Tooltip — hint en hover/focus"
        desc="Open delay 400ms, close 100ms, auto-flip si se sale del viewport."
      >
        <div className="flex flex-wrap items-center gap-4">
          <Tooltip content="Atajo de teclado ⌘K">
            <button className="px-3 h-9 rounded-[8px] bg-[var(--color-surface-alt)] text-[13px] font-medium text-[var(--color-text)]">
              Hover aquí
            </button>
          </Tooltip>
          <Tooltip content="Tooltip arriba" side="top">
            <button className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px]">
              Top
            </button>
          </Tooltip>
          <Tooltip content="Tooltip abajo" side="bottom">
            <button className="px-3 h-9 rounded-[8px] border border-[var(--color-border)] text-[13px]">
              Bottom
            </button>
          </Tooltip>
          <Tooltip
            content="Tooltip a la derecha — un poco más largo para ver el wrap."
            side="right"
          >
            <button className="px-2 h-9 rounded-[8px] border border-[var(--color-border)] inline-flex items-center justify-center w-9">
              <HelpCircle className="w-4 h-4 text-[var(--color-text-secondary)]" />
            </button>
          </Tooltip>
        </div>
      </Section>

      {/* SECTION — Progress */}
      <Section
        title="Progress — barra lineal"
        desc="Color semáforo automático (orange&lt;30% &lt;blue&lt;75% &lt;green). Modo indeterminate disponible."
      >
        <div className="space-y-4 max-w-[480px]">
          <Progress value={progressValue} label="Procesando facturas" showPercent />
          <Progress
            value={12}
            max={100}
            color="var(--color-red)"
            label="Cuota agotada"
            showPercent
            size="sm"
          />
          <Progress value={87} max={100} label="Score AEAT" showPercent />
          <Progress value={0} indeterminate label="Sincronizando con Hacienda…" size="sm" />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setProgressValue((v) => Math.max(0, v - 10))}
            >
              −10
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setProgressValue((v) => Math.min(100, v + 10))}
            >
              +10
            </Button>
            <span className="text-xs text-[var(--color-text-tertiary)]">
              Valor actual: {progressValue}%
            </span>
          </div>
        </div>
      </Section>

      {/* SECTION — Switch */}
      <Section title="Switch — toggle iOS" desc="Spring animation del thumb. Tamaño sm y md.">
        <div className="space-y-3">
          <Switch
            checked={switchOn}
            onChange={setSwitchOn}
            label="Recibir email de recordatorio fiscal"
          />
          <Switch checked={switchOff} onChange={setSwitchOff} label="Modo oscuro automático" />
          <Switch checked={true} onChange={() => {}} label="Bloqueado" disabled />
          <div className="flex items-center gap-3 pt-2">
            <Switch checked={switchOn} onChange={setSwitchOn} size="sm" ariaLabel="Compacto" />
            <span className="text-xs text-[var(--color-text-tertiary)]">Tamaño sm sin label</span>
          </div>
        </div>
      </Section>

      {/* SECTION — SegmentedControl */}
      <Section
        title="SegmentedControl — selector excluyente"
        desc="Para alternar entre vistas (mes/trimestre/año, lista/grid, etc)."
      >
        <div className="space-y-3">
          <SegmentedControl
            value={segValue}
            onChange={setSegValue}
            options={[
              { value: 'month', label: 'Mes' },
              { value: 'quarter', label: 'Trimestre' },
              { value: 'year', label: 'Año' },
            ]}
          />
          <p className="text-xs text-[var(--color-text-tertiary)]">Selección: {segValue}</p>
        </div>
      </Section>

      {/* SECTION — NumberInput */}
      <Section
        title="NumberInput — input numérico es-ES"
        desc="Coma decimal, +/- steppers, sufijo, clamp min/max."
      >
        <div className="flex flex-wrap items-end gap-6">
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Cantidad
            </label>
            <NumberInput value={num1} onChange={setNum1} min={0} step={1} decimals={0} />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">
              Importe
            </label>
            <NumberInput
              value={num2}
              onChange={setNum2}
              min={0}
              step={10}
              decimals={2}
              suffix="€"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--color-text-secondary)] mb-1.5">IVA</label>
            <NumberInput
              value={21}
              onChange={() => {}}
              min={0}
              max={100}
              step={1}
              decimals={0}
              suffix="%"
              showSteppers={false}
            />
          </div>
        </div>
      </Section>

      {/* SECTION — Toast */}
      <Section
        title="Toast — notificaciones"
        desc="Sistema existente. Top-right, auto-dismiss 4s, 3 tipos."
      >
        <div className="flex flex-wrap gap-2">
          <Button
            variant="success"
            size="sm"
            onClick={() => toast('success', 'Factura guardada correctamente')}
          >
            <Bell className="w-3.5 h-3.5 mr-1" /> Success
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => toast('error', 'Error al conectar con AEAT')}
          >
            Error
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toast('info', 'Modelo 303 disponible para descarga')}
          >
            Info
          </Button>
        </div>
      </Section>

      {/* ─── Wave Front 3 ──────────────────────────────────────────────── */}
      <div className="pt-2">
        <div className="inline-block px-2 py-1 rounded-full bg-[rgba(48,209,88,0.10)] text-[10.5px] font-bold text-[#22A847] uppercase tracking-wider">
          Wave Front 3
        </div>
      </div>

      <Section
        title="Banner — aviso destacado in-page"
        desc="No interruptivo como Toast. 4 variantes: info / success / warning / danger."
      >
        <div className="space-y-3 max-w-[700px]">
          <Banner
            variant="info"
            title="Q1 2026 vence en 5 días"
            action={{
              label: 'Presentar Modelo 303',
              onClick: () => toast('info', 'Llevando al Modelo 303…'),
            }}
          >
            Tienes 3 facturas pendientes de revisión.
          </Banner>
          <Banner
            variant="success"
            title="Verifactu OK"
            onDismiss={() => toast('info', 'Banner cerrado')}
          >
            Las últimas 12 facturas se han registrado correctamente.
          </Banner>
          <Banner variant="warning" title="Atención: gasto sin clasificar">
            8 movimientos bancarios sin asignar categoría.
          </Banner>
          <Banner variant="danger" title="Error en Modelo 303">
            La suma de cuotas no cuadra con el libro de IVA.
          </Banner>
        </div>
      </Section>

      <Section
        title="Pill — etiquetas / tags / chips"
        desc="8 tonos, 2 tamaños, opcionalmente removibles."
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Pill tone="gray">gray</Pill>
            <Pill tone="blue">blue</Pill>
            <Pill tone="green">green</Pill>
            <Pill tone="orange">orange</Pill>
            <Pill tone="red">red</Pill>
            <Pill tone="purple">purple</Pill>
            <Pill tone="pink">pink</Pill>
            <Pill tone="teal">teal</Pill>
          </div>
          <div className="flex flex-wrap gap-2">
            <Pill tone="blue" size="sm">
              sm size
            </Pill>
            <Pill tone="green" size="md">
              md size
            </Pill>
            <Pill tone="orange" icon={<FileText className="w-3 h-3" />}>
              con icono
            </Pill>
          </div>
          <div>
            <p className="text-xs text-[var(--color-text-tertiary)] mb-2">Tags removibles:</p>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <Pill
                  key={t}
                  tone="blue"
                  onRemove={() => setTags((xs) => xs.filter((x) => x !== t))}
                >
                  {t}
                </Pill>
              ))}
              {tags.length === 0 && (
                <button
                  className="text-xs text-[var(--color-blue)] underline"
                  onClick={() => setTags(['IVA 21%', 'Profesional', 'Q1 2026', 'Cliente activo'])}
                >
                  Restaurar
                </button>
              )}
            </div>
          </div>
        </div>
      </Section>

      <Section title="DescriptionList — clave/valor" desc="Para metadatos. Stacked o inline.">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 rounded-[12px] border border-[var(--color-border)]">
            <h3 className="text-[13px] font-semibold mb-3">Stacked (default)</h3>
            <DescriptionList
              items={[
                { label: 'Cliente', value: 'Acme S.L.' },
                { label: 'NIF', value: 'B12345678' },
                { label: 'Fecha emisión', value: '15/03/2026' },
                { label: 'Estado', value: <StatusDot status="paid" /> },
                {
                  label: 'IBAN',
                  value: <span className="font-mono">ES91 2100 0418 4502 0005 1332</span>,
                  fullWidth: true,
                },
              ]}
            />
          </div>
          <div className="p-4 rounded-[12px] border border-[var(--color-border)]">
            <h3 className="text-[13px] font-semibold mb-3">Inline</h3>
            <DescriptionList
              layout="inline"
              items={[
                { label: 'Base', value: <Money value={1000} /> },
                { label: 'IVA 21%', value: <Money value={210} /> },
                { label: 'IRPF -15%', value: <Money value={-150} /> },
                { label: 'Total', value: <Money value={1060} /> },
              ]}
            />
          </div>
        </div>
      </Section>

      <Section
        title="TimeAgo — fechas humanizadas"
        desc="ahora, hace X min/h/d/mes/año. Auto-refresca cada minuto."
      >
        <div className="space-y-1.5 text-[13.5px] max-w-[400px]">
          {[
            // eslint-disable-next-line react-hooks/purity
            { label: 'Hace 30s', date: new Date(Date.now() - 30_000) },
            // eslint-disable-next-line react-hooks/purity
            { label: 'Hace 5 min', date: new Date(Date.now() - 5 * 60_000) },
            // eslint-disable-next-line react-hooks/purity
            { label: 'Hace 3 horas', date: new Date(Date.now() - 3 * 3600_000) },
            // eslint-disable-next-line react-hooks/purity
            { label: 'Ayer', date: new Date(Date.now() - 24 * 3600_000) },
            // eslint-disable-next-line react-hooks/purity
            { label: 'Mañana', date: new Date(Date.now() + 24 * 3600_000) },
            // eslint-disable-next-line react-hooks/purity
            { label: 'En 30 días', date: new Date(Date.now() + 30 * 24 * 3600_000) },
          ].map((row, i) => (
            <div key={i} className="flex justify-between">
              <span className="text-[var(--color-text-tertiary)]">{row.label}:</span>
              <TimeAgo date={row.date} />
            </div>
          ))}
        </div>
      </Section>

      {/* ─── Wave Front 4 ──────────────────────────────────────────────── */}
      <div className="pt-2">
        <div className="inline-block px-2 py-1 rounded-full bg-[rgba(175,82,222,0.10)] text-[10.5px] font-bold text-[#9333EA] uppercase tracking-wider">
          Wave Front 4
        </div>
      </div>

      <Section
        title="BreadcrumbNav — migas de pan"
        desc="Navegación jerárquica. El último elemento no es clicable."
      >
        <BreadcrumbNav
          items={[
            { label: 'Facturas', href: '/facturas', icon: <FileText className="w-3.5 h-3.5" /> },
            { label: '2026', href: '/facturas?year=2026' },
            { label: 'Q1', href: '/facturas?year=2026&q=1' },
            { label: '2026/001 - Acme S.L.' },
          ]}
          onNavigate={(href) => toast('info', `Navegaría a ${href}`)}
        />
      </Section>

      <Section
        title="Drawer — panel lateral"
        desc="Para detalle/preview/edición sin perder contexto. Slide-in animado."
      >
        <div className="flex gap-2">
          <Button onClick={() => setDrawerOpen(true)}>Abrir drawer derecho</Button>
        </div>
        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title="Factura 2026/001"
          description="Detalle del documento"
          side="right"
          width={460}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDrawerOpen(false)}>
                Cerrar
              </Button>
              <Button onClick={() => setDrawerOpen(false)}>Guardar cambios</Button>
            </>
          }
        >
          <div className="space-y-4">
            <Banner variant="info">
              Esto es un drawer — desliza desde la derecha. ESC también cierra.
            </Banner>
            <DescriptionList
              layout="inline"
              items={[
                { label: 'Cliente', value: 'Acme S.L.' },
                { label: 'NIF', value: 'B12345678' },
                { label: 'Fecha', value: '15/03/2026' },
                { label: 'Estado', value: <StatusDot status="paid" /> },
              ]}
            />
            <DescriptionList
              items={[
                { label: 'Base', value: <Money value={1000} />, fullWidth: false },
                { label: 'IVA 21%', value: <Money value={210} /> },
                { label: 'Total', value: <Money value={1210} /> },
              ]}
            />
          </div>
        </Drawer>
      </Section>

      <Section
        title="ProgressDonut — donut compacto"
        desc="Alternativa compacta al Gauge. Color semáforo automático."
      >
        <div className="flex flex-wrap gap-8 items-center">
          <ProgressDonut value={32} max={50} centerSubLabel="Facturas" />
          <ProgressDonut value={87} max={100} showPercent centerSubLabel="Score AEAT" />
          <ProgressDonut value={9} max={10} centerSubLabel="Clientes Free" centerLabel="9/10" />
          <ProgressDonut value={95} max={100} showPercent centerSubLabel="Almacenaje" />
        </div>
      </Section>

      {/* ─── Wave Front 5 ──────────────────────────────────────────────── */}
      <div className="pt-2">
        <div className="inline-block px-2 py-1 rounded-full bg-[rgba(255,159,10,0.10)] text-[10.5px] font-bold text-[#C26B00] uppercase tracking-wider">
          Wave Front 5
        </div>
      </div>

      <Section
        title="Heading — tipografía consistente"
        desc="h1-h4 con tamaños y tracking calibrados."
      >
        <div className="space-y-2 bg-[var(--color-surface-alt)] p-4 rounded-[12px]">
          <Heading level={1}>Heading 1 — Título de página</Heading>
          <Heading level={2}>Heading 2 — Sección</Heading>
          <Heading level={3}>Heading 3 — Subsección</Heading>
          <Heading level={4}>Heading 4 — Eyebrow</Heading>
          <Heading level={2} tone="accent">
            Tono accent
          </Heading>
          <Heading level={3} tone="secondary">
            Tono secondary
          </Heading>
        </div>
      </Section>

      <Section
        title="KpiTrend — KPI compacto con tendencia"
        desc="Trend con flecha y color semáforo. trendMeaning configura si subir es bueno o malo."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <KpiTrend
            label="Facturado este mes"
            value={<Money value={12450} />}
            changePct={12.5}
            comparePeriod="vs abril"
            icon={<FileText className="w-4 h-4" />}
          />
          <KpiTrend
            label="Clientes activos"
            value="48"
            changePct={-3.2}
            trendMeaning="bad"
            comparePeriod="vs abril"
          />
          <KpiTrend
            label="Gastos del mes"
            value={<Money value={3200} />}
            changePct={8.4}
            trendMeaning="bad"
            comparePeriod="vs abril"
          />
          <KpiTrend
            label="Score AEAT"
            value="92"
            changePct={0}
            trendMeaning="neutral"
            comparePeriod="estable"
          />
          <KpiTrend
            label="Días cobro medio"
            value="22 d"
            changePct={-15}
            trendMeaning="bad"
            comparePeriod="mejorando ✓"
          />
          <KpiTrend label="MRR" value={<Money value={1990} />} changePct={null} />
        </div>
      </Section>

      <Section
        title="ButtonGroup — acciones agrupadas"
        desc="Botones segmentados. Toggle (con active) o pura acción."
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--color-text-tertiary)] uppercase tracking-wider">
            Toggle export format
          </p>
          <ButtonGroup
            active={exportActive}
            onClick={setExportActive}
            buttons={[
              { id: 'csv', label: 'CSV', icon: <FileText className="w-3.5 h-3.5" /> },
              { id: 'pdf', label: 'PDF' },
              { id: 'excel', label: 'Excel' },
              { id: 'json', label: 'JSON' },
            ]}
          />
          <p className="text-xs text-[var(--color-text-tertiary)] uppercase tracking-wider mt-3">
            Sin active (pure action)
          </p>
          <ButtonGroup
            onClick={(id) => toast('info', `Click ${id}`)}
            buttons={[
              { id: 'edit', label: 'Editar' },
              { id: 'duplicate', label: 'Duplicar' },
              { id: 'archive', label: 'Archivar' },
              { id: 'delete', label: 'Eliminar', disabled: true },
            ]}
          />
        </div>
      </Section>

      {/* ─── Wave Front 6 ──────────────────────────────────────────────── */}
      <div className="pt-2">
        <div className="inline-block px-2 py-1 rounded-full bg-[rgba(20,184,166,0.10)] text-[10.5px] font-bold text-[#0F766E] uppercase tracking-wider">
          Wave Front 6
        </div>
      </div>

      <Section
        title="SearchBox — búsqueda con icono"
        desc="Input de búsqueda con icono y botón limpiar, opcional loading."
      >
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox
            value={searchValue}
            onChange={setSearchValue}
            onClear={() => setSearchValue('')}
            placeholder="Buscar facturas…"
          />
          <SearchBox value="" onChange={() => {}} loading placeholder="Cargando…" size="sm" />
        </div>
      </Section>

      <Section
        title="Combobox — autocomplete"
        desc="Filtra al escribir, soporta teclado y opciones con descripción."
      >
        <Combobox
          value={comboValue}
          onChange={setComboValue}
          placeholder="Selecciona cliente…"
          options={[
            { value: 'acme', label: 'Acme S.L.', description: 'B12345678 — Cliente Pro' },
            {
              value: 'tech',
              label: 'Tech Innovate SL',
              description: 'B22334455 — Cliente recurrente',
            },
            { value: 'maria', label: 'María García', description: '12345678Z — Particular' },
            { value: 'startup', label: 'StartUp XYZ', description: 'B99887766 — Nuevo cliente' },
            {
              value: 'bad',
              label: 'Cliente Problemático',
              description: 'Cuenta congelada',
              disabled: true,
            },
          ]}
        />
        <p className="text-xs text-[var(--color-text-tertiary)] mt-2">
          Selección: {comboValue ?? '—'}
        </p>
      </Section>

      <Section
        title="DatePicker — ya existe"
        desc="Componente DatePicker ya existía con label. No lo replicamos."
      >
        <p className="text-[13px] text-[var(--color-text-secondary)]">
          El componente DatePicker existente requiere prop <code>label</code>. Para evitar
          duplicaciones, no se incluye en este showroom.
        </p>
      </Section>

      <Section
        title="Stepper — wizard"
        desc="Para onboarding o Verifactu setup. Horizontal y vertical."
      >
        <div className="space-y-6">
          <div>
            <Stepper
              currentStep={stepIdx}
              onStepClick={setStepIdx}
              steps={[
                { id: 'data', label: 'Datos fiscales' },
                { id: 'config', label: 'Configurar 303' },
                { id: 'verifactu', label: 'Verifactu' },
                { id: 'done', label: 'Listo' },
              ]}
            />
            <div className="flex gap-2 mt-3">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                disabled={stepIdx === 0}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                onClick={() => setStepIdx((i) => Math.min(3, i + 1))}
                disabled={stepIdx === 3}
              >
                Siguiente
              </Button>
            </div>
          </div>
          <div className="max-w-[420px]">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-2 uppercase tracking-wider">
              Vertical
            </p>
            <Stepper
              orientation="vertical"
              currentStep={2}
              steps={[
                { id: 'a', label: 'Crear cuenta', description: 'Email + contraseña' },
                { id: 'b', label: 'Verificar email', description: 'Hemos enviado un enlace' },
                { id: 'c', label: 'Datos fiscales', description: 'NIF, dirección, régimen' },
                { id: 'd', label: 'Listo', description: 'Acceso completo' },
              ]}
            />
          </div>
        </div>
      </Section>
    </div>
  );
}

// ---- helpers internos ------------------------------------------------------
function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 pb-8 border-b border-[var(--color-border)] last:border-0">
      <div>
        <h2 className="text-base font-semibold text-[var(--color-text)] tracking-tight">{title}</h2>
        {desc && <p className="text-xs text-[var(--color-text-tertiary)] mt-0.5">{desc}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-[var(--color-text-tertiary)] text-[13px]">{label}</span>
      <span className="font-medium text-[var(--color-text)]">{children}</span>
    </div>
  );
}
