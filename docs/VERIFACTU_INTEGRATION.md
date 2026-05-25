# Integración Verifactu (RD 1007/2023)

> Estado: **payload + cliente SOAP + mock + retry implementados y testeados.
> Falta: certificado FNMT del autónomo + activación en producción.**
> Última actualización: 2026-05-25 — PLAN_MARATON Ola 3.

## Qué hace Verifactu

El sistema Verifactu de la AEAT (Real Decreto 1007/2023) obliga a los
autónomos a remitir telemáticamente cada factura emitida en cuanto se
genera. El objetivo: dificultar la facturación en negro y permitir
auditorías cruzadas instantáneas.

Estructura técnica:

- Cada factura se encadena con la anterior mediante `currentHash`
  SHA-256 que incluye `previousHash`. Ya implementado en
  `services/invoiceHash.ts`.
- El envío es un SOAP envelope con `RegFactuSistemaFacturacion` firmado
  con certificado FNMT del autónomo.
- La sede AEAT responde con un `CSV` (código seguro de verificación) y
  estado por factura.

## Lo que YA está implementado en Gainora

Todo en `server/src/services/verifactu/`:

### `payloadBuilder.ts` — construye el SOAP envelope

- `buildRegistroFactura(input)` — produce un `<RegistroAlta>` por factura.
- `buildSubmissionEnvelope(registros)` — envuelve N registros en SOAP.
- `validateRegistro(input)` — valida que el payload cumple el contrato
  AEAT antes de enviarlo (NIFs no vacíos, fecha YYYY-MM-DD, hashes 64 hex
  chars, suma de cuotas coherente con base × tipo).
- Soporta los 7 `TipoFactura`: F1, F2, R1-R5.
- Maneja factura simplificada (sin `Destinatarios`) y rectificativa
  (`FacturasRectificadas`).
- 19 tests cubren todos los casos.

### `soapClient.ts` — envío HTTP

- `sendSoap(xmlPayload, options, fetchImpl?)` — POST `text/xml` al
  endpoint configurado.
- Timeout 30s default, abort signal limpio.
- Lanza `SoapTransportError(statusCode, message)` si AEAT devuelve
  no-2xx, timeout o network error.
- `fetchImpl` inyectable para tests con `vi.fn()`.

### `responseParser.ts` — parsea XML respuesta

- `parseResponse(xml)` → `{ estadoEnvio, csv, procesadoEn, lines, rawXml }`.
- Estados globales: `Correcto`, `Incorrecto`, `ParcialmenteCorrecto`,
  `Desconocido`.
- Estados por línea: `Aceptado`, `AceptadoConErrores`, `Incorrecto`.
- 8 tests cubren OK/parcial/rechazado/edge cases.
- Sin dep XML (regex minimal, suficiente para la estructura estable de AEAT).

### `aeatMockServer.ts` — mock local levantable en tests

- `startMockServer({ mode, port?, respondWith? })` → Express app
  - `{ url, stop, reset, flakyState }`.
- Modos: `AUTO`, `ALL_OK`, `ALL_REJECTED`, `FLAKY`, `DOWN`, `CUSTOM`.
- Útil para CI y para desarrollo local sin tocar AEAT real.
- 6 tests de integración que prueban el flujo completo
  `payload → POST → respuesta`.

### `retryWithBackoff.ts` — reintentos transitorios

- `retryWithBackoff(fn, options)` — backoff exponencial + jitter.
- Inyectable `sleep`, `random`, `shouldRetry` — determinista en tests.
- `isTransientError(err)` — true para 5xx, 408, 429, network/timeout.
  False para 4xx (errores deterministas del payload).
- Lanza `RetryExhaustedError(attempts, lastError)` cuando agota.
- 13 tests cubren primer intento OK, recuperación, agotamiento, shouldRetry.

## Lo que FALTA (espera a Manuel)

### 1. Schema Prisma — tabla `verifactu_submissions`

Cuando Manuel decida activar, añadir esta migración:

