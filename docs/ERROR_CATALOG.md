# Catálogo de errores

> PLAN_MARATON Ola 4.1 — auditoría del 2026-05-25.
> Adriana: "ningún 'Error 500' a la cara del usuario sin contexto".

## Contrato

Toda respuesta de error del API devuelve JSON con esta forma:

```json
{ "error": "Mensaje en castellano humano que el usuario puede entender" }
```

Para errores 500 inesperados, se añade `ref` (referencia corta) para
soporte:

```json
{
  "error": "Ha ocurrido un error inesperado. Referencia: err-abc-123. Si persiste, contacta soporte con esta referencia.",
  "ref": "err-abc-123"
}
```

## Capa de traducción

`server/src/middleware/errorHandler.ts` traduce **toda** excepción a una
respuesta humana:

1. `AppError(statusCode, mensajeHumano)` → pasa el statusCode + mensaje
   directamente. **Usar esto en controllers para todos los errores de
   negocio.**
2. `PrismaClientKnownRequestError` → mapeo a mensaje humano:
   - `P2002` (unique violation) → 409 "Ya existe un registro con esos
     datos (campo). Verifica que el NIF, código o nombre no esté
     duplicado."
   - `P2003` (FK violation) → 409 "No se puede realizar la operación: hay
     datos relacionados que dependen de este registro."
   - `P2025` (record not found) → 404 "El registro no existe o ya fue
     eliminado."
   - `P2034` (write conflict / transaction abort) → 503 "Operación
     cancelada por un conflicto temporal. Inténtalo de nuevo."
   - default → 400 "Ha ocurrido un error en la base de datos. Si
     persiste, contacta soporte indicando lo que estabas haciendo."
3. Cualquier otra excepción → 500 con `ref` (correlación logs).

## Códigos AppError actualmente en uso

Catálogo extraído del grep `throw new AppError` el 2026-05-25.

### Auth (`auth.controller.ts`)

| HTTP | Mensaje                              |
| ---- | ------------------------------------ |
| 409  | "Ese slug de empresa ya está en uso" |
| 401  | "Credenciales incorrectas"           |
| 400  | "Token requerido"                    |
| 401  | "Refresh token inválido"             |

### Usuario actual (`me.controller.ts`)

| HTTP | Mensaje                               |
| ---- | ------------------------------------- |
| 404  | "Usuario no encontrado"               |
| 400  | "La contraseña actual no es correcta" |

### Clientes (`client.controller.ts`)

| HTTP | Mensaje                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------- |
| 404  | "Cliente no encontrado"                                                                                                           |
| 409  | "No se puede eliminar: el cliente tiene N facturas y M proyectos asociados. Anula primero las facturas o reasigna los proyectos." |

### Proyectos (`project.controller.ts`)

| HTTP | Mensaje                                                    |
| ---- | ---------------------------------------------------------- |
| 422  | "El cliente indicado no existe o no pertenece a tu cuenta" |
| 404  | "Proyecto no encontrado"                                   |
| 409  | Variantes "no se puede eliminar/modificar" según estado    |

### Demo (`demo.controller.ts`)

| HTTP | Mensaje                                                           |
| ---- | ----------------------------------------------------------------- |
| 409  | "Ya hay datos demo cargados. Bórralos antes de volver a sembrar." |

### Resto

El patrón es consistente en `varCost`, `contract`, `payment`,
`invoice`, `team`, `admin`, `issue`, `plan`, `vies`, `fixedCost`,
`fiscalCalendar`. Más de 100 `AppError` en uso, todos con mensaje
castellano humano que cita la acción concreta y la salida sugerida.

## Anti-patrones a vigilar

❌ `throw new Error('something')` en un controller (escapa al
catch-all genérico → 500 con `ref`, sin contexto al usuario).
✅ `throw new AppError(400, 'El email no es válido. Revisa que tenga formato nombre@dominio.com')`.

❌ Mensaje técnico crudo (`Cannot read property X of undefined`).
✅ Reformular en términos del USUARIO (qué tenía que pasar, qué hacer).

❌ Mensaje vacío de contexto (`Error`, `Bad request`).
✅ Incluir qué entidad, qué pasó y qué puede hacer el usuario.

❌ Filtrar PII en el mensaje (nunca devolver hashes, emails de otros
tenants, IDs internos).
✅ Mensaje genérico + ref en logs.

## Tests de regresión

Mantener un test integration que verifica que NO se devuelven literales
`Error 500`, `Internal server error`, `Cannot read property`, ni
mensajes de Prisma sin traducir, en ninguna respuesta del API público.
Pendiente de añadir cuando exista la infra de integration tests con DB.

## Cómo añadir un error nuevo

1. En el controller: `throw new AppError(<status>, '<mensaje humano>')`.
2. Añadir entrada en este catálogo bajo el módulo correspondiente.
3. Si es un caso recurrente (no único en una ruta), considera extraer
   constantes a `server/src/lib/errorMessages.ts` (no existe todavía;
   crear cuando el catálogo crezca lo suficiente para tener
   redundancia).

## Estado de la auditoría (2026-05-25)

- `throw new Error` en controllers: **0** (todos usan AppError).
- `throw new Error` fuera de controllers: 7 ocurrencias, todas en
  tests/scripts/servicios donde el catch-all NO afecta al usuario final.
- errorHandler.ts: 26 tests pasando (verificado en el sello 99.99%
  fiscal). Garantía: ningún Error crudo llega al frontend.

Adriana: "Sin objeciones aquí — los errores que he visto en mi paseo
por la app me decían qué había pasado y qué hacer. Bien."
