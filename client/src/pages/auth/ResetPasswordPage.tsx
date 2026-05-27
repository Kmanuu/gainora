// ============================================================================
// ResetPasswordPage.tsx — Establecer nueva contraseña con token del email
// ============================================================================
// Lee `?token=...` de la URL. POST /api/auth/reset-password con token+password.
// Si éxito → redirige a /login con toast. Errores del backend (token caducado,
// usado, débil) se muestran inline.
// ============================================================================

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { GainoraMark } from '@/components/brand/GainoraLogo';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const token = params.get('token') ?? '';

  useEffect(() => {
    if (!token) {
      setError(
        'Enlace incompleto — falta el token. Solicita uno nuevo desde "olvidé mi contraseña".',
      );
    }
  }, [token]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      toast('success', 'Contraseña cambiada. Ya puedes iniciar sesión.');
      navigate('/login');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('No se pudo cambiar la contraseña. Inténtalo de nuevo.');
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
                Nueva contraseña
              </h1>
              <p className="text-[14px] text-[#6B7280] mt-2 font-medium text-center">
                Elige una contraseña de al menos 8 caracteres.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Input
                label="Nueva contraseña"
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="new-password"
                autoFocus
                className="bg-white/5 border-white/10 text-white placeholder:text-white/20"
                icon={
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    tabIndex={-1}
                    className="flex items-center text-[#4B5563] hover:text-white"
                    aria-label={showPass ? 'Ocultar' : 'Mostrar'}
                  >
                    {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
              />
              <Input
                label="Confirmar contraseña"
                type={showPass ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="new-password"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/20"
              />
              {error && (
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-[12px] bg-red-500/10 border border-red-500/20"
                  role="alert"
                >
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse flex-shrink-0" />
                  <p className="text-[13.5px] text-red-400 font-medium">{error}</p>
                </div>
              )}
              <Button type="submit" size="lg" loading={loading} fullWidth disabled={!token}>
                Cambiar contraseña
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