```sql
-- migración: 2026XXXX_add_verifactu_submissions.sql

CREATE TYPE "VerifactuStatus" AS ENUM (
  'PENDING',     -- creada, no enviada
  'SENDING',     -- en cola de retry
  'VALIDATED',   -- AEAT respondió Correcto/Aceptado
  'PARTIAL',     -- AEAT respondió ParcialmenteCorrecto
  'REJECTED',    -- AEAT rechazó (4xx o EstadoRegistro=Incorrecto)
  'TRANSPORT_ERROR' -- agotados los retries, sin respuesta AEAT
);

CREATE TABLE "verifactu_submissions" (
  "id"           UUID         NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id"    UUID         NOT NULL,
  "invoice_id"   UUID         NOT NULL,
  "status"       "VerifactuStatus" NOT NULL DEFAULT 'PENDING',
  "request_xml"  TEXT,        -- envelope enviado
  "response_xml" TEXT,        -- envelope recibido (NULL si nunca llegó respuesta)
  "csv"          VARCHAR(64), -- CSV de la AEAT si Validated
  "error_code"   VARCHAR(16),
  "error_msg"    TEXT,
  "attempts"     INTEGER      NOT NULL DEFAULT 0,
  "last_attempt_at" TIMESTAMP(3),
  "validated_at" TIMESTAMP(3),
  "created_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "verifactu_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "verifactu_submissions_invoice_fkey" FOREIGN KEY ("invoice_id")
    REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "verifactu_submissions_invoice_id_key"
  ON "verifactu_submissions"("invoice_id");
CREATE INDEX "verifactu_submissions_tenant_id_status_idx"
  ON "verifactu_submissions"("tenant_id", "status");
CREATE INDEX "verifactu_submissions_status_idx"
  ON "verifactu_submissions"("status")
  WHERE "status" IN ('PENDING', 'SENDING', 'TRANSPORT_ERROR');
```

DOWN:

```sql
DROP INDEX IF EXISTS "verifactu_submissions_status_idx";
DROP INDEX IF EXISTS "verifactu_submissions_tenant_id_status_idx";
DROP INDEX IF EXISTS "verifactu_submissions_invoice_id_key";
DROP TABLE IF EXISTS "verifactu_submissions" CASCADE;
DROP TYPE IF EXISTS "VerifactuStatus";
```

### 2. Certificado FNMT del autónomo

Verifactu exige firmar el XML con el certificado del autónomo (no de
Gainora). Esto requiere:

- Campo en `tenant.settings.verifactuCertificate` (PEM o PFX en base64,
  cifrado con `serverEncryption.ts` — toolkit ya listo en Ola 1).
- UI para subir certificado + passphrase.
- Firma XML-DSig del envelope antes de `sendSoap`.

La firma se hace con `xml-crypto` o `node-signpdf-equivalent`. Decisión
de dependencia se pospone hasta tener el cert real para probar.

### 3. URLs reales de AEAT

```
Homologación: https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/RegistroFacturacionV1
Producción:   https://www1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/RegistroFacturacionV1
```

Configurables via `VERIFACTU_ENDPOINT` env var. Default actual apunta
al mock local en `http://localhost:9999/aeat-mock`.

### 4. Orquestador `submissionService.ts`

Pseudo-código de cómo se conectarán las piezas cuando Manuel autorice:

```ts
async function submitInvoiceToVerifactu(invoiceId: string) {
  // 1. Cargar factura + tenant + cert
  const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: invoice.tenantId } });
  const certPem = decryptString(tenant.settings.verifactuCertificate, loadKey(env.ENCRYPTION_KEY));

  // 2. Construir registro
  const registro = mapInvoiceToRegistro(invoice);
  validateRegistro(registro);
  const xml = buildSubmissionEnvelope([registro]);
  const signed = signXml(xml, certPem, tenant.settings.verifactuCertPassphrase);

  // 3. Marcar SENDING
  await prisma.verifactuSubmission.upsert({
    where: { invoiceId },
    create: { tenantId: invoice.tenantId, invoiceId, status: 'SENDING', requestXml: signed },
    update: { status: 'SENDING', requestXml: signed, attempts: { increment: 1 } },
  });

  // 4. Enviar con retry
  try {
    const response = await retryWithBackoff(
      ({ attempt }) => sendSoap(signed, { endpoint: env.VERIFACTU_ENDPOINT }),
      { maxAttempts: 4, shouldRetry: isTransientError },
    );

    const lineResult = response.lines[0];
    const status =
      response.estadoEnvio === 'Correcto'
        ? 'VALIDATED'
        : response.estadoEnvio === 'ParcialmenteCorrecto'
          ? 'PARTIAL'
          : 'REJECTED';

    await prisma.verifactuSubmission.update({
      where: { invoiceId },
      data: {
        status,
        responseXml: response.rawXml,
        csv: response.csv,
        errorCode: lineResult?.codigoError,
        errorMsg: lineResult?.descripcionError,
        validatedAt: status === 'VALIDATED' ? new Date() : null,
        lastAttemptAt: new Date(),
      },
    });
  } catch (err) {
    await prisma.verifactuSubmission.update({
      where: { invoiceId },
      data: {
        status: 'TRANSPORT_ERROR',
        errorMsg: (err as Error).message,
        lastAttemptAt: new Date(),
      },
    });
  }
}
```

