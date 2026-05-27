// ============================================================================
// demoSeed.ts — Datos demo realistas: empresa autónomo a fin de mayo 2026
// ============================================================================
// 8 clientes · 7 proyectos · 5 costes fijos · ~18 costes variables
// ~55 entradas de horas distribuidas Oct-2025→May-2026
// 8 pagos suscripción + 15 facturas con estados variados
// Todo marcado isDemo=true → se borra limpio con /demo/wipe
// ============================================================================

import prisma from '../lib/prisma.js';
import {
  Status,
  BillingMode,
  ContractTier,
  ContractStatus,
  MaintenanceMode,
  PaymentStatus,
  PaymentMethod,
  Freq,
  InvoiceStatus,
} from '@prisma/client';
import { breakdownFromContractPrice } from './paymentMath.js';

interface SeedArgs {
  tenantId: string;
  userId: string;
}

interface SeedResult {
  clients: number;
  projects: number;
  contracts: number;
  fixedCosts: number;
  varCosts: number;
  timeHours: number;
  payments: number;
  invoices: number;
}

// ---------------------------------------------------------------------------
// Helpers de fecha
// ---------------------------------------------------------------------------
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const dateOnly = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monthStart = (offset = 0) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + offset, 1);
};
const monthEnd = (offset = 0) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + offset + 1, 0);
};
// Retorna una fecha a las 9:00h del día indicado (daysAgo)
const workStart = (ago: number, hour = 9) => {
  const d = daysAgo(ago);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 0, 0, 0);
};

// ---------------------------------------------------------------------------
// Creación de una factura sencilla (helper para no repetir boilerplate)
// ---------------------------------------------------------------------------
async function createInvoice(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  opts: {
    tenantId: string;
    seriesId: string;
    number: number;
    status: InvoiceStatus;
    issueDate: Date;
    dueDate?: Date;
    contractId?: string;
    clientId: string;
    paymentId?: string;
    netAmount: number;
    vatRate: number;
    irpfRate: number;
    description: string;
  },
) {
  const vatAmount = Math.round(opts.netAmount * (opts.vatRate / 100) * 100) / 100;
  const irpfAmount = Math.round(opts.netAmount * (opts.irpfRate / 100) * 100) / 100;
  const grossAmount = opts.netAmount + vatAmount;

  return tx.invoice.create({
    data: {
      tenantId: opts.tenantId,
      seriesId: opts.seriesId,
      number: opts.number,
      status: opts.status,
      issueDate: opts.issueDate,
      dueDate: opts.dueDate,
      contractId: opts.contractId,
      clientId: opts.clientId,
      paymentId: opts.paymentId,
      subtotalNet: opts.netAmount,
      totalVat: vatAmount,
      totalIrpf: irpfAmount,
      totalGross: grossAmount,
      lines: {
        create: [
          {
            description: opts.description,
            quantity: 1,
            unitPrice: opts.netAmount,
            vatRate: opts.vatRate,
            irpfRate: opts.irpfRate,
            discount: 0,
            lineNet: opts.netAmount,
            lineGross: grossAmount,
            position: 0,
          },
        ],
      },
    },
  });
}

