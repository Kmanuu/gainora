// ============================================================================
// ForgotPasswordPage.tsx — Recuperación de contraseña por email
// ============================================================================
// POST /api/auth/forgot-password siempre devuelve 200 (no leak). Por eso el
// mensaje de éxito es genérico: "Si ese email está registrado, te hemos
// enviado un enlace". Esto no le dice al usuario si su email existe.
// ============================================================================

import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { GainoraMark } from '@/components/brand/GainoraLogo';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { api, ApiError } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim()) {
      setError('Introduce tu email.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError('Demasiados intentos. Prueba dentro de un rato.');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Error inesperado. Inténtalo de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#050A14] px-4 py-12 relative overflow-hidden font-['Inter',sans-serif]">
      <div className="fixed inset-0 pointer-events-none" aria-hidden>
        <div
          className="absolute -top-40 -right-40 w-[620px] h-[620px] rounded-full opacity-30 blur-[100px]"
          style={{ background: 'radial-gradient(circle, #00D4FF 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-40 -left-40 w-[520px] h-[520px] rounded-full opacity-20 blur-[100px]"
          style={{ background: 'radial-gradient(circle, #0066FF 0%, transparent 70%)' }}
        />
      </div>

      <Link
        to="/login"
        className="absolute top-6 left-6 flex items-center gap-2 px-4 py-2 rounded-full text-[13px] text-[#9CA3AF] hover:text-white hover:bg-white/5 transition-all z-10"
      >
        <ArrowLeft className="w-4 h-4" strokeWidth={2} />
        Volver al inicio de sesión
      </Link>

      <div className="relative w-full max-w-[420px] animate-fade-up">
        <div
          className="rounded-[28px] border border-white/10 backdrop-blur-[32px] overflow-hidden"
          style={{
            background: 'rgba(6, 11, 22, 0.85)',
            boxShadow: '0 24px 80px rgba(0, 0, 0, 0.5), 0 0 1px rgba(255, 255, 255, 0.15)',
          }}
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-transparent via-[#00D4FF] to-transparent opacity-50" />

          <div className="px-10 pt-10 pb-10">
            <div className="flex flex-col items-center mb-8">
              <GainoraMark size={64} />
              <h1 className="text-[26px] font-black text-white leading-tight tracking-[-0.03em] mt-4">
                Recupera el acceso
              </h1>
              <p className="text-[14px] text-[#6B7280] mt-2 font-medium text-center">
                Te enviamos un enlace para crear una contraseña nueva.
              </p>
            </div>

            {sent ? (
              <div className="space-y-4">
                <div className="rounded-[14px] bg-[#00D4FF]/10 border border-[#00D4FF]/20 px-5 py-4 text-[14px] text-[#A5F3FC]">
                  Si <strong>{email.trim()}</strong> está registrado, te hemos enviado un email con
                  instrucciones. El enlace caduca en 30 minutos.
                </div>
                <Link
                  to="/login"
                  className="block text-center text-[13.5px] text-[#9CA3AF] hover:text-white"
                >
                  Volver al inicio de sesión
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <Input
                  label="Correo electrónico"
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  autoComplete="email"
                  autoFocus
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/20"
                />
                {error && (
                  <div
                    className="flex items-center gap-3 px-4 py-3 rounded-[12px] bg-red-500/10 border border-red-500/20"
                    role="alert"
                  >
                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <p className="text-[13.5px] text-red-400 font-medium">{error}</p>
                  </div>
                )}
                <Button type="submit" size="lg" loading={loading} fullWidth>
                  Enviar enlace
                </Button>
                <p className="text-center text-[13px] text-[#6B7280] pt-2">
                  ¿Recordaste tu contraseña?{' '}
                  <Link to="/login" className="text-[#00D4FF] hover:underline">
                    Inicia sesión
                  </Link>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
