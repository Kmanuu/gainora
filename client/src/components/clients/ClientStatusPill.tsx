// ============================================================================
// ClientStatusPill.tsx — Pill que clasifica al cliente (lite)
// ============================================================================
// NO usa health score (requeriría endpoint nuevo con facturas/pagos).
// Sólo usa contratos + antigüedad ya disponibles en el objeto Client.
//
// Estados:
//   - NUEVO       : creado hace <=30 días
//   - ACTIVO      : tiene >=1 contrato
//   - PROSPECT    : sin contrato y sin actividad
// ============================================================================

interface Props {
  contractCount: number;
  createdAt?: string | Date;
  className?: string;
}

type ClientStatus = 'NUEVO' | 'ACTIVO' | 'PROSPECT';

function pickStatus(contractCount: number, createdAt?: string | Date): ClientStatus {
  if (contractCount > 0) return 'ACTIVO';
  if (createdAt) {
    const d = typeof createdAt === 'string' ? new Date(createdAt) : createdAt;
    const ageDays = (Date.now() - d.getTime()) / 86_400_000;
    if (ageDays <= 30) return 'NUEVO';
  }
  return 'PROSPECT';
}

const TONES: Record<ClientStatus, { bg: string; text: string }> = {
  NUEVO: { bg: 'rgba(175,82,222,0.10)', text: '#AF52DE' },
  ACTIVO: { bg: 'rgba(48,209,88,0.10)', text: '#22A847' },
  PROSPECT: { bg: 'rgba(255,159,10,0.10)', text: '#C26B00' },
};

export default function ClientStatusPill({ contractCount, createdAt, className }: Props) {
  const status = pickStatus(contractCount, createdAt);
  const tone = TONES[status];
  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '10.5px',
        fontWeight: 700,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        background: tone.bg,
        color: tone.text,
        lineHeight: '1.3',
      }}
    >
      {status}
    </span>
  );
}
