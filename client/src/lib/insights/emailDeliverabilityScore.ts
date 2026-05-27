// ============================================================================
// emailDeliverabilityScore.ts — Score deliverability email antes de enviarlo
// ============================================================================
// Detecta patrones que suelen marcar emails como SPAM antes de mandarlos.
// Modelo heurístico (no llama a proveedor externo). Útil para:
//   - Antes de mandar recordatorio cliente: avisar si el contenido tiene
//     palabras gatillo.
//   - Antes de configurar email transaccional: avisar de SPF/DKIM no
//     configurados.
//
// Score 0-100, 100 = perfectamente entregable, <60 = riesgo alto.
//
// Reglas:
//   - PALABRAS_SPAM_ES + EN — restan puntos.
//   - Subject en mayúsculas — resta.
//   - Subject corto/largo — resta.
//   - Más de 3 signos de exclamación — resta.
//   - Ratio links/texto alto — resta.
//   - Sender domain ≠ tracking domain — resta.
//   - SPF/DKIM/DMARC pasados → suma.
//   - Texto plano sólo (sin HTML) → suma.
//   - Imágenes sin alt → resta.
// ============================================================================

export interface EmailContent {
  subject: string;
  htmlBody: string;
  textBody: string;
  from: string;
  to: string;
  replyTo?: string;
}

export interface AuthChecks {
  spf?: 'PASS' | 'FAIL' | 'NEUTRAL' | 'NOT_CONFIGURED';
  dkim?: 'PASS' | 'FAIL' | 'NEUTRAL' | 'NOT_CONFIGURED';
  dmarc?: 'PASS' | 'FAIL' | 'NEUTRAL' | 'NOT_CONFIGURED';
}

export interface DeliverabilityResult {
  score: number;
  rating: 'EXCELLENT' | 'GOOD' | 'WARNING' | 'POOR';
  /** Issues encontrados con peso (puntos restados o sumados). */
  factors: Array<{ label: string; delta: number }>;
  /** Sugerencias accionables. */
  suggestions: string[];
}

// ---- diccionarios -----------------------------------------------------------

const SPAM_WORDS_ES = [
  'gratis',
  'oferta limitada',
  'urgente',
  'gana dinero',
  'haz clic aquí',
  '100% garantizado',
  'sin compromiso',
  'reclama tu premio',
  'felicidades has ganado',
  'descuento exclusivo',
  'ahorra hasta',
  'oportunidad única',
];

const SPAM_WORDS_EN = [
  'free',
  'click here',
  'limited time',
  'act now',
  'congratulations',
  'winner',
  'guaranteed',
  'risk-free',
  'no obligation',
  'instant',
  'this is not spam',
  'best price',
];

// ---- helpers --------------------------------------------------------------

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function countLinks(html: string): number {
  const matches = html.match(/<a\b[^>]*href=/gi);
  return matches?.length ?? 0;
}

function countImagesWithoutAlt(html: string): number {
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  return imgs.filter((tag) => !/alt\s*=/i.test(tag)).length;
}

function getDomain(email: string): string {
  const at = email.lastIndexOf('@');
  return at >= 0 ? email.slice(at + 1).toLowerCase() : '';
}

// ---- reglas ---------------------------------------------------------------

function spamWordsFactor(content: EmailContent): Array<{ label: string; delta: number }> {
  const factors: Array<{ label: string; delta: number }> = [];
  const corpus = normalize(`${content.subject} ${content.textBody}`);
  const all = [...SPAM_WORDS_ES, ...SPAM_WORDS_EN];
  const found = all.filter((word) => corpus.includes(normalize(word)));
  if (found.length > 0) {
    factors.push({
      label: `${found.length} palabra(s) habituales en SPAM: "${found.slice(0, 3).join('", "')}"${found.length > 3 ? '…' : ''}`,
      delta: -Math.min(20, found.length * 5),
    });
  }
  return factors;
}

function subjectFactor(subject: string): Array<{ label: string; delta: number }> {
  const factors: Array<{ label: string; delta: number }> = [];
  if (subject.length < 10) {
    factors.push({ label: 'Subject muy corto (<10 caracteres)', delta: -5 });
  }
  if (subject.length > 100) {
    factors.push({ label: 'Subject demasiado largo (>100 caracteres)', delta: -5 });
  }
  // Mayúsculas: >60% del subject en mayúscula
  const letters = subject.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
  if (letters.length > 0) {
    const upper = letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length;
    if (upper / letters.length > 0.6) {
      factors.push({ label: 'Subject mayormente en MAYÚSCULAS', delta: -10 });
    }
  }
  const bangs = (subject.match(/!/g) ?? []).length;
  if (bangs >= 3) {
    factors.push({ label: `Demasiados signos de exclamación (${bangs})`, delta: -7 });
  }
  return factors;
}

