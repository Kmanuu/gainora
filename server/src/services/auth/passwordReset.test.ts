import type { PasswordResetToken, User } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResetError, consumeResetToken, hashToken, requestPasswordReset } from './passwordReset';

// ─── Fake Prisma minimal ─────────────────────────────────────────────────

class FakePrisma {
  users: User[] = [];
  tokens: PasswordResetToken[] = [];

  user = {
    findFirst: async ({ where }: { where: { email: string; isActive: boolean } }) =>
      this.users.find((u) => u.email === where.email && u.isActive) ?? null,
    update: async ({ where, data }: { where: { id: string }; data: Partial<User> }) => {
      const u = this.users.find((x) => x.id === where.id);
      if (!u) throw new Error('not found');
      Object.assign(u, data);
      return u;
    },
  };

  passwordResetToken = {
    create: async ({
      data,
    }: {
      data: Partial<PasswordResetToken> & { userId: string; tokenHash: string; expiresAt: Date };
    }) => {
      const row: PasswordResetToken = {
        id: `tok_${this.tokens.length + 1}`,
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        usedAt: null,
        createdAt: new Date(),
      };
      this.tokens.push(row);
      return row;
    },
    findUnique: async ({ where }: { where: { tokenHash: string } }) =>
      this.tokens.find((t) => t.tokenHash === where.tokenHash) ?? null,
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<PasswordResetToken>;
    }) => {
      const t = this.tokens.find((x) => x.id === where.id);
      if (!t) throw new Error('not found');
      Object.assign(t, data);
      return t;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { userId: string; usedAt: null; id: { not: string } };
      data: Partial<PasswordResetToken>;
    }) => {
      let count = 0;
      for (const t of this.tokens) {
        if (t.userId === where.userId && t.usedAt === null && t.id !== where.id.not) {
          Object.assign(t, data);
          count++;
        }
      }
      return { count };
    },
  };

  $transaction = async (ops: Promise<unknown>[]) => Promise.all(ops);
}

function mkUser(p: Partial<User> = {}): User {
  return {
    id: p.id ?? 'u1',
    tenantId: p.tenantId ?? 't1',
    email: p.email ?? 'ceo@acme.com',
    passwordHash: p.passwordHash ?? '$old',
    fullName: p.fullName ?? 'Acme CEO',
    role: 'OWNER',
    hourlyCost: null,
    isActive: p.isActive ?? true,
    createdAt: new Date(),
  } as User;
}

function makeDeps() {
  const prisma = new FakePrisma();
  const emails: Array<{ to: string; resetUrl: string }> = [];
  const sendResetEmail = vi.fn(
    async (args: { to: string; fullName: string; resetUrl: string; expiryMinutes: number }) => {
      emails.push({ to: args.to, resetUrl: args.resetUrl });
    },
  );
  return { prisma, emails, sendResetEmail };
}

function asDeps(prisma: FakePrisma) {
  return prisma as unknown as import('@prisma/client').PrismaClient;
}

// ─── Tests ───────────────────────────────────────────────────────────────

describe('hashToken', () => {
  it('produce SHA-256 hex (64 chars)', () => {
    const h = hashToken('abc');
    expect(h).toMatch(/^[a-f0-9]{64}$/);
    // Determinista
    expect(hashToken('abc')).toBe(h);
    expect(hashToken('abd')).not.toBe(h);
  });
});

describe('requestPasswordReset', () => {
  it('si el email no existe → sent:false y NO se envía email (no leak)', async () => {
    const d = makeDeps();
    const res = await requestPasswordReset(
      {
        prisma: asDeps(d.prisma),
        sendResetEmail: d.sendResetEmail,
        appBaseUrl: 'https://app.gainora.es',
      },
      { email: 'no-existe@nadie.com' },
    );
    expect(res.sent).toBe(false);
    expect(d.sendResetEmail).not.toHaveBeenCalled();
    expect(d.prisma.tokens).toHaveLength(0);
  });

  it('si el email existe → crea token (solo hash en BD) + manda email con URL', async () => {
    const d = makeDeps();
    d.prisma.users.push(mkUser({ email: 'ceo@acme.com' }));
    const res = await requestPasswordReset(
      {
        prisma: asDeps(d.prisma),
        sendResetEmail: d.sendResetEmail,
        appBaseUrl: 'https://app.gainora.es',
        generateToken: () => 'fixed-token-abc',
      },
      { email: 'ceo@acme.com' },
    );
    expect(res.sent).toBe(true);
    expect(d.prisma.tokens).toHaveLength(1);
    expect(d.prisma.tokens[0]!.tokenHash).toBe(hashToken('fixed-token-abc'));
    expect(d.prisma.tokens[0]!.tokenHash).not.toBe('fixed-token-abc'); // NO se guarda plano
    expect(d.emails[0]?.resetUrl).toBe(
      'https://app.gainora.es/reset-password?token=fixed-token-abc',
    );
  });

  it('usuario inactivo → no se manda email', async () => {
    const d = makeDeps();
    d.prisma.users.push(mkUser({ email: 'inactivo@acme.com', isActive: false }));
    const res = await requestPasswordReset(
      {
        prisma: asDeps(d.prisma),
        sendResetEmail: d.sendResetEmail,
        appBaseUrl: 'https://app',
      },
      { email: 'inactivo@acme.com' },
    );
    expect(res.sent).toBe(false);
  });

  it('expiresAt = +30 min', async () => {
    const d = makeDeps();
    d.prisma.users.push(mkUser());
    const now = new Date('2026-05-27T10:00:00Z');
    await requestPasswordReset(
      {
        prisma: asDeps(d.prisma),
        sendResetEmail: d.sendResetEmail,
        appBaseUrl: 'https://app',
        now: () => now,
        generateToken: () => 't',
      },
      { email: 'ceo@acme.com' },
    );
    const expires = d.prisma.tokens[0]!.expiresAt.getTime() - now.getTime();
    expect(expires).toBe(30 * 60 * 1000);
  });
});

