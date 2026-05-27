// ============================================================================
// aiTaxExplainer.ts — Narración IA de los números fiscales del trimestre
// ============================================================================
// Transforma los resultados de taxSummaryService + computeTaxSummary en una
// explicación en lenguaje natural que cualquier autónomo entiende.
//
// La filosofía: el autónomo (Adriana) ve los números en el dashboard, pero no
// sabe POR QUÉ el resultado del 303 es X ni qué hace con él. Esta capa lo
// explica, con precisión (Elena AEAT), sin abrumar (Apple Engineer), y con
// consejos accionables (Diego inversor).
//
// NO calcula nada: consume datos ya calculados por taxSummaryService. Es la
// capa de narración, no de cálculo.
// ============================================================================

import { complete } from './provider.js';
import type { TaxSummaryData } from '../taxSummaryService.js';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface TaxExplanationSection {
  /** "303" | "130" | "general" | "optimization" */
  section: string;
  title: string;
  /** Explicación en markdown ligero (sin headers, con negrita **) */
  body: string;
  /** Tipo de mensaje para el icono del cliente */
  tone: 'info' | 'warning' | 'success' | 'action';
}

export interface TaxExplanationResult {
  quarterLabel: string;
  sections: TaxExplanationSection[];
  keyTakeaway: string;
  nextAction: string;
  isMock: boolean;
  generatedAt: Date;
}

// ---------------------------------------------------------------------------
// Función principal
// ---------------------------------------------------------------------------

export async function explainTaxSummary(
  data: TaxSummaryData,
  tenantName: string,
  plan: string,
): Promise<TaxExplanationResult> {
  const now = new Date();

  // Siempre generamos los análisis básicos con lógica determinista
  const staticSections = buildStaticSections(data);
  const staticTakeaway = buildTakeaway(data);
  const staticNextAction = buildNextAction(data);

  try {
    const systemPrompt = buildTaxExplainerSystem();
    const prompt = buildTaxExplainerPrompt(data, tenantName);

    const result = await complete({
      systemPrompt,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.25,
      maxOutputTokens: 1000,
    });

    if (result.isMock) {
      return {
        quarterLabel: data.period.label,
        sections: staticSections,
        keyTakeaway: staticTakeaway,
        nextAction: staticNextAction,
        isMock: true,
        generatedAt: now,
      };
    }

    const parsed = extractJson<{
      sections: TaxExplanationSection[];
      keyTakeaway: string;
      nextAction: string;
    }>(result.text);

    if (!parsed) {
      return {
        quarterLabel: data.period.label,
        sections: staticSections,
        keyTakeaway: staticTakeaway,
        nextAction: staticNextAction,
        isMock: false,
        generatedAt: now,
      };
    }

    // Merge: keep static sections as anchor, add AI insights
    const aiSections = parsed.sections ?? [];
    const mergedSections = [...staticSections];
    for (const s of aiSections) {
      if (!mergedSections.some((m) => m.section === s.section)) {
        mergedSections.push(s);
      }
    }

    return {
      quarterLabel: data.period.label,
      sections: mergedSections.slice(0, 5),
      keyTakeaway: parsed.keyTakeaway ?? staticTakeaway,
      nextAction: parsed.nextAction ?? staticNextAction,
      isMock: false,
      generatedAt: now,
    };
  } catch {
    return {
      quarterLabel: data.period.label,
      sections: staticSections,
      keyTakeaway: staticTakeaway,
      nextAction: staticNextAction,
      isMock: false,
      generatedAt: now,
    };
  }
}

// ---------------------------------------------------------------------------
// Análisis estático determinista — siempre funciona aunque la IA falle
// ---------------------------------------------------------------------------