function bodyFactor(content: EmailContent): Array<{ label: string; delta: number }> {
  const factors: Array<{ label: string; delta: number }> = [];
  const textLen = content.textBody.length;
  const links = countLinks(content.htmlBody);
  if (textLen > 0 && links > 0) {
    const ratio = links / Math.max(1, textLen / 200); // 1 link cada 200 chars es ok
    if (ratio > 3) {
      factors.push({
        label: `Ratio links/texto alto (${links} links en ${textLen} chars)`,
        delta: -10,
      });
    }
  }
  const noAltImgs = countImagesWithoutAlt(content.htmlBody);
  if (noAltImgs > 0) {
    factors.push({
      label: `${noAltImgs} imagen(es) sin atributo alt`,
      delta: -3 * Math.min(noAltImgs, 4),
    });
  }
  // Sin texto plano = riesgo
  if (content.htmlBody.length > 100 && content.textBody.trim().length === 0) {
    factors.push({
      label: 'Email sólo HTML, sin versión texto plano',
      delta: -8,
    });
  }
  return factors;
}

function authFactor(
  checks: AuthChecks | undefined,
  from: string,
  replyTo?: string,
): Array<{
  label: string;
  delta: number;
}> {
  const factors: Array<{ label: string; delta: number }> = [];
  const fromDomain = getDomain(from);
  const replyToDomain = replyTo ? getDomain(replyTo) : fromDomain;
  if (fromDomain && replyToDomain && fromDomain !== replyToDomain) {
    factors.push({
      label: `From (${fromDomain}) y Reply-To (${replyToDomain}) usan dominios distintos`,
      delta: -8,
    });
  }
  if (checks?.spf === 'PASS') factors.push({ label: 'SPF PASS ✓', delta: 8 });
  if (checks?.spf === 'FAIL')
    factors.push({ label: 'SPF FAIL — origen no autorizado', delta: -20 });
  if (checks?.spf === 'NOT_CONFIGURED') factors.push({ label: 'SPF no configurado', delta: -10 });

  if (checks?.dkim === 'PASS') factors.push({ label: 'DKIM PASS ✓', delta: 8 });
  if (checks?.dkim === 'FAIL') factors.push({ label: 'DKIM FAIL — firma rota', delta: -20 });
  if (checks?.dkim === 'NOT_CONFIGURED') factors.push({ label: 'DKIM no configurado', delta: -10 });

  if (checks?.dmarc === 'PASS') factors.push({ label: 'DMARC PASS ✓', delta: 6 });
  if (checks?.dmarc === 'FAIL') factors.push({ label: 'DMARC FAIL', delta: -10 });
  if (checks?.dmarc === 'NOT_CONFIGURED')
    factors.push({ label: 'DMARC no configurado', delta: -5 });

  return factors;
}

// ---- API ------------------------------------------------------------------

export function scoreEmailDeliverability(
  content: EmailContent,
  authChecks?: AuthChecks,
): DeliverabilityResult {
  const factors: Array<{ label: string; delta: number }> = [];
  factors.push(...spamWordsFactor(content));
  factors.push(...subjectFactor(content.subject));
  factors.push(...bodyFactor(content));
  factors.push(...authFactor(authChecks, content.from, content.replyTo));

  // Base 80 (no 100 — siempre puede ser mejor con auth bien)
  const base = 80;
  const score = Math.max(0, Math.min(100, base + factors.reduce((acc, f) => acc + f.delta, 0)));

  let rating: DeliverabilityResult['rating'];
  if (score >= 90) rating = 'EXCELLENT';
  else if (score >= 75) rating = 'GOOD';
  else if (score >= 60) rating = 'WARNING';
  else rating = 'POOR';

  const suggestions: string[] = [];
  if (factors.some((f) => f.label.includes('SPAM'))) {
    suggestions.push(
      'Revisa palabras gatillo y reformula. Evita "gratis", "haz clic aquí", "urgente".',
    );
  }
  if (factors.some((f) => f.label.includes('MAYÚSCULAS'))) {
    suggestions.push('No escribas el subject en mayúsculas — es la primera señal de SPAM.');
  }
  if (factors.some((f) => f.label.includes('SPF no configurado'))) {
    suggestions.push('Configura un registro SPF en tu DNS antes de enviar transaccionales.');
  }
  if (factors.some((f) => f.label.includes('DKIM no configurado'))) {
    suggestions.push('Configura DKIM — sin firma DKIM, Gmail/Outlook penalizan severamente.');
  }
  if (factors.some((f) => f.label.includes('sólo HTML'))) {
    suggestions.push('Añade versión texto plano (multipart/alternative).');
  }
  if (factors.some((f) => f.label.includes('alt'))) {
    suggestions.push('Añade alt a todas las imágenes (accesibilidad + deliverability).');
  }

  return { score, rating, factors, suggestions };
}
