# `shared/` — código compartido entre server y client

Módulos importables desde server y client. Estrictamente puros: sin
dependencias de Express, Prisma, React ni node:fs.

## Cómo importar

Desde el server:

```ts
import { planHasFeature } from '../../../shared/features.js';
```

Desde el client (Vite):

```ts
import { planHasFeature } from '../../shared/features';
```

## Tests

Los tests de este directorio NO los ejecuta el suite `npm test` del
server (vitest del server solo escanea `server/src`). Para correrlos:

```bash
cd shared && npx vitest --run
# o desde server:
npm run test:shared
```

## Contenido actual

- `features.ts` — mapa de planes Gainora × features. Fuente única de
  verdad sincronizada con `project_pricing.md` (memoria persistente del
  CEO).

## Política de cambios

- Antes de añadir un módulo, comprobar que NO existe ya en
  `server/src/services/` o `client/src/utils/`.
- Si añades aquí, actualiza esta lista.
- Si cambias `features.ts`, actualiza también `project_pricing.md` en
  la memoria del CEO.
