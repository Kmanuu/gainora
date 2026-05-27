// Smoke test placeholder — Gauge renderiza SVG. Sin testing-library/jsdom
// instalado, no podemos render React aquí. Cuando se añada @testing-library/react
// se moverá este archivo a tests reales. Por ahora documenta la API esperada.
import { describe, it, expect } from 'vitest';
import { Gauge } from './Gauge';

describe('Gauge (smoke)', () => {
  it('exporta un componente nombrado Gauge', () => {
    expect(typeof Gauge).toBe('function');
    expect(Gauge.length).toBeGreaterThanOrEqual(0);
  });
});
