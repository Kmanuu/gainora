// ============================================================================
// AssistantDrawer.tsx — Chat IA flotante con GainoraAI (Gemini Flash)
// ============================================================================

import { useState, useRef, useEffect, useMemo, type KeyboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Send, Sparkles, X, AlertTriangle, Bot, User as UserIcon, Zap } from 'lucide-react';
import { api } from '@/lib/api';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  isMock?: boolean;
}

interface RateLimit {
  remaining: number;
  limit: number;
  resetAt: string;
}

interface ChatResponse {
  text: string;
  isMock: boolean;
  model: string;
  rateLimit?: RateLimit;
}

interface AssistantStatus {
  configured: boolean;
  model: string;
  mockMode: boolean;
}

interface ContextualStarter {
  text: string;
  category: 'fiscal' | 'cashflow' | 'invoices' | 'clients' | 'general';
  urgent: boolean;
}

// Fallback hasta que lleguen del servidor
const FALLBACK_STARTERS: ContextualStarter[] = [
  { text: '¿Qué pagaré en el Modelo 303 este trimestre?', category: 'fiscal', urgent: false },
  { text: '¿Tengo cobros vencidos pendientes?', category: 'cashflow', urgent: false },
  { text: 'Explícame la diferencia entre devengo y caja', category: 'fiscal', urgent: false },
  { text: '¿Cuándo vence mi próxima obligación fiscal?', category: 'fiscal', urgent: false },
];

// Preguntas específicas por página actual
const PAGE_STARTERS: Record<string, ContextualStarter[]> = {
  '/facturas': [
    { text: '¿Cuántas facturas vencidas tengo este mes?', category: 'invoices', urgent: true },
    { text: '¿Cuánto IVA he cobrado este trimestre?', category: 'fiscal', urgent: false },
  ],
  '/cobros': [
    { text: '¿Cuánto me deben mis clientes en total?', category: 'cashflow', urgent: true },
    { text: '¿Hay pagos con más de 45 días de retraso?', category: 'cashflow', urgent: true },
  ],
  '/informes': [
    { text: 'Explícame mi Modelo 303 de este trimestre', category: 'fiscal', urgent: false },
    { text: '¿Cuánto debo de IRPF (Modelo 130)?', category: 'fiscal', urgent: false },
  ],
  '/proyectos': [
    { text: '¿Qué proyecto tiene mayor margen este año?', category: 'invoices', urgent: false },
    { text: '¿Algún proyecto está perdiendo dinero?', category: 'cashflow', urgent: true },
  ],
  '/clientes': [
    { text: '¿Qué cliente me genera más ingresos?', category: 'clients', urgent: false },
    { text: '¿Hay clientes cercanos al umbral del Modelo 347?', category: 'fiscal', urgent: true },
  ],
  '/horas': [
    { text: '¿Cuántas horas no facturadas llevo este mes?', category: 'invoices', urgent: true },
    { text: '¿Cuál es mi ratio de horas facturables?', category: 'cashflow', urgent: false },
  ],
  '/costes-fijos': [
    { text: '¿Qué costes fijos son deducibles al 100%?', category: 'fiscal', urgent: false },
    {
      text: '¿Qué porcentaje de mis ingresos va a gastos fijos?',
      category: 'cashflow',
      urgent: false,
    },
  ],
  '/costes-variables': [
    { text: '¿Hay gastos sin categorizar que debería deducir?', category: 'fiscal', urgent: true },
    {
      text: '¿Cómo afectan mis costes variables al Modelo 303?',
      category: 'fiscal',
      urgent: false,
    },
  ],
};

interface Props {
  open: boolean;
  onClose: () => void;
  initialQuestion?: string;
}

