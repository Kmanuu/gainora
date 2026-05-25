# Cifrado de columnas sensibles

> Estado: **toolkit listo, no activado todavía sobre datos existentes**.
> Última actualización: 2026-05-25 — Ola 1 PLAN_MARATON.

## Qué hace

`server/src/services/serverEncryption.ts` ofrece cifrado simétrico
AES-256-GCM a nivel de aplicación para columnas sensibles:

- NIF / CIF del cliente y del tenant (LOPD/RGPD: identifica unívocamente).
- IBAN (cuando se añada la columna).
- Certificado FNMT / clave privada para Verifactu SOAP (cuando exista la
  feature).

## Por qué no pgcrypto

`pgcrypto` requiere enviar la clave en cada query. Eso significa:

1. La clave aparece en `pg_stat_statements`, logs, `EXPLAIN`.
2. Cualquier query mal escrita revela el cifrado.
3. Backups en claro siguen siendo legibles si alguien tiene la clave del
   propio gestor.

A nivel app la clave vive solo en `process.env.ENCRYPTION_KEY` y los
datos en la base son TEXT opacos.

## Cómo generar la clave

```bash
openssl rand -hex 32 > .encryption-key  # 64 hex chars = 32 bytes
# o
openssl rand -base64 32                 # 44 b64 chars = 32 bytes
```

Guardar en `.env` como `ENCRYPTION_KEY=...`. **No commitearla.**
`.env` ya está en `.gitignore`.

## API

```ts
import {
  loadKey,
  encryptString,
  decryptString,
  reencryptString,
  isEncryptedEnvelope,
} from './services/serverEncryption';

const key = loadKey(process.env.ENCRYPTION_KEY);
const envelope = encryptString('12345678Z', key);
// "v1:<iv_b64>:<tag_b64>:<ciphertext_b64>"
const plaintext = decryptString(envelope, key);

// Rotación de clave (en bulk job nocturno):
const reenveloped = reencryptString(envelope, oldKey, newKey);
```

## Plan de adopción (cuando Manuel decida)

Tres fases:

### Fase A — activar para nuevas filas

1. Añadir columna `tax_id_encrypted TEXT` a `clients` y `tenants`.
2. Helpers `createClient` y `updateClient` cifran el `taxId` recibido y
   lo guardan en la columna nueva, mantienen la antigua para compatibilidad.
3. Lecturas: priorizan `tax_id_encrypted` con descifrado, fallback a la
   antigua si no existe.

### Fase B — backfill

Job idempotente que itera filas con `tax_id` claro y `tax_id_encrypted`
NULL, cifra y persiste. Usa `isEncryptedEnvelope` para no re-cifrar.

### Fase C — borrar columna en claro

Migración: `ALTER TABLE ... DROP COLUMN "tax_id"` + rename
`tax_id_encrypted → tax_id`.

Antes de la fase C: dump verificado, prueba de restauración en DB
temporal y dos despliegues consecutivos sin incidencias.

## Rotación de clave

1. Generar `ENCRYPTION_KEY_NEW` (mismo formato).
2. Job que recorre tabla, descifra con vieja y `reencryptString` con
   nueva. Idempotente (chequea `version` del envelope).
3. Swap: poner nueva como `ENCRYPTION_KEY`, retirar la vieja del entorno.
4. Mantener vieja documentada offline por si hay backups con datos cifrados
   con la vieja durante 30 días, luego destruir.

## Garantías

- Manipulación de cualquier byte del sobre → `EncryptionTamperError`
  (auth tag GCM).
- Clave incorrecta → `EncryptionTamperError`.
- Cada cifrado usa IV aleatorio nuevo → dos cifrados del mismo plaintext
  son distintos (resistente a análisis de frecuencia).
- 16 tests cubren roundtrip, unicode, IV único, tamper, rotación,
  parseo de sobres, validación de claves.

## NO garantiza

- Cifrado de **logs**: si el código loggea el plaintext antes de cifrar,
  está en logs. Hay que auditar `console.log` / `req.log` separadamente.
- Cifrado de **errores**: si una excepción incluye el dato, queda en
  Sentry. Validar al subir Sentry filter rules.
- Defensa contra atacante con acceso al proceso Node: si lee memoria,
  ve el plaintext. Threat model = backup robado / dump SQL robado.
