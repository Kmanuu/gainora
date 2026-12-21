// Crea la cuenta pública de demostración si todavía no existe.
// Se ejecuta en cada arranque del servidor (render.yaml); si la cuenta ya está, no hace nada.
// Es una cuenta de prueba con datos ficticios: el usuario y la contraseña se publican en el README.
import bcrypt from 'bcryptjs';
import { TenantPlan, Role } from '@prisma/client';
import prisma from '../src/lib/prisma.js';
import { seedDemo } from '../src/services/demoSeed.js';

const EMAIL = 'demo@gainora.app';
const PASSWORD = 'GainoraDemo2026';

async function main() {
  const existing = await prisma.user.findFirst({ where: { email: EMAIL } });
  if (existing) {
    console.log('[demo] La cuenta demo ya existe');
    return;
  }

  const tenant = await prisma.tenant.create({
    data: {
      name: 'Estudio Demo',
      slug: `estudio-demo-${Date.now().toString(36)}`,
      taxId: 'B12345673',
      plan: TenantPlan.GROWTH,
    },
  });

  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: EMAIL,
      passwordHash: await bcrypt.hash(PASSWORD, 10),
      fullName: 'Usuario Demo',
      role: Role.OWNER,
      hourlyCost: 40,
    },
  });

  const result = await seedDemo({ tenantId: tenant.id, userId: user.id });
  console.log('[demo] Cuenta demo creada con datos de ejemplo', JSON.stringify(result));
}

main()
  .catch((e) => {
    console.error('[demo] No se pudo crear la cuenta demo', e);
  })
  .finally(() => prisma.$disconnect());