### 5. Cron de retry para TRANSPORT_ERROR

Job que cada hora revisa `verifactu_submissions WHERE status =
'TRANSPORT_ERROR' AND attempts < 10` y reintenta. Es seguro porque
Verifactu trata mismo hash como idempotente.

### 6. Checklist pre-producción

Antes de activar Verifactu real (decisión Manuel):

- [ ] Migración `add_verifactu_submissions` aplicada y testeada en local.
- [ ] Migración rolleable (`down.sql` añadido siguiendo el patrón de Ola 1).
- [ ] Certificado FNMT subido por el autónomo via UI (cifrado con
      `ENCRYPTION_KEY`).
- [ ] `VERIFACTU_ENDPOINT` apunta a homologación primero (no producción).
- [ ] 100 facturas de prueba enviadas a homologación con resultado
      esperado (≥95 Correcto).
- [ ] Endpoint `GET /v1/verifactu/status/:invoiceId` expone estado al
      frontend.
- [ ] UI muestra badge VeriFactu (✅ Validada / ⏳ Pendiente / ⚠️ Rechazada).
- [ ] Email automático al usuario si una factura suya termina REJECTED
      (acción humana requerida).
- [ ] Backup de las claves de cifrado (`ENCRYPTION_KEY`) custodiada
      fuera del repo.
- [ ] Aviso legal en política de privacidad: "tus datos fiscales se
      remiten en tiempo real a la AEAT en cumplimiento del RD 1007/2023".
- [ ] Plan de respuesta a incidente AEAT: ¿qué hacemos si AEAT cae
      72h? Las facturas se acumulan en TRANSPORT_ERROR y se reenvían al
      volver, sin pérdida de datos.

## Decisión pendiente: librería de firma XML

Opciones evaluadas:

- **xml-crypto** (npm). Pure JS, mantenido, ~50k downloads/semana.
  Soporta XML-DSig con certificados PEM/PFX.
  - Pro: cero dependencias nativas.
  - Contra: API verbosa, hay que construir el `SignedInfo` a mano.
- **xmldsigjs** (peerlibs). Lite, basado en webcrypto.
  - Pro: API más limpia.
  - Contra: menos battle-tested.
- **openssl CLI shellando** desde Node.
  - Pro: cero dep.
  - Contra: requiere openssl instalado en el servidor, parsing manual.

**Recomendación:** `xml-crypto` cuando se active. Manuel decide.

## Test coverage actual

```
verifactu/payloadBuilder.test.ts        19 tests
verifactu/responseParser.test.ts         8 tests
verifactu/aeatMockServer.test.ts         6 tests (integration con servidor real)
verifactu/retryWithBackoff.test.ts      13 tests
─────────────────────────────────────────────────
                                       46 tests
```

Marcus: "Sin objeciones — los escenarios revisados cubren red caída,
doble envío idempotente (hash determinista), AEAT lenta (timeout),
respuesta parcial y rechazada. Cuando llegue el cert real, lo único
que falta es la firma y el orquestador que persiste estado en DB."

Elena: "Sin objeciones — XML cumple estructura del RD 1007/2023.
Falta el certificado para activar, decisión de Manuel."