// Renderiza markdown ligero del asistente:
// **bold**, `código o /rutas`, - listas, saltos de línea
function MessageContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <span className="block space-y-1">
      {lines.map((line, li) => {
        const trimmed = line.trimStart();
        const isList = trimmed.startsWith('- ') || trimmed.startsWith('• ');

        // Tokenize inline: **bold** | `code/route` | plain text
        function renderInline(text: string): React.ReactNode[] {
          const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
          return tokens.map((tok, ti) => {
            if (tok.startsWith('**') && tok.endsWith('**')) {
              return (
                <strong key={ti} className="font-semibold text-[var(--color-text,#1D1D1F)]">
                  {tok.slice(2, -2)}
                </strong>
              );
            }
            if (tok.startsWith('`') && tok.endsWith('`')) {
              const inner = tok.slice(1, -1);
              const isRoute = inner.startsWith('/');
              return (
                <code
                  key={ti}
                  className={
                    isRoute
                      ? 'text-[12px] px-1 py-0.5 rounded bg-[rgba(10,132,255,0.12)] text-[var(--color-blue,#0A84FF)] font-mono'
                      : 'text-[12px] px-1 py-0.5 rounded bg-[rgba(0,0,0,0.07)] text-[var(--color-text,#1D1D1F)] font-mono'
                  }
                >
                  {inner}
                </code>
              );
            }
            return <span key={ti}>{tok}</span>;
          });
        }

        if (!trimmed) return <span key={li} className="block h-1" />;

        if (isList) {
          const body = trimmed.replace(/^[-•]\s+/, '');
          return (
            <span key={li} className="flex items-start gap-1.5">
              <span className="mt-[5px] w-1.5 h-1.5 rounded-full bg-[var(--color-text-tertiary,#86868B)] shrink-0" />
              <span className="flex-1 flex flex-wrap gap-x-0.5">{renderInline(body)}</span>
            </span>
          );
        }

        return (
          <span key={li} className="block flex flex-wrap gap-x-0.5">
            {renderInline(line)}
          </span>
        );
      })}
    </span>
  );
}