function buildStaticSections(data: TaxSummaryData): TaxExplanationSection[] {
  const sections: TaxExplanationSection[] = [];
  const { model303, model130, invoices, deductibleExpenses } = data;

  // --- Modelo 303 ---
  const vatBalance = model303.vatRepercutido - model303.vatSoportado;
  if (model303.status === 'TO_PAY') {
    sections.push({
      section: '303',
      title: `Modelo 303 — pagarás ${fmt(model303.result)} €`,
      body:
        `Has facturado **${fmt(invoices.totalNet)} €** de base imponible, con **${fmt(invoices.totalVat)} €** de IVA repercutido. ` +
        `Tus gastos deducibles generan **${fmt(deductibleExpenses.totalVat)} €** de IVA soportado. ` +
        `La diferencia (${fmt(vatBalance)} €) ${model303.compensationApplied > 0 ? `menos ${fmt(model303.compensationApplied)} € compensado de trimestres anteriores ` : ''}` +
        `da el resultado final: **${fmt(model303.result)} €** a ingresar en la AEAT.`,
      tone: model303.result > 5000 ? 'warning' : 'info',
    });
  } else {
    sections.push({
      section: '303',
      title: `Modelo 303 — a compensar ${fmt(Math.abs(model303.result))} €`,
      body:
        `Tu IVA soportado (${fmt(deductibleExpenses.totalVat)} €) supera el IVA repercutido (${fmt(invoices.totalVat)} €). ` +
        `El saldo negativo de **${fmt(Math.abs(model303.result))} €** se puede compensar en el siguiente trimestre. ` +
        (data.period.quarter === 4
          ? 'Como es el 4T, puedes pedir la **devolución directamente** a la AEAT.'
          : 'Pasa automáticamente al trimestre siguiente como crédito.'),
      tone: 'success',
    });
  }

  // --- Modelo 130 ---
  if (model130.mayBeExempt) {
    sections.push({
      section: '130',
      title: 'Modelo 130 — posiblemente exento',
      body:
        `Más del 70% de tus ingresos llevan retención de IRPF practicada por los clientes. ` +
        `Según el **Art. 109.2 RIRPF**, en ese caso no hay obligación de presentar el 130. ` +
        `Gainora lo calcula automáticamente — si tienes dudas, confirma con tu asesor.`,
      tone: 'success',
    });
  } else if (model130.estimate > 0) {
    sections.push({
      section: '130',
      title: `Modelo 130 — pago fraccionado ${fmt(model130.estimate)} €`,
      body:
        `El pago fraccionado del IRPF es el **20% del beneficio acumulado desde enero** menos las retenciones que ya te han practicado y los pagos anteriores del año. ` +
        `Tu beneficio acumulado hasta este trimestre: **${fmt(model130.ytdProfit)} €**. ` +
        `Retenciones practicadas por clientes: **${fmt(model130.ytdIrpfRetenido)} €**. ` +
        `Resultado: **${fmt(model130.estimate)} €** a ingresar.`,
      tone: model130.estimate > 2000 ? 'warning' : 'info',
    });
  } else {
    sections.push({
      section: '130',
      title: 'Modelo 130 — resultado cero',
      body:
        `El cálculo del 130 da **0 €** este trimestre. ` +
        (model130.ytdProfit <= 0
          ? 'Tu beneficio acumulado es nulo o negativo — nada a ingresar.'
          : 'Las retenciones practicadas cubren o superan el 20% del beneficio.'),
      tone: 'success',
    });
  }

  // --- Gastos deducibles ---
  const deducRatio =
    invoices.totalNet > 0 ? (deductibleExpenses.totalNet / invoices.totalNet) * 100 : 0;
  if (deductibleExpenses.totalNet > 0) {
    sections.push({
      section: 'deducibles',
      title: `Gastos deducibles — ${fmt(deductibleExpenses.totalNet)} € (${deducRatio.toFixed(0)}% sobre ingresos)`,
      body:
        `Has registrado **${fmt(deductibleExpenses.fixedNet)} €** en gastos fijos y **${fmt(deductibleExpenses.varNet)} €** en variables. ` +
        (deducRatio < 20
          ? '**Ratio bajo.** Los autónomos con actividad comparable suelen tener ratio del 25-40%. Revisa si tienes gastos sin registrar (cuotas SS, software, material).'
          : deducRatio > 80
            ? '**Ratio muy alto.** Asegúrate de que todos los gastos son deducibles y tienes factura por cada uno.'
            : 'Ratio saludable para la actividad.'),
      tone: deducRatio < 20 ? 'action' : 'info',
    });
  }

  // --- IVA intracomunitario / exportación ---
  if (invoices.intraCommunity.base > 0 || invoices.exportNet > 0) {
    sections.push({
      section: 'internacional',
      title: 'Operaciones internacionales',
      body:
        (invoices.intraCommunity.base > 0
          ? `Tienes **${fmt(invoices.intraCommunity.base)} €** en operaciones intracomunitarias — recuerda presentar el **Modelo 349** antes del plazo. `
          : '') +
        (invoices.exportNet > 0
          ? `Y **${fmt(invoices.exportNet)} €** en exportaciones a países terceros (IVA 0% por exportación, sin 349).`
          : ''),
      tone: 'warning',
    });
  }

  return sections.slice(0, 4);
}

function buildTakeaway(data: TaxSummaryData): string {
  const total = data.model303.result + data.model130.estimate;
  if (total <= 0) return 'Este trimestre no hay importes a ingresar en la AEAT.';
  return `Este trimestre deberás ingresar ${fmt(data.model303.result)} € de IVA (303) ${data.model130.estimate > 0 ? `y ${fmt(data.model130.estimate)} € de IRPF (130)` : ''} — total ${fmt(total)} €.`;
}