// ---------------------------------------------------------------------------
// seedDemo — transacción principal
// ---------------------------------------------------------------------------
export async function seedDemo({ tenantId, userId }: SeedArgs): Promise<SeedResult> {
  return prisma.$transaction(
    async (tx) => {
      // ======================================================================
      // 1. CLIENTES (8)
      // ======================================================================
      // Clientes nacionales con distintos perfiles de pago
      const clientCarp = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'Carpintería López',
          taxId: 'B12345678',
          email: 'info@carpinterialopez.es',
          phone: '+34 612 345 678',
        },
      });
      const clientEstudio = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'Estudio Diseño Marco',
          taxId: 'B87654321',
          email: 'marco@estudiomarco.com',
        },
      });
      const clientCafe = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'Café del Mercado',
          taxId: 'B22334455',
          email: 'hola@cafedelmercado.es',
          notes: 'Pagador lento — habitual pagar con 20-30 días de retraso.',
        },
      });
      const clientBoutique = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'Boutique Lina',
          taxId: 'B55667788',
          email: 'lina@boutiquelina.com',
        },
      });
      const clientVega = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'Consultoría Vega',
          taxId: 'B99887766',
          email: 'vega@consultoriavega.es',
          notes: 'Cliente referido — primer encargo en curso.',
        },
      });
      const clientAmazon = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'Amazon Europe Core S.à r.l.',
          taxId: 'LU26375245',
          taxRegime: 'EU_INTRA',
          email: 'intra-demo@gainora.app',
          notes:
            'Cliente intracomunitario de demo. NIF verificable en VIES (Herramientas → Validar NIF).',
        },
      });
      const clientTech = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'TechSolutions Madrid SL',
          taxId: 'B66778899',
          email: 'ops@techsolutions.es',
          phone: '+34 910 234 567',
          notes: 'Cliente estrella. Proyecto app móvil en curso, paga puntual al vencimiento.',
        },
      });
      const clientOrtopedia = await tx.client.create({
        data: {
          tenantId,
          isDemo: true,
          name: 'Ortopedia Ramírez',
          taxId: 'B11223344',
          email: 'info@ortopediaramirez.es',
          notes: 'Proyecto catálogo digital completado en dic 2025.',
        },
      });

      // ======================================================================
      // 2. PROYECTOS (7)
      // ======================================================================

      // P1 · Reforma local — ACTIVE, FIXED, budget 3.500 €, arrancó hace 40 días
      const projReforma = await tx.project.create({
        data: {
          tenantId,
          isDemo: true,
          clientId: clientCarp.id,
          name: 'Reforma local Calle Mayor',
          description: 'Reforma integral del nuevo local en c/ Mayor 23. Pladur, pintura y suelos.',
          status: Status.ACTIVE,
          billingMode: BillingMode.FIXED,
          budgetAmount: 3500,
          budgetHours: 60,
          startDate: dateOnly(daysAgo(40)),
        },
      });

      // P2 · Identidad de marca — COMPLETED hace 55 días, HOURLY 50 €/h
      const projBranding = await tx.project.create({
        data: {
          tenantId,
          isDemo: true,
          clientId: clientEstudio.id,
          name: 'Identidad de marca',
          description: 'Logo, paleta cromática y manual de uso corporativo.',
          status: Status.COMPLETED,
          billingMode: BillingMode.HOURLY,
          hourlyRate: 50,
          startDate: dateOnly(daysAgo(115)),
          endDate: dateOnly(daysAgo(55)),
        },
      });

      // P3 · Mantenimiento web — ACTIVE, SUBSCRIPTION 80 €/mes, desde oct 2025
      const projMant = await tx.project.create({
        data: {
          tenantId,
          isDemo: true,
          clientId: clientCafe.id,
          name: 'Mantenimiento web mensual',
          description: 'Actualizaciones, copias de seguridad y soporte técnico.',
          status: Status.ACTIVE,
          billingMode: BillingMode.SUBSCRIPTION,
          startDate: dateOnly(daysAgo(237)), // ~Oct 2025
        },
      });

      // P4 · App móvil reservas — ACTIVE, HOURLY 75 €/h, arrancó hace 95 días (~Feb 2026)
      const projApp = await tx.project.create({
        data: {
          tenantId,
          isDemo: true,
          clientId: clientTech.id,
          name: 'App móvil de reservas',
          description: 'App React Native para gestión de reservas y pagos in-app.',
          status: Status.ACTIVE,
          billingMode: BillingMode.HOURLY,
          hourlyRate: 75,
          budgetHours: 200,
          startDate: dateOnly(daysAgo(95)),
        },
      });

      // P5 · Tienda online — COMPLETED hace 80 días, FIXED 2.200 €
      const projTienda = await tx.project.create({
        data: {
          tenantId,
          isDemo: true,
          clientId: clientBoutique.id,
          name: 'Tienda online Boutique Lina',
          description: 'WooCommerce + diseño a medida + pasarela de pago.',
          status: Status.COMPLETED,
          billingMode: BillingMode.FIXED,
          budgetAmount: 2200,
          budgetHours: 45,
          startDate: dateOnly(daysAgo(145)),
          endDate: dateOnly(daysAgo(80)),
        },
      });

      // P6 · Catálogo digital — COMPLETED hace 155 días (~dic 2025), FIXED 1.400 €
      const projCatalogo = await tx.project.create({
        data: {
          tenantId,
          isDemo: true,
          clientId: clientOrtopedia.id,
          name: 'Catálogo digital de productos',
          description: 'PDF interactivo + web landing con 80 referencias de producto.',
          status: Status.COMPLETED,
          billingMode: BillingMode.FIXED,
          budgetAmount: 1400,
          budgetHours: 30,
          startDate: dateOnly(daysAgo(210)),
          endDate: dateOnly(daysAgo(155)),
        },
      });

      // P7 · Stand feria — ACTIVE, FIXED 850 €, recién empezado (hace 8 días)
      const projStand = await tx.project.create({
        data: {
          tenantId,
          isDemo: true,
          clientId: clientVega.id,
          name: 'Diseño stand Feria Madrid',
          description: 'Arte final stand 3×2 m, roll-ups y catálogo impreso.',
          status: Status.ACTIVE,
          billingMode: BillingMode.FIXED,
          budgetAmount: 850,
          budgetHours: 16,
          startDate: dateOnly(daysAgo(8)),
        },
      });

      // ======================================================================
      // 3. CONTRATOS (uno por proyecto)
      // ======================================================================
      const contractReforma = await tx.contract.create({
        data: {
          tenantId,
          isDemo: true,
          projectId: projReforma.id,
          clientId: clientCarp.id,
          tier: ContractTier.PRO,
          billingMode: BillingMode.FIXED,
          price: 3500,
          vatRate: 21,
          irpfRate: 15,
          status: ContractStatus.ACTIVE,
          startedAt: dateOnly(daysAgo(40)),
        },
      });
      const contractBranding = await tx.contract.create({
        data: {
          tenantId,
          isDemo: true,
          projectId: projBranding.id,
          clientId: clientEstudio.id,
          tier: ContractTier.FREE,
          billingMode: BillingMode.HOURLY,
          hourlyRate: 50,
          vatRate: 21,
          irpfRate: 15,
          status: ContractStatus.CANCELLED,
          startedAt: dateOnly(daysAgo(115)),
          endedAt: dateOnly(daysAgo(55)),
        },
      });
      const contractMant = await tx.contract.create({
        data: {
          tenantId,
          isDemo: true,
          projectId: projMant.id,
          clientId: clientCafe.id,
          tier: ContractTier.PRO,
          billingMode: BillingMode.SUBSCRIPTION,
          price: 80,
          vatRate: 21,
          maintenanceMode: MaintenanceMode.SHARED,
          maintenanceExtraPct: 0,
          billingDay: 1,
          billingFrequency: Freq.MONTHLY,
          status: ContractStatus.ACTIVE,
          startedAt: dateOnly(daysAgo(237)),
        },
      });
      const contractApp = await tx.contract.create({
        data: {
          tenantId,
          isDemo: true,
          projectId: projApp.id,
          clientId: clientTech.id,
          tier: ContractTier.PRO,
          billingMode: BillingMode.HOURLY,
          hourlyRate: 75,
          vatRate: 21,
          irpfRate: 15,
          status: ContractStatus.ACTIVE,
          startedAt: dateOnly(daysAgo(95)),
        },
      });
      const contractTienda = await tx.contract.create({
        data: {
          tenantId,
          isDemo: true,
          projectId: projTienda.id,
          clientId: clientBoutique.id,
          tier: ContractTier.FREE,
          billingMode: BillingMode.FIXED,
          price: 2200,
          vatRate: 21,
          irpfRate: 15,
          status: ContractStatus.CANCELLED,
          startedAt: dateOnly(daysAgo(145)),
          endedAt: dateOnly(daysAgo(80)),
        },
      });
      const contractCatalogo = await tx.contract.create({
        data: {
          tenantId,
          isDemo: true,
          projectId: projCatalogo.id,
          clientId: clientOrtopedia.id,
          tier: ContractTier.FREE,
          billingMode: BillingMode.FIXED,
          price: 1400,
          vatRate: 21,
          irpfRate: 15,
          status: ContractStatus.CANCELLED,
          startedAt: dateOnly(daysAgo(210)),
          endedAt: dateOnly(daysAgo(155)),
        },
      });
      const contractStand = await tx.contract.create({
        data: {
          tenantId,
          isDemo: true,
          projectId: projStand.id,
          clientId: clientVega.id,
          tier: ContractTier.FREE,
          billingMode: BillingMode.FIXED,
          price: 850,
          vatRate: 21,
          irpfRate: 15,
          status: ContractStatus.ACTIVE,
          startedAt: dateOnly(daysAgo(8)),
        },
      });

      // ======================================================================
      // 4. COSTES FIJOS (5) — realistas para autónomo español 2026
      // ======================================================================
      const fixedResult = await tx.fixedCost.createMany({
        data: [
          {
            tenantId,
            isDemo: true,
            name: 'Alquiler oficina',
            amount: 350,
            vatRate: 0, // art. 20 LIVA — exento
            frequency: Freq.MONTHLY,
            category: 'Estructura',
          },
          {
            tenantId,
            isDemo: true,
            name: 'Adobe CC + Figma + Notion',
            amount: 75,
            vatRate: 21,
            frequency: Freq.MONTHLY,
            category: 'Software',
          },
          {
            tenantId,
            isDemo: true,
            name: 'Gestoría contable',
            amount: 120,
            vatRate: 21,
            frequency: Freq.MONTHLY,
            category: 'Servicios profesionales',
          },
          {
            tenantId,
            isDemo: true,
            name: 'Fibra + teléfono móvil',
            amount: 55,
            vatRate: 21,
            frequency: Freq.MONTHLY,
            category: 'Comunicaciones',
          },
          {
            tenantId,
            isDemo: true,
            name: 'Seguro responsabilidad civil',
            amount: 45,
            vatRate: 0, // seguros exentos LIVA
            frequency: Freq.MONTHLY,
            category: 'Seguros',
          },
        ],
      });

      // ======================================================================
      // 5. COSTES VARIABLES (~18)
      // ======================================================================
      await tx.variableCost.createMany({
        data: [
          // -- Reforma local --
          {
            tenantId,
            projectId: projReforma.id,
            contractId: contractReforma.id,
            name: 'Pladur y perfilería',
            amount: 380,
            vatRate: 21,
            date: dateOnly(daysAgo(35)),
            category: 'Materiales',
          },
          {
            tenantId,
            projectId: projReforma.id,
            contractId: contractReforma.id,
            name: 'Pintura y rodillos',
            amount: 95,
            vatRate: 21,
            date: dateOnly(daysAgo(20)),
            category: 'Materiales',
          },
          {
            tenantId,
            projectId: projReforma.id,
            contractId: contractReforma.id,
            name: 'Suelo laminado (18 m²)',
            amount: 324,
            vatRate: 21,
            date: dateOnly(daysAgo(14)),
            category: 'Materiales',
          },
          {
            tenantId,
            projectId: projReforma.id,
            contractId: contractReforma.id,
            name: 'Gasolina — viajes obra',
            amount: 42,
            quantity: 4,
            vatRate: 21,
            date: dateOnly(daysAgo(10)),
            category: 'Desplazamientos',
          },
          // -- App móvil (TechSolutions) --
          {
            tenantId,
            projectId: projApp.id,
            contractId: contractApp.id,
            name: 'Apple Developer Account',
            amount: 99,
            vatRate: 0, // non-EU
            date: dateOnly(daysAgo(90)),
            category: 'Software',
          },
          {
            tenantId,
            projectId: projApp.id,
            contractId: contractApp.id,
            name: 'Firebase Blaze (ene-may)',
            amount: 45,
            vatRate: 21,
            date: dateOnly(daysAgo(60)),
            category: 'Infraestructura',
          },
          {
            tenantId,
            projectId: projApp.id,
            contractId: contractApp.id,
            name: 'Librería mapas premium',
            amount: 29,
            vatRate: 21,
            date: dateOnly(daysAgo(45)),
            category: 'Software',
          },
          // -- Identidad de marca (Estudio Marco) --
          {
            tenantId,
            projectId: projBranding.id,
            contractId: contractBranding.id,
            name: 'Stock photos premium',
            amount: 29,
            vatRate: 21,
            date: dateOnly(daysAgo(100)),
            category: 'Software',
          },
          {
            tenantId,
            projectId: projBranding.id,
            contractId: contractBranding.id,
            name: 'Impresión muestras papel',
            amount: 38,
            vatRate: 21,
            date: dateOnly(daysAgo(70)),
            category: 'Materiales',
          },
          // -- Tienda online (Boutique Lina) --
          {
            tenantId,
            projectId: projTienda.id,
            contractId: contractTienda.id,
            name: 'Tema WooCommerce licencia',
            amount: 59,
            vatRate: 21,
            date: dateOnly(daysAgo(130)),
            category: 'Software',
          },
          {
            tenantId,
            projectId: projTienda.id,
            contractId: contractTienda.id,
            name: 'Foto producto — sesión estudio',
            amount: 180,
            vatRate: 21,
            date: dateOnly(daysAgo(105)),
            category: 'Subcontratación',
          },
          // -- Catálogo digital (Ortopedia) --
          {
            tenantId,
            projectId: projCatalogo.id,
            contractId: contractCatalogo.id,
            name: 'InDesign templates premium',
            amount: 39,
            vatRate: 21,
            date: dateOnly(daysAgo(195)),
            category: 'Software',
          },
          {
            tenantId,
            projectId: projCatalogo.id,
            contractId: contractCatalogo.id,
            name: 'Fotografía productos (subcontrata)',
            amount: 220,
            vatRate: 21,
            date: dateOnly(daysAgo(175)),
            category: 'Subcontratación',
          },
          // -- Mantenimiento web (Café del Mercado) --
          {
            tenantId,
            projectId: projMant.id,
            contractId: contractMant.id,
            name: 'Backup mensual S3 (ene-may)',
            amount: 8,
            quantity: 5,
            vatRate: 21,
            date: dateOnly(daysAgo(5)),
            category: 'Infraestructura',
          },
          {
            tenantId,
            projectId: projMant.id,
            contractId: contractMant.id,
            name: 'Renovación dominio .es',
            amount: 12,
            vatRate: 21,
            date: dateOnly(daysAgo(120)),
            category: 'Infraestructura',
          },
          // -- Stand feria (Consultoría Vega) --
          {
            tenantId,
            projectId: projStand.id,
            contractId: contractStand.id,
            name: 'Material impresión roll-up',
            amount: 85,
            vatRate: 21,
            date: dateOnly(daysAgo(3)),
            category: 'Materiales',
          },
          // -- Gastos generales (asignados a proyecto para que cascade en wipeDemo) --
          {
            tenantId,
            projectId: projStand.id,
            contractId: contractStand.id,
            name: 'Transporte — visita cliente Vega',
            amount: 18,
            vatRate: 21,
            date: dateOnly(daysAgo(7)),
            category: 'Desplazamientos',
          },
          {
            tenantId,
            projectId: projApp.id,
            contractId: contractApp.id,
            name: 'Formación — curso React Native',
            amount: 149,
            vatRate: 21,
            date: dateOnly(daysAgo(85)),
            category: 'Formación',
          },
        ],
      });

      // ======================================================================
      // 6. ENTRADAS DE HORAS — Oct 2025 → May 2026 (~55 entradas)
      // ======================================================================

      type Slot = [number, number, string, boolean]; // [daysAgo, durationMin, desc, isBillable]

      // ---- Catálogo digital Ortopedia (oct-dic 2025, proyecto ya cerrado) ----
      const catalogoSlots: Slot[] = [
        [215, 180, 'Reunión de briefing y estructura del catálogo', true],
        [208, 240, 'Diseño plantilla base (InDesign)', true],
        [201, 240, 'Maquetación categorías A-G', true],
        [194, 240, 'Maquetación categorías H-Z', true],
        [187, 180, 'Retoque fotos producto y ajuste color', true],
        [180, 120, 'Revisión cliente y correcciones', true],
        [173, 90, 'Exportación PDF interactivo y entrega final', true],
      ];

      // ---- Mantenimiento web Café del Mercado (mensual oct-2025 → may-2026) ----
      const mantSlots: Slot[] = [
        [230, 90, 'Actualizaciones WordPress oct-2025', true],
        [200, 90, 'Actualizaciones WordPress nov-2025', true],
        [170, 90, 'Actualizaciones WordPress dic-2025 + SSL', true],
        [140, 90, 'Actualizaciones WordPress ene-2026', true],
        [110, 90, 'Actualizaciones WordPress feb-2026', true],
        [80, 90, 'Actualizaciones WordPress mar-2026', true],
        [50, 120, 'Actualizaciones WordPress abr-2026 + migración PHP 8.2', true],
        [10, 90, 'Actualizaciones WordPress may-2026', true],
        [8, 30, 'Soporte incidencia plugin WooCommerce', false],
      ];

      // ---- Identidad de marca Estudio Marco (nov-2025 → mar-2026, completado) ----
      const brandingSlots: Slot[] = [
        [112, 120, 'Briefing y moodboard inicial', true],
        [108, 180, 'Exploración tipográfica (10 opciones)', true],
        [104, 180, 'Variantes de logotipo', true],
        [98, 240, 'Paleta cromática y grid geométrico', true],
        [92, 120, 'Primera revisión con cliente', true],
        [85, 180, 'Ajustes post-feedback 1', true],
        [78, 180, 'Manual de marca — estructura', true],
        [71, 240, 'Manual de marca — maquetación completa', true],
        [64, 120, 'Revisión final y correcciones', true],
        [57, 60, 'Exportación archivos finales y entrega', true],
      ];

      // ---- App móvil TechSolutions (feb-2026 → may-2026, activo) ----
      const appSlots: Slot[] = [
        [93, 240, 'Setup proyecto React Native + arquitectura', true],
        [89, 300, 'Pantallas de autenticación (login/registro)', true],
        [86, 300, 'Módulo listado de negocios con geolocalización', true],
        [82, 240, 'Pantalla detalle negocio y fotos', true],
        [78, 300, 'Flujo de reserva paso a paso', true],
        [74, 240, 'Integración Stripe — pagos in-app', true],
        [70, 180, 'Notificaciones push Firebase', true],
        [66, 240, 'Panel administrador negocios', true],
        [62, 300, 'Testing manual iOS + Android', true],
        [58, 180, 'Corrección bugs pre-beta', true],
        [50, 240, 'Sistema de valoraciones y reseñas', true],
        [44, 240, 'Integración Google Maps SDK', true],
        [38, 180, 'Perfiles de usuario y preferencias', true],
        [32, 180, 'Optimización rendimiento (lazy loading)', true],
        [26, 240, 'Módulo historial de reservas', true],
        [18, 300, 'Beta interna + fixes QA', true],
        [12, 180, 'Ajustes UX feedback beta testers', true],
        [5, 240, 'Preparación assets App Store / Google Play', true],
        [2, 90, 'Reunión de seguimiento mensual may-2026', false],
      ];

      // ---- Reforma local Carpintería López (abr-2026 → may-2026, activo) ----
      const reformaSlots: Slot[] = [
        [38, 240, 'Toma de medidas y planos en obra', true],
        [34, 180, 'Compra de materiales y coordinación', true],
        [30, 480, 'Demolición tabiquería existente', true],
        [24, 360, 'Montaje estructura pladur (primera fase)', true],
        [20, 300, 'Instalación eléctrica (junto electricista)', true],
        [16, 300, 'Montaje pladur (segunda fase)', true],
        [12, 240, 'Primera mano de pintura', true],
        [8, 300, 'Suelo laminado sala principal', true],
        [4, 240, 'Segunda mano de pintura + remates', true],
        [1, 180, 'Revisión obra con cliente', true],
      ];

      // ---- Stand feria Consultoría Vega (may-2026, activo) ----
      const standSlots: Slot[] = [
        [7, 120, 'Briefing y concepto visual stand', true],
        [5, 180, 'Diseño arte final stand 3×2 m', true],
        [3, 90, 'Roll-ups y catálogo — diseño', true],
      ];

      let totalMin = 0;

      const runSlots = async (
        slots: Slot[],
        projectId: string,
        contractId: string,
        hourOffset = 9,
      ) => {
        for (const [d, dur, desc, billable] of slots) {
          const start = workStart(d, hourOffset);
          const end = new Date(start.getTime() + dur * 60_000);
          await tx.timeEntry.create({
            data: {
              tenantId,
              userId,
              projectId,
              contractId,
              description: desc,
              startedAt: start,
              endedAt: end,
              durationMin: dur,
              isBillable: billable,
            },
          });
          totalMin += dur;
        }
      };

      await runSlots(catalogoSlots, projCatalogo.id, contractCatalogo.id, 9);
      await runSlots(mantSlots, projMant.id, contractMant.id, 10);
      await runSlots(brandingSlots, projBranding.id, contractBranding.id, 11);
      await runSlots(appSlots, projApp.id, contractApp.id, 9);
      await runSlots(reformaSlots, projReforma.id, contractReforma.id, 8);
      await runSlots(standSlots, projStand.id, contractStand.id, 10);

      // ======================================================================
      // 7. PAGOS SUSCRIPCIÓN — Café del Mercado, 8 meses (oct-2025 → may-2026)
      // ======================================================================
      const subPrice = 80;
      const { amountNet, amountGross } = breakdownFromContractPrice(subPrice, 21, false);
      const subNet = Number(amountNet);
      const subGross = Number(amountGross);
      const subVat = subGross - subNet;

      // Generamos pagos para los 8 meses; oct=-7, nov=-6 ... may=0
      const subPayments: { offset: number; status: PaymentStatus; partial: boolean }[] = [
        { offset: -7, status: PaymentStatus.PAID, partial: false }, // oct
        { offset: -6, status: PaymentStatus.PAID, partial: false }, // nov
        { offset: -5, status: PaymentStatus.PAID, partial: false }, // dic
        { offset: -4, status: PaymentStatus.PAID, partial: false }, // ene
        { offset: -3, status: PaymentStatus.PAID, partial: false }, // feb
        { offset: -2, status: PaymentStatus.PAID, partial: false }, // mar
        { offset: -1, status: PaymentStatus.PARTIAL, partial: true }, // abr — pagador lento
        { offset: 0, status: PaymentStatus.PENDING, partial: false }, // may — pendiente
      ];

      const createdSubPayments: { id: string; offset: number }[] = [];
      for (const sp of subPayments) {
        const pStart = monthStart(sp.offset);
        const pEnd = monthEnd(sp.offset);
        const amountPaid =
          sp.status === PaymentStatus.PAID
            ? subGross
            : sp.status === PaymentStatus.PARTIAL
              ? Math.round((subGross / 2) * 100) / 100
              : 0;
        const paidAt =
          sp.status !== PaymentStatus.PENDING
            ? new Date(pEnd.getTime() + (sp.partial ? 22 : 5) * DAY) // pagador lento: +22 días
            : null;

        const pay = await tx.payment.create({
          data: {
            tenantId,
            contractId: contractMant.id,
            periodStart: pStart,
            periodEnd: pEnd,
            amountNet: subNet,
            amountGross: subGross,
            amountDue: subGross,
            vatRate: 21,
            irpfAmount: 0,
            amountPaid,
            status: sp.status,
            paidAt,
          },
        });
        createdSubPayments.push({ id: pay.id, offset: sp.offset });

        if (sp.status !== PaymentStatus.PENDING) {
          await tx.paymentTransaction.create({
            data: {
              tenantId,
              paymentId: pay.id,
              amount: amountPaid,
              paidAt: paidAt!,
              method: PaymentMethod.TRANSFER,
              reference: `CAFE-MANT-${2025 + Math.floor((sp.offset + 12) / 12)}-${String(((sp.offset % 12) + 12) % 12 || 12).padStart(2, '0')}`,
            },
          });
        }
      }

      // ======================================================================
      // 8. SERIE DE FACTURAS DEMO
      // ======================================================================
      const demoSeries = await tx.invoiceSeries.upsert({
        where: { tenantId_code: { tenantId, code: 'DEMO' } },
        update: { nextNumber: 1 },
        create: {
          tenantId,
          code: 'DEMO',
          name: 'Serie demo (sin valor fiscal)',
          nextNumber: 1,
          isDefault: false,
        },
      });
      const sid = demoSeries.id;
      let invNum = 1;

      // ======================================================================
      // 9. FACTURAS (15 total)
      // ======================================================================

      // --- Catálogo digital Ortopedia (completado dic-2025) ---
      // INV-1: factura única PAID (entregado + cobrado)
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: dateOnly(daysAgo(155)),
        dueDate: dateOnly(daysAgo(125)),
        contractId: contractCatalogo.id,
        clientId: clientOrtopedia.id,
        netAmount: 1400,
        vatRate: 21,
        irpfRate: 15,
        description: 'Catálogo digital de productos — diseño y entrega',
      });

      // --- Mantenimiento web Café del Mercado (oct-2025 → may-2026) ---
      // INV-2 a INV-9: 8 facturas mensuales vinculadas a los pagos de suscripción
      for (const sp of createdSubPayments) {
        const pEnd = monthEnd(sp.offset);
        const status =
          sp.offset <= -2
            ? InvoiceStatus.PAID
            : sp.offset === -1
              ? InvoiceStatus.ISSUED // parcialmente cobrada
              : InvoiceStatus.ISSUED;
        await createInvoice(tx, {
          tenantId,
          seriesId: sid,
          number: invNum++,
          status,
          issueDate: pEnd,
          dueDate: new Date(pEnd.getTime() + 30 * DAY),
          contractId: contractMant.id,
          clientId: clientCafe.id,
          paymentId: sp.id,
          netAmount: subNet,
          vatRate: 21,
          irpfRate: 0,
          description: 'Mantenimiento web mensual — Café del Mercado',
        });
      }

      // --- Identidad de marca Estudio Marco (completado mar-2026) ---
      // INV-10: anticipo 50% PAID
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: dateOnly(daysAgo(110)),
        dueDate: dateOnly(daysAgo(80)),
        contractId: contractBranding.id,
        clientId: clientEstudio.id,
        netAmount: 600,
        vatRate: 21,
        irpfRate: 15,
        description: 'Identidad de marca — anticipo 50%',
      });
      // INV-11: liquidación final PAID
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: dateOnly(daysAgo(57)),
        dueDate: dateOnly(daysAgo(27)),
        contractId: contractBranding.id,
        clientId: clientEstudio.id,
        netAmount: 600,
        vatRate: 21,
        irpfRate: 15,
        description: 'Identidad de marca — liquidación final 50%',
      });

      // --- Tienda online Boutique Lina (completado mar-2026) ---
      // INV-12: anticipo 50% PAID
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: dateOnly(daysAgo(140)),
        dueDate: dateOnly(daysAgo(110)),
        contractId: contractTienda.id,
        clientId: clientBoutique.id,
        netAmount: 1100,
        vatRate: 21,
        irpfRate: 15,
        description: 'Tienda online Boutique Lina — anticipo 50%',
      });
      // INV-13: liquidación final PAID
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: dateOnly(daysAgo(82)),
        dueDate: dateOnly(daysAgo(52)),
        contractId: contractTienda.id,
        clientId: clientBoutique.id,
        netAmount: 1100,
        vatRate: 21,
        irpfRate: 15,
        description: 'Tienda online Boutique Lina — liquidación final 50%',
      });

      // --- Reforma local Carpintería López (activo, 2 hitos) ---
      // INV-14: anticipo 43% PAID
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: dateOnly(daysAgo(38)),
        dueDate: dateOnly(daysAgo(8)),
        contractId: contractReforma.id,
        clientId: clientCarp.id,
        netAmount: 1500,
        vatRate: 21,
        irpfRate: 15,
        description: 'Reforma local Calle Mayor — anticipo materiales y mano de obra',
      });
      // INV-15: hito intermedio ISSUED (pendiente de cobro, vence en 10 días)
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.ISSUED,
        issueDate: dateOnly(daysAgo(5)),
        dueDate: dateOnly(daysAgo(-10)), // vence en 10 días
        contractId: contractReforma.id,
        clientId: clientCarp.id,
        netAmount: 1200,
        vatRate: 21,
        irpfRate: 15,
        description: 'Reforma local Calle Mayor — segunda certificación de obra',
      });

      // --- App móvil TechSolutions (3 facturas mensuales) ---
      // INV-16: feb-2026 PAID (~24h × €75 = 1.800)
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: monthEnd(-3),
        dueDate: new Date(monthEnd(-3).getTime() + 30 * DAY),
        contractId: contractApp.id,
        clientId: clientTech.id,
        netAmount: 1800,
        vatRate: 21,
        irpfRate: 15,
        description: 'App móvil reservas — honorarios febrero 2026 (24 h × 75 €/h)',
      });
      // INV-17: mar-2026 PAID (~22h × €75 = 1.650)
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.PAID,
        issueDate: monthEnd(-2),
        dueDate: new Date(monthEnd(-2).getTime() + 30 * DAY),
        contractId: contractApp.id,
        clientId: clientTech.id,
        netAmount: 1650,
        vatRate: 21,
        irpfRate: 15,
        description: 'App móvil reservas — honorarios marzo 2026 (22 h × 75 €/h)',
      });
      // INV-18: abr-2026 ISSUED (pendiente; ~20h × €75 = 1.500)
      await createInvoice(tx, {
        tenantId,
        seriesId: sid,
        number: invNum++,
        status: InvoiceStatus.ISSUED,
        issueDate: monthEnd(-1),
        dueDate: new Date(monthEnd(-1).getTime() + 30 * DAY),
        contractId: contractApp.id,
        clientId: clientTech.id,
        netAmount: 1500,
        vatRate: 21,
        irpfRate: 15,
        description: 'App móvil reservas — honorarios abril 2026 (20 h × 75 €/h)',
      });

      // --- Stand feria Consultoría Vega (recién empezado) ---
      // INV-19: anticipo 50% DRAFT (todavía no emitida)
      await tx.invoice.create({
        data: {
          tenantId,
          seriesId: sid,
          number: null, // DRAFT — sin número todavía
          status: InvoiceStatus.DRAFT,
          issueDate: dateOnly(daysAgo(1)),
          dueDate: dateOnly(daysAgo(-15)),
          contractId: contractStand.id,
          clientId: clientVega.id,
          subtotalNet: 425,
          totalVat: Math.round(425 * 0.21 * 100) / 100,
          totalIrpf: Math.round(425 * 0.15 * 100) / 100,
          totalGross: 425 + Math.round(425 * 0.21 * 100) / 100,
          lines: {
            create: [
              {
                description: 'Diseño stand Feria Madrid — anticipo 50%',
                quantity: 1,
                unitPrice: 425,
                vatRate: 21,
                irpfRate: 15,
                discount: 0,
                lineNet: 425,
                lineGross: 425 + Math.round(425 * 0.21 * 100) / 100,
                position: 0,
              },
            ],
          },
        },
      });

      // Dejamos el nextNumber listo para la primera factura real del usuario
      await tx.invoiceSeries.update({
        where: { id: sid },
        data: { nextNumber: invNum },
      });

      return {
        clients: 8,
        projects: 7,
        contracts: 7,
        fixedCosts: fixedResult.count,
        varCosts: 18,
        timeHours: Math.round(totalMin / 6) / 10,
        payments: subPayments.length,
        invoices: invNum - 1,
      };
    },
    { timeout: 30_000 },
  );
}

