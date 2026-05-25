import { describe, it, expect } from 'vitest';
import { autoCategorize, applyLearnedRules } from './autoCategorize';

describe('autoCategorize — suministros', () => {
  it('Movistar → SUMINISTROS', () => {
    const r = autoCategorize('Recibo Movistar fibra');
    expect(r.category).toBe('SUMINISTROS');
    expect(r.confidence).toBeGreaterThan(50);
  });

  it('Iberdrola → SUMINISTROS', () => {
    expect(autoCategorize('Iberdrola luz 052026').category).toBe('SUMINISTROS');
  });

  it('Vodafone → SUMINISTROS', () => {
    expect(autoCategorize('VODAFONE FACT').category).toBe('SUMINISTROS');
  });
});

describe('autoCategorize — supermercado vs comercio', () => {
  it('Mercadona → SUPERMERCADO con deductibility 0', () => {
    const r = autoCategorize('MERCADONA SA');
    expect(r.category).toBe('SUPERMERCADO');
    expect(r.defaultDeductibility).toBe(0);
  });

  it('Amazon → COMERCIO con confirmación', () => {
    const r = autoCategorize('AMAZON.ES PEDIDO');
    expect(r.category).toBe('COMERCIO');
    expect(r.needsConfirmation).toBe(true);
  });
});

describe('autoCategorize — software / SaaS', () => {
  it('Notion → SOFTWARE 100% deducible', () => {
    const r = autoCategorize('NOTION LABS INC');
    expect(r.category).toBe('SOFTWARE');
    expect(r.defaultDeductibility).toBe(100);
  });

  it('GitHub → SOFTWARE', () => {
    expect(autoCategorize('GitHub Inc').category).toBe('SOFTWARE');
  });

  it('Figma → SOFTWARE', () => {
    expect(autoCategorize('FIGMA *MONTHLY').category).toBe('SOFTWARE');
  });
});

describe('autoCategorize — transporte', () => {
  it('Cabify → TRANSPORTE', () => {
    expect(autoCategorize('CABIFY MADRID').category).toBe('TRANSPORTE');
  });

  it('gasolina → TRANSPORTE', () => {
    expect(autoCategorize('Repsol gasolinera M30').category).toBe('TRANSPORTE');
  });

  it('parking → TRANSPORTE', () => {
    expect(autoCategorize('SABA PARKING SOL').category).toBe('TRANSPORTE');
  });
});

describe('autoCategorize — comida', () => {
  it('McDonalds → COMIDA con 50% deducible', () => {
    const r = autoCategorize('MCDONALDS MADRID');
    expect(r.category).toBe('COMIDA');
    expect(r.defaultDeductibility).toBe(50);
    expect(r.needsConfirmation).toBe(true);
  });

  it('Glovo → COMIDA', () => {
    expect(autoCategorize('Glovo pedido').category).toBe('COMIDA');
  });
});

describe('autoCategorize — formacion', () => {
  it('Udemy → FORMACION 100% deducible', () => {
    const r = autoCategorize('UDEMY COURSE');
    expect(r.category).toBe('FORMACION');
    expect(r.defaultDeductibility).toBe(100);
  });
});

describe('autoCategorize — impuestos / NO deducibles', () => {
  it('AEAT → IMPUESTOS', () => {
    expect(autoCategorize('AEAT PAGO 303').category).toBe('IMPUESTOS');
  });

  it('Seguridad Social → IMPUESTOS', () => {
    expect(autoCategorize('TGSS cuota autonomos').category).toBe('IMPUESTOS');
  });
});

describe('autoCategorize — ocio (NO deducible)', () => {
  it('Netflix → OCIO 0% deducible', () => {
    const r = autoCategorize('NETFLIX.COM');
    expect(r.category).toBe('OCIO');
    expect(r.defaultDeductibility).toBe(0);
  });

  it('Spotify → OCIO', () => {
    expect(autoCategorize('SPOTIFY ESPANA').category).toBe('OCIO');
  });

  it('gimnasio → OCIO', () => {
    expect(autoCategorize('GIMNASIO ALTAFIT').category).toBe('OCIO');
  });
});

describe('autoCategorize — sin match', () => {
  it('descripción rara → UNCATEGORIZED', () => {
    const r = autoCategorize('XXXX YYYY ZZZZ');
    expect(r.category).toBe('UNCATEGORIZED');
    expect(r.needsConfirmation).toBe(true);
  });
});

describe('applyLearnedRules', () => {
  it('regla personal tiene prioridad', () => {
    const rules = [
      {
        conceptPattern: 'Movistar',
        category: 'SUMINISTROS' as const,
        deductibility: 100, // 100% en vez de 80% default
        timesConfirmed: 5,
      },
    ];
    const r = applyLearnedRules('Recibo Movistar fibra', rules);
    expect(r?.defaultDeductibility).toBe(100);
    expect(r?.confidence).toBe(95);
  });

  it('null si no hay regla', () => {
    expect(applyLearnedRules('XXX', [])).toBeNull();
  });

  it('confianza sube con más confirmaciones', () => {
    const r1 = applyLearnedRules('Movistar', [
      {
        conceptPattern: 'Movistar',
        category: 'SUMINISTROS',
        deductibility: 100,
        timesConfirmed: 1,
      },
    ]);
    const r5 = applyLearnedRules('Movistar', [
      {
        conceptPattern: 'Movistar',
        category: 'SUMINISTROS',
        deductibility: 100,
        timesConfirmed: 5,
      },
    ]);
    expect(r5!.confidence).toBeGreaterThan(r1!.confidence);
  });
});
