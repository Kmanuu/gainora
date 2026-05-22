// ============================================================================
// AsesorPage.tsx — Panel del modo asesor B2B2C
// ============================================================================
// Sólo accesible si user.role === 'ASESOR'. Lista tenants accesibles (clientes
// del asesor), permite invitar nuevos clientes vía link copiable.
//
// Pendiente próxima iteración:
//   - Switcher de tenant activo en el header del AppLayout (cambiar contexto
//     sin re-login).
//   - Email automático de invitación.
//   - KPIs por cliente en la lista (ingresos del trimestre, etc.).
// ============================================================================

import { useEffect, useState, useCallback } from 'react';
import {
  Users,
  Plus,
  Loader2,
  AlertCircle,
  Mail,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';

interface AccessibleClient {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  acceptedAt: string | null;
  isPending: boolean;
  permissions: string[];
}

interface InviteResponse {
  success: boolean;
  acceptUrl: string;
  expiresAt: string;
  message: string;
}

export default function AsesorPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [clients, setClients] = useState<AccessibleClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviting, setInviting] = useState(false);
  const [generatedInvite, setGeneratedInvite] = useState<InviteResponse | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ clients: AccessibleClient[] }>('/v1/asesor/clients');
      setClients(res.clients);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'No se pudieron cargar los clientes';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'ASESOR') void load();
  }, [user?.role, load]);

  if (user && user.role !== 'ASESOR') {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-12 max-w-[640px] mx-auto text-center">
        <AlertCircle className="w-10 h-10 mx-auto text-[var(--color-orange)]" strokeWidth={1.5} />
        <h1 className="text-[20px] font-semibold mt-4 text-[var(--color-text)]">
          Esta sección es sólo para asesorías
        </h1>
        <p className="text-[14px] text-[var(--color-text-secondary)] mt-2 leading-relaxed">
          El modo asesor permite gestionar varios clientes desde una sola cuenta de Gainora. Si eres
          una asesoría fiscal, contacta con nosotros para activar tu cuenta como ASESOR.
        </p>
      </div>
    );
  }

  async function handleInvite() {
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast('error', 'Email del cliente inválido');
      return;
    }
    setInviting(true);
    try {
      const res = await api.post<InviteResponse>('/v1/asesor/invitations', {
        invitedEmail: email,
        inviteMessage: inviteMessage.trim() || undefined,
      });
      setGeneratedInvite(res);
      toast('success', 'Invitación creada. Copia la URL y mándasela al cliente.');
      // Refrescar la lista en background (el cliente aparecerá como
      // pending si el backend ya lo crea, o tras aceptar).
      void load();
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : 'No se pudo crear la invitación');
    } finally {
      setInviting(false);
    }
  }

  function handleCopyUrl() {
    if (!generatedInvite) return;
    navigator.clipboard
      .writeText(generatedInvite.acceptUrl)
      .then(() => {
        setCopiedUrl(true);
        toast('success', 'URL copiada al portapapeles');
        setTimeout(() => setCopiedUrl(false), 2500);
      })
      .catch(() => toast('error', 'No pudimos copiar — selecciona el texto a mano'));
  }

  function resetInviteModal() {
    setInviteOpen(false);
    setInviteEmail('');
    setInviteMessage('');
    setGeneratedInvite(null);
    setCopiedUrl(false);
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1080px] mx-auto">
      <header className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[11px] bg-[var(--color-blue-subtle)] text-[var(--color-blue)] flex items-center justify-center">
            <Users className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div>
            <h1 className="text-[24px] font-semibold text-[var(--color-text)] tracking-[-0.02em]">
              Mis clientes
            </h1>
            <p className="text-[13px] text-[var(--color-text-secondary)]">
              Modo asesor — gestiona varias cuentas desde una sola sesión
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" strokeWidth={2.5} />}
          onClick={() => setInviteOpen(true)}
        >
          Invitar cliente
        </Button>
      </header>

      {loading ? (
        <Card padding="lg">
          <div className="skeleton h-32 rounded-[12px]" />
        </Card>
      ) : error ? (
        <Card padding="lg" className="text-center py-8">
          <AlertCircle className="w-8 h-8 mx-auto text-[var(--color-red)] mb-3" strokeWidth={1.5} />
          <p className="text-[14px] text-[var(--color-text)]">{error}</p>
        </Card>
      ) : clients.length === 0 ? (
        <Card padding="lg" className="text-center py-10">
          <Users
            className="w-10 h-10 mx-auto text-[var(--color-text-tertiary)] mb-3"
            strokeWidth={1.5}
          />
          <p className="text-[15px] font-semibold text-[var(--color-text)]">
            Aún no tienes clientes
          </p>
          <p className="text-[13px] text-[var(--color-text-secondary)] mt-2 max-w-[440px] mx-auto leading-relaxed">
            Cuando invites a un cliente y acepte, aparecerá aquí. Podrás cambiar al contexto de
            cualquiera con un click.
          </p>
          <Button variant="primary" onClick={() => setInviteOpen(true)} className="mt-4">
            <Plus className="w-4 h-4 mr-1.5" /> Invitar mi primer cliente
          </Button>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-[var(--color-border)]">
            {clients.map((c) => (
              <ClientRow key={c.tenantId} client={c} />
            ))}
          </div>
        </Card>
      )}

      <Modal
        open={inviteOpen}
        onClose={resetInviteModal}
        title={generatedInvite ? 'Invitación creada' : 'Invitar a un cliente'}
        subtitle={
          generatedInvite
            ? 'Copia esta URL y mándasela a tu cliente'
            : 'Tu cliente recibirá un enlace para autorizar tu acceso a su cuenta'
        }
      >
        {generatedInvite ? (
          <div className="space-y-4">
            <div className="px-4 py-3 rounded-[12px] border border-[var(--color-border-medium)] bg-[var(--color-surface)]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--color-text-tertiary)] mb-1.5">
                URL de aceptación
              </p>
              <p className="text-[12.5px] font-mono break-all text-[var(--color-text)] leading-relaxed">
                {generatedInvite.acceptUrl}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[11.5px] text-[var(--color-text-tertiary)]">
                Caduca el {new Date(generatedInvite.expiresAt).toLocaleString('es-ES')} (7 días).
              </p>
              <Button variant="primary" onClick={handleCopyUrl}>
                {copiedUrl ? (
                  <>
                    <Check className="w-4 h-4 mr-1.5" strokeWidth={2.2} /> Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-1.5" strokeWidth={2.2} /> Copiar URL
                  </>
                )}
              </Button>
            </div>
            <p className="text-[12px] text-[var(--color-text-secondary)] leading-relaxed">
              <strong>Nota:</strong> en la próxima iteración enviaremos el email automáticamente.
              Mientras tanto, copia la URL y mándasela tú por el medio que prefieras (email,
              WhatsApp, Telegram).
            </p>
            <Button variant="secondary" onClick={resetInviteModal} fullWidth>
              Hecho
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Input
              label="Email del cliente *"
              type="email"
              placeholder="cliente@ejemplo.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
            <div>
              <label className="block text-[12px] font-semibold text-[var(--color-text-secondary)] mb-2">
                Mensaje opcional (le saldrá al aceptar)
              </label>
              <textarea
                className="w-full px-3 py-2 text-[13px] rounded-[10px] border border-[var(--color-border-medium)] bg-[var(--color-surface)] focus:border-[var(--color-blue)] focus:outline-none focus:ring-2 focus:ring-[rgba(10,132,255,0.15)] min-h-[80px]"
                placeholder="Hola María, te aviso para que me des acceso a tus facturas y poderte llevar el trimestre desde Gainora."
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
                maxLength={500}
              />
              <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1">
                {inviteMessage.length}/500 caracteres
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={resetInviteModal}>
                Cancelar
              </Button>
              <Button variant="primary" loading={inviting} onClick={handleInvite}>
                {inviting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                ) : (
                  <Mail className="w-4 h-4 mr-1.5" />
                )}
                Generar invitación
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ClientRow({ client }: { client: AccessibleClient }) {
  return (
    <div className="px-4 py-3 flex items-center gap-3">
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
        style={{
          background: client.isPending ? 'var(--color-orange-subtle)' : 'var(--color-green-subtle)',
          color: client.isPending ? 'var(--color-orange)' : 'var(--color-green)',
        }}
      >
        {client.isPending ? (
          <Clock className="w-4 h-4" strokeWidth={2.2} />
        ) : (
          <CheckCircle2 className="w-4 h-4" strokeWidth={2.2} />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold text-[var(--color-text)] truncate">
          {client.tenantName}
        </p>
        <p className="text-[11.5px] text-[var(--color-text-tertiary)] truncate">
          {client.isPending
            ? 'Esperando aceptación del cliente'
            : `Acceso desde ${client.acceptedAt ? new Date(client.acceptedAt).toLocaleDateString('es-ES') : ''}`}
        </p>
      </div>
      {!client.isPending && (
        <a
          href={`/dashboard?tenant=${client.tenantId}`}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[12px] font-semibold text-[var(--color-blue)] hover:bg-[var(--color-blue-subtle)]"
        >
          Ver <ExternalLink className="w-3 h-3" strokeWidth={2.2} />
        </a>
      )}
    </div>
  );
}