// ---------------------------------------------------------------------------
// wipeDemo — borra todo lo marcado isDemo sin tocar datos reales
// ---------------------------------------------------------------------------
export async function wipeDemo(tenantId: string): Promise<{ removed: number }> {
  return prisma.$transaction(
    async (tx) => {
      const demoClientIds = (
        await tx.client.findMany({
          where: { tenantId, isDemo: true },
          select: { id: true },
        })
      ).map((c) => c.id);

      let removed = 0;

      if (demoClientIds.length > 0) {
        const inv = await tx.invoice.deleteMany({
          where: { tenantId, clientId: { in: demoClientIds } },
        });
        removed += inv.count;
      }

      const proj = await tx.project.deleteMany({ where: { tenantId, isDemo: true } });
      removed += proj.count;

      const fc = await tx.fixedCost.deleteMany({ where: { tenantId, isDemo: true } });
      removed += fc.count;

      const cli = await tx.client.deleteMany({ where: { tenantId, isDemo: true } });
      removed += cli.count;

      const demoSeries = await tx.invoiceSeries.findUnique({
        where: { tenantId_code: { tenantId, code: 'DEMO' } },
        include: { _count: { select: { invoices: true } } },
      });
      if (demoSeries && demoSeries._count.invoices === 0) {
        await tx.invoiceSeries.delete({ where: { id: demoSeries.id } });
        removed += 1;
      }

      return { removed };
    },
    { timeout: 20_000 },
  );
}

// ---------------------------------------------------------------------------
// countDemoArtifacts — estado del wizard de onboarding
// ---------------------------------------------------------------------------
export async function countDemoArtifacts(tenantId: string) {
  const [clients, projects, contracts, fixedCosts, realClients, realProjects, realFixedCosts] =
    await Promise.all([
      prisma.client.count({ where: { tenantId, isDemo: true } }),
      prisma.project.count({ where: { tenantId, isDemo: true } }),
      prisma.contract.count({ where: { tenantId, isDemo: true } }),
      prisma.fixedCost.count({ where: { tenantId, isDemo: true } }),
      prisma.client.count({ where: { tenantId, isDemo: false } }),
      prisma.project.count({ where: { tenantId, isDemo: false } }),
      prisma.fixedCost.count({ where: { tenantId, isDemo: false } }),
    ]);
  return {
    clients,
    projects,
    contracts,
    fixedCosts,
    hasDemo: clients + projects + contracts + fixedCosts > 0,
    hasRealData: realClients + realProjects + realFixedCosts > 0,
  };
}
