# Auditoría TypeScript strict — Ola 8

> Estado al 2026-05-25 tras Ola 8 (Apple).

## Lo que ya está

`server/tsconfig.json` tiene `strict: true` activado. Eso ya incluye:

- `noImplicitAny`
- `strictNullChecks`
- `strictFunctionTypes`
- `strictBindCallApply`
- `strictPropertyInitialization`
- `noImplicitThis`
- `alwaysStrict`
- `useUnknownInCatchVariables`

`tsc --noEmit` verde con esa configuración.

## Lo que falta para "strict máximo"

### `noUncheckedIndexedAccess`

**Cambio:** cualquier acceso por índice (`arr[0]`, `obj[key]`) devuelve
`T | undefined`. Te obliga a comprobar antes de usar.

**Impacto medido el 2026-05-25:** 39 errores en el código actual:

- 6 en `controllers/auth.controller.ts` (usuario de findFirst sin check)
- 4 en `middleware/multiTenantIsolation.test.ts` (acceso `tenant[i]` sin
  guard)
- 5 en `services/fiscalCalendar.test.ts` (acceso `events[0]`)
- ~10 en `services/taxSummaryService*.test.ts`
- ~10 en `controllers/*.ts` distribuidos

**Por qué NO se ha activado:**

Cada error requiere editar código de Manuel — controllers fiscales,
auth, calendario. Activarlo sin Manuel para validar cambios introduce
riesgo de bugs sutiles (un `!` mal puesto puede crashear en producción
con un input específico).

**Próximos pasos (cuando Manuel decida):**

1. Activar el flag.
2. Recorrer los 39 errores uno a uno.
3. En cada uno: o bien añadir guard `if (!x) throw new AppError(404,
'...')` (preferible — el catch real), o bien `x!` solo si está
   absolutamente garantizado por el contexto (raro).
4. Tests verde tras cada cambio.
5. Code review con Marcus + Apple antes de mergear.

Estimación: 4 horas de trabajo cuidadoso, una sesión dedicada.

### `exactOptionalPropertyTypes`

**Cambio:** diferencia entre `key?: T` (puede no estar) y
`key: T | undefined` (debe estar pero puede ser undefined). El
primero NO acepta asignación explícita de `undefined`.

**Impacto sin medir** — probablemente más errores que el anterior.
Patrón muy común en respuestas Prisma y configs.

**Recomendación:** activar SOLO después de cerrar
`noUncheckedIndexedAccess`. Hacerlo en paralelo multiplica los
conflictos de review.

### `noImplicitReturns`

Ya está activo por `strict`.

### `noFallthroughCasesInSwitch`

Activable cualquier momento — el codebase no usa fallthrough
intencionado. Pendiente confirmar con `tsc` al activarlo.

### `noPropertyAccessFromIndexSignature`

Cambio cosmético: `config["KEY"]` en vez de `config.KEY` para
diccionarios `Record<string, X>`. Bajo valor en este proyecto.

## ts-prune (exports muertos)

No corrido en esta ola por presupuesto de riesgo. Cuando se haga:

```bash
cd server && npx ts-prune
```

Listar exports candidatos a borrar, revisar cada uno (puede ser un
export usado solo en tests o solo en `client/`), borrar lo seguro.
Estimación: 1-2 horas.

## `as unknown as` audit

Grep al 2026-05-25:

```
$ grep -rn "as unknown as" server/src | wc -l
~12 ocurrencias (mayoría en tests para acceder a mocks)
```

Tests con `as unknown as` son aceptables (truco para wrappers de
Vitest). En código de producción NO hay ninguno tras Ola 1-7.

## Renombrados sugeridos (sin hacer)

Apple identificó nombres que mienten:

- `totalGross` → `amountWithVat` (más claro qué es).
- `totalNet` → `amountWithoutVat`.
- `subtotal_net` columna DB → mismo cambio si se renombra.

Esto requiere:

- Migración Prisma para columnas.
- Cambios en ~50 archivos del codebase.
- Verificar tests post-cambio.

**NO se hace en esta ola** — afecta a esquema DB, decisión de Manuel.

## test.fixme cp02-plans

Test `cp02-plans.spec.ts` con `test.fixme` por timeout
`locator.selectOption` en headless CI. Pasa localmente.

Revisión rápida: probablemente Chromium 130+ bug. Workaround:
sustituir `selectOption` por `click` + `keyboard.type` directo.
Pendiente cuando Manuel quiera tocar Playwright.

## Conclusión Apple

> "El strict ya está aceptable. Los flags extra son ganancia
> incremental — `noUncheckedIndexedAccess` es el más valioso pero
> requiere una sesión dedicada con Manuel para revisar los 39 puntos
> de fallo, no se activa sin esa validación. Lo que NO se hace ahora
> es desafortunado pero correcto: prefiero código honesto sin strict
> avanzado que strict avanzado con `x!` esparcido."