describe('consumeResetToken', () => {
  let d: ReturnType<typeof makeDeps>;
  beforeEach(() => {
    d = makeDeps();
    d.prisma.users.push(mkUser());
  });

  async function seedToken(tokenPlain: string, overrides: Partial<PasswordResetToken> = {}) {
    const row: PasswordResetToken = {
      id: 'tok_1',
      userId: 'u1',
      tokenHash: hashToken(tokenPlain),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      createdAt: new Date(),
      ...overrides,
    };
    d.prisma.tokens.push(row);
  }

  it('token válido → cambia password + marca token usado', async () => {
    await seedToken('VALID123');
    const hashPassword = vi.fn(async () => '$new-hash');
    const out = await consumeResetToken(
      { prisma: asDeps(d.prisma) },
      { token: 'VALID123', newPassword: 'nueva-password', hashPassword },
    );
    expect(out.userId).toBe('u1');
    expect(d.prisma.users[0]!.passwordHash).toBe('$new-hash');
    expect(d.prisma.tokens[0]!.usedAt).not.toBeNull();
    expect(hashPassword).toHaveBeenCalledWith('nueva-password');
  });

  it('token inexistente → INVALID_TOKEN', async () => {
    await expect(
      consumeResetToken(
        { prisma: asDeps(d.prisma) },
        { token: 'nope', newPassword: 'nueva-password', hashPassword: async () => 'x' },
      ),
    ).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
  });

  it('token ya usado → USED_TOKEN', async () => {
    await seedToken('USED', { usedAt: new Date() });
    await expect(
      consumeResetToken(
        { prisma: asDeps(d.prisma) },
        { token: 'USED', newPassword: 'nueva-password', hashPassword: async () => 'x' },
      ),
    ).rejects.toMatchObject({ code: 'USED_TOKEN' });
  });

  it('token expirado → EXPIRED_TOKEN', async () => {
    const past = new Date(Date.now() - 60_000);
    await seedToken('EXPIRED', { expiresAt: past });
    await expect(
      consumeResetToken(
        { prisma: asDeps(d.prisma) },
        { token: 'EXPIRED', newPassword: 'nueva-password', hashPassword: async () => 'x' },
      ),
    ).rejects.toMatchObject({ code: 'EXPIRED_TOKEN' });
  });

  it('password débil (<8 chars) → WEAK_PASSWORD ANTES de tocar BD', async () => {
    await seedToken('VALID');
    await expect(
      consumeResetToken(
        { prisma: asDeps(d.prisma) },
        { token: 'VALID', newPassword: '1234567', hashPassword: async () => 'x' },
      ),
    ).rejects.toMatchObject({ code: 'WEAK_PASSWORD' });
    // No tocó password ni token
    expect(d.prisma.users[0]!.passwordHash).toBe('$old');
    expect(d.prisma.tokens[0]!.usedAt).toBeNull();
  });

  it('consumir un token invalida los demás tokens vivos del mismo user', async () => {
    await seedToken('VALID1');
    await seedToken('VALID2', { id: 'tok_2', tokenHash: hashToken('VALID2') });
    await consumeResetToken(
      { prisma: asDeps(d.prisma) },
      { token: 'VALID1', newPassword: 'nueva-password', hashPassword: async () => 'x' },
    );
    const tok2 = d.prisma.tokens.find((t) => t.id === 'tok_2')!;
    expect(tok2.usedAt).not.toBeNull();
  });

  it('ResetError es serializable', () => {
    const e = new ResetError('INVALID_TOKEN', 'msg');
    expect(e.code).toBe('INVALID_TOKEN');
    expect(e.name).toBe('ResetError');
  });
});
