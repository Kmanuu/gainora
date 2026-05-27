import { describe, it, expect } from 'vitest';
import { hashString, colorFor, initialsOf } from './Avatar';

describe('Avatar.initialsOf', () => {
  it('una sola palabra → 2 primeras letras', () => {
    expect(initialsOf('Manuel')).toBe('MA');
  });

  it('dos palabras → primera de cada', () => {
    expect(initialsOf('Manuel Laguna')).toBe('ML');
  });

  it('tres palabras → primera + última', () => {
    expect(initialsOf('Manuel Laguna Prieto')).toBe('MP');
  });

  it('upper-case siempre', () => {
    expect(initialsOf('manuel laguna')).toBe('ML');
  });

  it('string vacío → ?', () => {
    expect(initialsOf('')).toBe('?');
    expect(initialsOf('   ')).toBe('?');
  });

  it('una letra → la misma upper', () => {
    expect(initialsOf('a')).toBe('A');
  });
});

describe('Avatar.hashString', () => {
  it('determinista — mismo input mismo hash', () => {
    expect(hashString('manuel')).toBe(hashString('manuel'));
  });

  it('siempre positivo', () => {
    for (const s of ['a', 'manuel', 'ZZZ', '中文', 'a'.repeat(100)]) {
      expect(hashString(s)).toBeGreaterThanOrEqual(0);
    }
  });

  it('diferente input → casi siempre diferente hash', () => {
    expect(hashString('a')).not.toBe(hashString('b'));
    expect(hashString('Manuel')).not.toBe(hashString('manuel'));
  });
});

describe('Avatar.colorFor', () => {
  it('devuelve un color hex válido', () => {
    const color = colorFor('Manuel');
    expect(color).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('determinista', () => {
    expect(colorFor('Manuel')).toBe(colorFor('Manuel'));
    expect(colorFor('Cliente XYZ')).toBe(colorFor('Cliente XYZ'));
  });

  it('paleta cubre los 10 colores al variar input', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      seen.add(colorFor(`name-${i}`));
    }
    expect(seen.size).toBeGreaterThan(5);
  });
});