export default function AssistantDrawer({ open, onClose, initialQuestion }: Props) {
  const location = useLocation();
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content:
        'Hola, soy GainoraAI — tu asistente fiscal. Pregúntame sobre IVA, IRPF, facturas, cobros o cualquier cosa de la app. Estoy al tanto de tus datos en tiempo real.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [rateLimit, setRateLimit] = useState<RateLimit | null>(null);
  const [serverStarters, setServerStarters] = useState<ContextualStarter[]>([]);
  const sentInitialRef = useRef(false);

  const starters = useMemo(() => {
    const page = Object.entries(PAGE_STARTERS).find(([path]) => location.pathname.startsWith(path));
    const pageSpecific = page ? page[1] : [];
    const base = serverStarters.length > 0 ? serverStarters : FALLBACK_STARTERS;
    const merged = [
      ...pageSpecific,
      ...base.filter((s) => !pageSpecific.some((ps) => ps.text === s.text)),
    ];
    return merged.slice(0, 4);
  }, [serverStarters, location.pathname]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) {
      sentInitialRef.current = false;
      return;
    }
    api
      .get<AssistantStatus>('/v1/assistant/status')
      .then(setStatus)
      .catch(() => setStatus({ configured: false, model: 'mock', mockMode: true }));
    api
      .get<{ starters: ContextualStarter[] }>('/v1/assistant/starters')
      .then((r) => setServerStarters(r.starters))
      .catch(() => {});
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [open]);

  // Auto-send initialQuestion once when drawer opens with one
  useEffect(() => {
    if (!open || !initialQuestion || sentInitialRef.current) return;
    sentInitialRef.current = true;
    setTimeout(() => send(initialQuestion), 350);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialQuestion]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const newUser: ChatMsg = { role: 'user', content };
    const next = [...messages, newUser];
    setMessages(next);
    setInput('');
    setBusy(true);

    try {
      const res = await api.post<ChatResponse>('/v1/assistant/chat', {
        messages: next.map((m) => ({ role: m.role, content: m.content })),
      });
      setMessages([...next, { role: 'assistant', content: res.text, isMock: res.isMock }]);
      if (res.rateLimit) setRateLimit(res.rateLimit);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error de conexión';
      if (msg.includes('límite diario')) {
        setMessages([
          ...next,
          {
            role: 'assistant',
            content:
              'Has alcanzado el límite diario de consultas de tu plan. Puedes ampliar desde `/ajustes/plan`.',
          },
        ]);
      } else {
        setMessages([...next, { role: 'assistant', content: `❌ ${msg}` }]);
      }
    } finally {
      setBusy(false);
    }
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  if (!open) return null;

  const ratePct =
    rateLimit && rateLimit.limit > 0 ? (rateLimit.remaining / rateLimit.limit) * 100 : 100;
  const rateLow = rateLimit && rateLimit.remaining <= 2 && rateLimit.limit > 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-[2px]" onClick={onClose} />

      <div
        className="relative w-full sm:max-w-[440px] h-full bg-[var(--color-surface,#fff)] shadow-[0_20px_60px_rgba(0,0,0,0.20)] flex flex-col"
        style={{ animation: 'slideInRight 240ms cubic-bezier(0.25,0.46,0.45,0.94)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border,rgba(0,0,0,0.08))] bg-gradient-to-r from-[rgba(10,132,255,0.04)] to-[rgba(175,82,222,0.04)]">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-[10px] text-white inline-flex items-center justify-center shrink-0"
              style={{ background: 'linear-gradient(135deg,#0A84FF 0%,#AF52DE 100%)' }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[var(--color-text,#1D1D1F)] leading-none">
                GainoraAI
              </h2>
              <p className="text-[11px] text-[var(--color-text-tertiary,#86868B)] mt-0.5">
                {status?.mockMode ? '⚙️ Modo demo (sin API key)' : `Gemini Flash · activo`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-full text-[var(--color-text-secondary,#6E6E73)] hover:bg-[rgba(0,0,0,0.06)] inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mock warning */}
        {status?.mockMode && (
          <div className="mx-3 mt-3 p-3 rounded-[10px] bg-[rgba(255,159,10,0.08)] border border-[rgba(255,159,10,0.20)] flex gap-2 text-[12px] text-[var(--color-text-secondary,#6E6E73)]">
            <AlertTriangle className="w-4 h-4 text-[var(--color-orange,#FF9F0A)] shrink-0 mt-0.5" />
            <span>
              IA en modo demo. Para activar Gemini Flash real, añade{' '}
              <code className="text-[11px] bg-white px-1 rounded">GEMINI_API_KEY=…</code> en{' '}
              <code className="text-[11px] bg-white px-1 rounded">server/.env</code> y reinicia.
            </span>
          </div>
        )}

        {/* Rate limit low warning */}
        {rateLow && (
          <div className="mx-3 mt-2 px-3 py-2 rounded-[10px] bg-[rgba(255,159,10,0.07)] border border-[rgba(255,159,10,0.18)] flex items-center gap-2 text-[11.5px] text-[#875500]">
            <Zap className="w-3.5 h-3.5 text-[#FF9F0A] shrink-0" />
            <span>
              Solo te quedan {rateLimit!.remaining} consulta(s) hoy. Mejora tu plan en{' '}
              <code className="text-[10.5px] bg-white px-0.5 rounded">/ajustes/plan</code>.
            </span>
          </div>
        )}

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 ${
                  m.role === 'user'
                    ? 'bg-[var(--color-blue,#0A84FF)] text-white'
                    : 'bg-[rgba(175,82,222,0.10)] text-[#AF52DE]'
                }`}
              >
                {m.role === 'user' ? (
                  <UserIcon className="w-3.5 h-3.5" />
                ) : (
                  <Bot className="w-3.5 h-3.5" />
                )}
              </div>
              <div
                className={`max-w-[80%] rounded-[12px] px-3 py-2 text-[13.5px] leading-snug ${
                  m.role === 'user'
                    ? 'bg-[var(--color-blue,#0A84FF)] text-white'
                    : 'bg-[var(--color-surface-alt,#F5F5F7)] text-[var(--color-text,#1D1D1F)]'
                }`}
              >
                {m.role === 'assistant' ? <MessageContent content={m.content} /> : m.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex gap-2">
              <div className="w-7 h-7 rounded-full bg-[rgba(175,82,222,0.10)] text-[#AF52DE] inline-flex items-center justify-center">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="bg-[var(--color-surface-alt,#F5F5F7)] rounded-[12px] px-3 py-2 text-[13px] inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-tertiary,#86868B)] animate-pulse" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-tertiary,#86868B)] animate-pulse"
                  style={{ animationDelay: '0.2s' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-tertiary,#86868B)] animate-pulse"
                  style={{ animationDelay: '0.4s' }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Starters */}
        {messages.length <= 1 && !busy && (
          <div className="px-3 pb-2 flex flex-wrap gap-1.5">
            {starters.map((s) => (
              <button
                key={s.text}
                onClick={() => send(s.text)}
                className={`text-[11.5px] px-2.5 py-1 rounded-full transition-colors inline-flex items-center gap-1 ${
                  s.urgent
                    ? 'bg-[rgba(255,159,10,0.10)] hover:bg-[rgba(255,159,10,0.18)] text-[#875500] border border-[rgba(255,159,10,0.25)]'
                    : 'bg-[var(--color-surface-alt,#F5F5F7)] hover:bg-[var(--color-border,rgba(0,0,0,0.08))] text-[var(--color-text-secondary,#6E6E73)]'
                }`}
              >
                {s.urgent && <span className="w-1.5 h-1.5 rounded-full bg-[#FF9F0A] shrink-0" />}
                {s.text}
              </button>
            ))}
          </div>
        )}

        {/* Rate limit bar (sutil) */}
        {rateLimit && rateLimit.limit > 0 && (
          <div className="px-3 pb-1">
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[10px] text-[var(--color-text-tertiary)]">
                Consultas restantes hoy
              </span>
              <span className="text-[10px] text-[var(--color-text-tertiary)] tabular-nums">
                {rateLimit.remaining}/{rateLimit.limit}
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-[rgba(0,0,0,0.06)]">
              <div
                className="h-1 rounded-full transition-all"
                style={{
                  width: `${ratePct}%`,
                  background: rateLow ? '#FF9F0A' : '#30D158',
                }}
              />
            </div>
          </div>
        )}

        {/* Input */}
        <div className="border-t border-[var(--color-border,rgba(0,0,0,0.08))] p-3">
          <div className="flex items-end gap-2 bg-[var(--color-surface-alt,#F5F5F7)] rounded-[12px] p-2 border border-[var(--color-border,rgba(0,0,0,0.08))] focus-within:border-[var(--color-blue,#0A84FF)] focus-within:ring-[3px] focus-within:ring-[rgba(10,132,255,0.20)] transition-all">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              placeholder="Pregunta lo que quieras…"
              rows={1}
              className="flex-1 bg-transparent resize-none outline-none text-[13.5px] text-[var(--color-text,#1D1D1F)] placeholder:text-[var(--color-text-tertiary,#86868B)] max-h-[120px]"
              disabled={busy}
            />
            <button
              onClick={() => send(input)}
              disabled={busy || !input.trim()}
              className="w-9 h-9 rounded-[8px] text-white inline-flex items-center justify-center disabled:opacity-30 hover:opacity-90 transition-opacity"
              style={{ background: 'linear-gradient(135deg,#0A84FF 0%,#AF52DE 100%)' }}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[10.5px] text-[var(--color-text-tertiary,#86868B)] text-center mt-1.5">
            Enter para enviar · Shift+Enter línea nueva
          </p>
        </div>

        <style>{`
          @keyframes slideInRight {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }
        `}</style>
      </div>
    </div>
  );
}
