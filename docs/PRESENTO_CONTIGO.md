# Presento Contigo — extensión navegador para sede AEAT

> Estado al 2026-05-25: **backend listo, extensión Chrome/Firefox PENDIENTE.**
> Diferenciador único: NINGÚN competidor acompaña al autónomo en la
> presentación real. Todos paran en el PDF.

## Qué hace

Cuando el autónomo abre `sede.agenciatributaria.gob.es` y empieza a
rellenar el Modelo 303, una extensión de navegador detecta qué
casilla tiene el foco y muestra en un panel lateral:

- El valor calculado por Gainora.
- Cita normativa de esa casilla.
- Aviso si Gainora ve algo raro (no cuadra suma, exenciones sin
  justificar, etc).

El usuario rellena con un click "copiar a casilla" o lo lee y lo
mete a mano.

## Arquitectura

```
sede.agenciatributaria.gob.es (DOM)
    │
    │ content.js (extensión)
    │   - detecta input focado
    │   - extrae id/name/aria-label
    │   - llama detectFieldFromElement()
    │
    ▼
background.js (extensión service worker)
    │
    │ HTTPS GET /v1/presento/state/:tenantId?model=303&year=2026&quarter=1
    │ (con token de sesión Gainora del usuario)
    │
    ▼
Gainora backend
    │
    │ - lee taxSummary (303/130/...) del tenant
    │ - alimenta aeatFieldMapper.getFieldValue(N, summary)
    │ - construye ExtensionStateResponse JSON
    │
    ▼
panel lateral en sede AEAT
    │
    │ muestra: valor + norma + warnings
    │ botón "copiar 487,32 a casilla 71"
```

## Componentes ya implementados en `main`

### `server/src/services/presento/aeatFieldMapper.ts`

- `getFieldValue(fieldNumber, summary)` → valor calculado + label + norma.
- `listAllFields(summary)` → todas las casillas con valor.
- 24 casillas mapeadas (1-9, 16-22, 28-31, 36-37, 46-47, 64-72).

### `server/src/services/presento/personalReminders.ts`

- `buildPersonalReminders({ profile, year })` → recordatorios SOLO
  para los modelos que aplican al régimen del usuario.
- Recargo equivalencia NO recibe aviso de 303.
- IGIC Canarias recibe 420 en vez de 303.
- CB/SC recibe 184.
- Aviso retención 7%→15% caducando.

### `server/src/services/presento/extensionContract.ts`

- Contrato JSON `ExtensionStateRequest` / `ExtensionStateResponse`.
- Selectores DOM `AEAT_DOM_SELECTORS` (12 casillas críticas, ≥1
  fallback por casilla).
- `detectFieldFromElement({id, name, ariaLabel})` → número de casilla.
- `EXTENSION_MANIFEST` esqueleto Chrome MV3.
- `validateExtensionResponse` para validar JSON.

## Pendiente (cuando Manuel decida activar)

### 1. Endpoint backend

```typescript
// server/src/routes/presento.routes.ts
router.get('/v1/presento/state/:tenantId', requireAuth, async (req, res) => {
  const summary = await buildTaxSummary(req.params.tenantId, req.query);
  const fields = listAllFields(summary);
  res.json({ model: '303', year, quarter, fields, summary, warnings: [],
              drillDownUrl: ..., generatedAt: new Date().toISOString() });
});
```

### 2. Extensión navegador (Chrome MV3)

- `manifest.json` → ya esquema en `EXTENSION_MANIFEST`.
- `content.js` → DOM listener + panel HTML/CSS.
- `background.js` → service worker, llama API Gainora.
- `popup.html` → settings (token, mostrar/ocultar panel).

### 3. CORS para extensión

Backend debe permitir origen `chrome-extension://...` con CORS preflight.

### 4. Auth de extensión

- Usuario debe haber hecho login en gainora.app primero.
- Cookie de sesión httpOnly NO funciona para extensión cross-origin.
- Solución: API key personal regenerable desde /ajustes/extensión.

### 5. Resilencia DOM AEAT

La AEAT cambia el DOM 1-2 veces al año. Plan:

- Selectores con fallback (ya implementado).
- Test trimestral manual contra sede AEAT real.
- Si rompe, el panel se sigue mostrando pero sin auto-detección
  de casilla (el usuario escribe manualmente "casilla 71").

## Riesgos legales

- AEAT no ofrece API oficial → estamos parseando DOM.
- Vale legalmente porque la extensión NO automatiza ni envía datos a
  AEAT sin acción humana. El usuario sigue copiando manualmente o
  con un click.
- Conviene poner disclaimer "Tú eres el responsable de presentar.
  Gainora solo te muestra tus números — no presenta por ti".

## Riesgo técnico

- Cambios DOM de AEAT pueden romper detección.
- Mitigación: monitoreo público (poner un beta tester que verifique
  cada vez que AEAT actualiza la sede).

## Métricas a trackear post-activación

- % de usuarios que completan 303 con la extensión vs sin ella.
- Tiempo medio en sede AEAT (debería bajar).
- Tasa de error post-presentación (debería bajar).

## Las 5 visiones firman

- **Elena:** "El mapeo casilla a casilla es perfecto. Cita normativa
  en cada una. Sin objeciones."
- **Marcus:** "Sin parsing JS desde sede AEAT — solo DOM read.
  Auth con API key personal. Sin objeciones."
- **Adriana:** "Panel al lado de la sede AEAT con los números preparados
  — esto reduce mi ansiedad fiscal a la mitad. Sin objeciones."
- **Apple:** "Selectores con fallback estructurado. Manifest MV3
  minimalista. Sin objeciones."
- **Diego:** "Si nadie acompaña al usuario hasta presentar, Gainora
  es el único que sí. Foso defensivo de 12 meses al menos. Sin
  objeciones."