function buildNextAction(data: TaxSummaryData): string {
  const now = new Date();
  const deadlineMonth = data.period.quarter * 3 + 1; // mes siguiente al fin del trimestre
  const deadlineYear = data.period.quarter === 4 ? data.period.year + 1 : data.period.year;
  const deadline = new Date(deadlineYear, deadlineMonth - 1, 20);
  const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / 86400000);

  if (daysLeft < 0)
    return 'El plazo de presentación ya ha pasado — consulta si puedes presentarlo fuera de plazo.';
  if (daysLeft <= 5)
    return `¡Urgente! Solo quedan ${daysLeft} días para presentar el 303${data.model130.estimate > 0 ? ' y el 130' : ''}. Ve a \`/informes/303\` ahora.`;
  if (daysLeft <= 15)
    return `Quedan ${daysLeft} días para el plazo. Prepara los datos y revisa el PDF desde \`/informes/303\`.`;
  return `Tienes ${daysLeft} días para presentar. Puedes revisar el PDF preformulario en \`/informes/303\` cuando quieras.`;
}

// ---------------------------------------------------------------------------
// System prompt para el tax explainer
// ---------------------------------------------------------------------------

function buildTaxExplainerSystem(): string {
  return `
Eres GainoraAI en modo **Explicador Fiscal**. Recibes los datos calculados del resumen fiscal de un autónomo español (Modelo 303 y 130) y debes explicarlos en lenguaje claro y preciso.

## Tu misión
Transformar números fiscales en comprensión real. Adriana (autónoma de 35 años, freelance de diseño) debe entender POR QUÉ su resultado es el que es, qué puede hacer y qué vigilar.

## Reglas clave
- Sé preciso con los artículos: LIVA Art. 25, RIRPF Art. 95.1, Art. 109.2, RD 1007/2023 (VeriFactu)
- No inventes cifras ni porcentajes que no estén en los datos
- Si el resultado es 0 o negativo, explica por qué es bueno (o qué lo causó)
- Oportunidades de optimización: solo si son reales con los datos dados
- Máximo 5 secciones, tono cálido pero profesional

## Formato de respuesta — JSON estricto
Devuelve SOLO este JSON, sin texto extra:
\`\`\`json
{
  "sections": [
    {
      "section": "303" | "130" | "deducibles" | "internacional" | "optimization",
      "title": "Título conciso de la sección, máx 70 chars",
      "body": "Explicación en español, 2-3 frases, usa **negrita** para cifras clave",
      "tone": "info" | "warning" | "success" | "action"
    }
  ],
  "keyTakeaway": "Mensaje de 1 frase — lo más importante a recordar de este trimestre",
  "nextAction": "Una sola acción concreta con ruta de app si aplica"
}
\`\`\`
`.trim();
}

function buildTaxExplainerPrompt(data: TaxSummaryData, tenantName: string): string {
  return `Explica este resumen fiscal del ${data.period.label} a ${tenantName}:

Criterio contable: ${data.criterion}
Ingresos del periodo: ${fmt(data.invoices.totalNet)} € (netos) / ${fmt(data.invoices.totalGross)} € (bruto)
IVA repercutido: ${fmt(data.invoices.totalVat)} €
Gastos deducibles netos: ${fmt(data.deductibleExpenses.totalNet)} €
IVA soportado (deducible): ${fmt(data.deductibleExpenses.totalVat)} €
Operaciones intracomunitarias: ${fmt(data.invoices.intraCommunity.base)} €
Exportaciones: ${fmt(data.invoices.exportNet)} €

MODELO 303:
- IVA repercutido: ${fmt(data.model303.vatRepercutido)} €
- IVA soportado: ${fmt(data.model303.vatSoportado)} €
- Compensación aplicada: ${fmt(data.model303.compensationApplied)} €
- Resultado casilla 71: ${fmt(data.model303.result)} € (${data.model303.status})
- Saldo para siguiente Q: ${fmt(data.model303.carryForwardCompensation)} €

MODELO 130:
- Beneficio neto acumulado año: ${fmt(data.model130.ytdProfit)} €
- Retenciones practicadas YTD: ${fmt(data.model130.ytdIrpfRetenido)} €
- Pagos anteriores 130: ${fmt(data.model130.previousPayments)} €
- Estimado a pagar: ${fmt(data.model130.estimate)} €
- ¿Puede estar exento? ${data.model130.mayBeExempt ? 'Sí (Art. 109.2 RIRPF)' : 'No'}
`;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmt(n: number): string {
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function extractJson<T>(text: string): T | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}
