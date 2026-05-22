// ============================================================================
// AssistantPanel.tsx — Chat flotante con el asistente IA (A1.8)
// ============================================================================
// Diego: "esto VENDE DEMOS". Botón flotante abajo a la derecha (a la izquierda
// del HelpButton) que abre un panel lateral con conversación. Sin tool-use
// todavía — solo respuestas conversacionales. El usuario hace una pregunta,
// el backend la enriquece con el contexto del tenant, Gemini Flash responde.
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, Loader2, Bot, User as UserIcon, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AskResponse {
  success: boolean;
  answer: string;
  configured: boolean;
}

const INTRO_MESSAGE: Message = {
  role: 'assistant',
  content:
    'Hola. Soy Gainora, tu asistente fiscal. Puedo ayudarte con dudas sobre el 303, 130, plazos AEAT, deducciones, recargo de equivalencia y similares. Pregúntame en castellano normal.',
};

export default function AssistantPanel() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([INTRO_MESSAGE]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // El asistente requiere estar dentro de un tenant. SUPERADMIN no tiene
  // tenantId y otros datos — preferimos no exponerlo a esos roles para
  // evitar contextos vacíos. EMPLOYEE/VIEWER sí pueden preguntar.
  // Se evalúa tras los hooks para no romper Rules of Hooks de React.
  if (!user || user.role === 'SUPERADMIN') return null;

  async function handleSubmit() {
    const question = input.trim();
    if (!question || busy) return;
    setInput('');
    setError(null);
    const nextMessages: Message[] = [...messages, { role: 'user', content: question }];
    setMessages(nextMessages);
    setBusy(true);

    // El historial enviado al backend NO incluye el mensaje intro (siempre
    // el mismo) ni la pregunta nueva. El backend la añade al final.
    const historyForApi = nextMessages.slice(1, -1);

    try {
      const r = await api.post<AskResponse>('/v1/ai/ask', {
        question,
        history: historyForApi,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: r.answer }]);
      if (!r.configured) {
        setError('Asistente no configurado en este servidor. Pídeselo al administrador.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'No se pudo contactar con el asistente';
      setError(msg);
      // Mostramos también el error como mensaje del asistente para que el
      // usuario no pierda el hilo conversacional al recuperarse.
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            'No he podido responder ahora mismo. Inténtalo de nuevo en unos segundos. Si persiste, abre Ajustes para verificar la configuración.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  function handleClear() {
    setMessages([INTRO_MESSAGE]);
    setError(null);
  }

  return (
    <>
      {/* Botón flotante */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Cerrar asistente' : 'Abrir asistente IA'}
        aria-expanded={open}
        data-testid="assistant-fab"
        className="fixed bottom-[80px] right-4 lg:bottom-6 lg:right-[80px] z-40 inline-flex items-center justify-center w-12 h-12 rounded-full shadow-lg transition-all duration-200 hover:scale-105"
        style={{
          background: 'linear-gradient(135deg, #0A84FF 0%, #5E5CE6 100%)',
          color: 'white',
          boxShadow: '0 4px 16px rgba(10,132,255,0.30)',
        }}
      >
        {open ? (
          <X className="w-5 h-5" strokeWidth={2.2} />
        ) : (
          <Sparkles className="w-5 h-5" strokeWidth={2.2} />
        )}
      </button>

      {/* Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Asistente Gainora"
          className="fixed bottom-[148px] right-4 lg:bottom-[80px] lg:right-[80px] z-40 w-[calc(100vw-32px)] sm:w-[400px] max-w-[440px] h-[520px] flex flex-col rounded-[20px] overflow-hidden animate-fade-up"
          style={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border-medium)',
            boxShadow: '0 12px 40px rgba(0,0,0,0.18), 0 0 0 1px rgba(10,132,255,0.06) inset',
          }}
        >
          {/* Header */}
          <header className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
            <div className="flex items-center gap-2.5">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{
                  background: 'linear-gradient(135deg, #0A84FF 0%, #5E5CE6 100%)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5 text-white" strokeWidth={2.4} />
              </div>
              <div>
                <p className="text-[14px] font-semibold text-[var(--color-text)] leading-tight">
                  Gainora — asistente
                </p>
                <p className="text-[10.5px] text-[var(--color-text-tertiary)] leading-tight">
                  Beta · No presenta declaraciones
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="text-[11.5px] font-medium text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)] px-2 py-1 rounded-[6px]"
            >
              Limpiar
            </button>
          </header>

          {/* Mensajes */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[var(--color-bg)]"
          >
            {messages.map((m, i) => (
              <MessageBubble key={i} role={m.role} content={m.content} />
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-[12.5px] text-[var(--color-text-tertiary)]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2.2} />
                Pensando…
              </div>
            )}
            {error && (
              <div
                className="flex items-start gap-2 text-[11.5px] text-[var(--color-orange)] px-2 py-1.5 rounded-[8px]"
                style={{ background: 'var(--color-orange-subtle)' }}
              >
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" strokeWidth={2.2} />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="border-t border-[var(--color-border)] p-3">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Pregunta sobre fiscalidad, facturación, plazos…"
                rows={1}
                className="flex-1 px-3 py-2 text-[13px] text-[var(--color-text)] rounded-[10px] border border-[var(--color-border-medium)] focus:border-[var(--color-blue)] focus:outline-none focus:ring-2 focus:ring-[rgba(10,132,255,0.15)] bg-[var(--color-bg)] resize-none max-h-[120px] disabled:opacity-40"
                disabled={busy}
                aria-label="Escribe tu pregunta"
              />
              <button
                type="button"
                onClick={handleSubmit}
                disabled={busy || !input.trim()}
                aria-label="Enviar pregunta"
                className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-[10px] disabled:opacity-40 transition-colors"
                style={{
                  background: input.trim() && !busy ? 'var(--color-blue)' : 'var(--color-border)',
                  color: input.trim() && !busy ? 'white' : 'var(--color-text-tertiary)',
                }}
              >
                <Send className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
            <p className="text-[10px] text-[var(--color-text-tertiary)] mt-2 leading-tight">
              Las respuestas son orientativas. Verifica antes de presentar a la AEAT.
            </p>
          </div>
        </div>
      )}
    </>
  );
}

function MessageBubble({ role, content }: { role: 'user' | 'assistant'; content: string }) {
  const isUser = role === 'user';
  return (
    <div className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center"
        style={{
          background: isUser
            ? 'var(--color-blue-subtle)'
            : 'linear-gradient(135deg, #0A84FF 0%, #5E5CE6 100%)',
          color: isUser ? 'var(--color-blue)' : 'white',
        }}
      >
        {isUser ? (
          <UserIcon className="w-3 h-3" strokeWidth={2.2} />
        ) : (
          <Bot className="w-3 h-3" strokeWidth={2.2} />
        )}
      </div>
      <div
        className={`max-w-[80%] px-3 py-2 rounded-[12px] text-[13px] leading-relaxed whitespace-pre-wrap ${
          isUser
            ? 'bg-[var(--color-blue-subtle)] text-[var(--color-text)]'
            : 'bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)]'
        }`}
      >
        {content}
      </div>
    </div>
  );
}
