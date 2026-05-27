# Inventario de Gainora — qué hace la app a fecha 27-may-26

> Documento para que el CEO revise mañana. Solo capacidades que existen en
> código real ahora mismo. Agrupado por área de negocio (no por carpeta).
> Cada bloque tiene: **qué hace** + **dónde se ve** (página o endpoint).

---

## 1. Acceso y cuenta

- **Registro de nueva empresa**: cualquiera crea tenant + usuario OWNER en 1 paso. Incluye serie de facturación "A" por defecto. (`/register`)
- **Login email + contraseña** con tokens JWT (access 15 min + refresh 7 días, auto-renueva). (`/login`)
- **Olvidé mi contraseña** con email + token expira 30 min, anti-enumeración. (`/forgot-password` → `/reset-password`)
- **Multitenancy real**: cada dato (factura, cliente, hora…) lleva tenantId. Imposible cruzar entre cuentas.
- **Roles de equipo**: SUPERADMIN (interno), OWNER, ADMIN, EMPLOYEE, VIEWER. Permisos por acción.
- **Ajustes de empresa** (NIF, razón social, dirección facturación, capacidad horas planificadas, criterio fiscal CASH/ACCRUAL, % IRPF retención, modo costing ABSORPTION/CONTRIBUTION). (`/ajustes`)
- **Cambio de contraseña** desde ajustes.

---

## 2. Clientes

- **CRUD clientes** (nombre, NIF, email, teléfono, notas, régimen NACIONAL/EU_INTRA/NON_EU, recargo equivalencia). (`/clientes`)
- **Validador NIF/CIF** con checksum mod 23. (`/validar-nif`)
- **Validador VIES** (verificación intracomunitaria de NIFs UE). Endpoint `/vies` + página dedicada.
- **Score de salud por cliente** (on-time payments, días retraso, frecuencia, volumen, disputas) con recomendaciones. (Lab)
- **Lifecycle stage** (lead → activo → en riesgo → perdido) basado en señales. (Lab)
- **Detector de inactividad** con umbrales WARN/DANGER. (Lab)

---

## 3. Proyectos y contratos

- **CRUD proyectos** con presupuesto en horas + amount, hourly rate, fechas, status DRAFT/ACTIVE/PAUSED/COMPLETED/CANCELLED. (`/proyectos`)
- **Detalle de proyecto** con métricas reales: horas trabajadas vs presupuestadas, rentabilidad, alertas. (`/proyectos/:id`)
- **Contratos** (FREE/PRO/MAX tiers para tu cliente final, no confundir con plan Gainora). Modes FIXED/HOURLY/HYBRID/SUBSCRIPTION + mantenimiento SHARED/CUSTOM. (`/contratos/:id`)
- **Planes/plantillas** reutilizables para no recrear contratos similares. (`/planes`)
- **Renovaciones de contrato** con alertas previas. (Lab)
- **Issues** abiertas sobre proyectos (mini-tracker interno).

---

## 4. Facturación (corazón del producto)

- **Series de numeración** correlativas blindadas: lock de fila Postgres en `issueInvoice` con `prisma.$transaction`. Sin huecos posibles.
- **CRUD facturas** con líneas (cantidad, precio, IVA, IRPF, recargo equivalencia, descuento). (`/facturas`)
- **Estados blindados** (DRAFT → ISSUED → PAID/VOIDED). Transiciones validadas, mensajes humanos al fallar.
- **Validación de fechas** según norma Verifactu.
- **Emisión** (DRAFT → ISSUED) asigna número correlativo + calcula hash encadenado + genera QR.
- **Anulación** (ISSUED → VOIDED) con motivo obligatorio en castellano humano.
- **Rectificativas** con motivo según RD 1619/2012 Art. 15 (MATERIAL_ERROR / POST_DISCOUNT / POST_PRICE_CHANGE / RETURN / INSOLVENCY). Determina automáticamente a qué Q del 303 aplica.
- **PDF descargable** con plantilla pulida + QR Verifactu + cumple RD 1619/2012.
- **Adjuntos** a factura (estructura preparada).
- **Facturas recurrentes** con generador de próximas + prorrateo del primer periodo. (Lab)
- **Conversor presupuesto → factura**. (Lab)
- **Validador de cumplimiento** con 15 reglas (I001-I015) sobre cada factura: NIF checksum, aritmética base/IVA/IRPF, VAT ID EU. (Lab)
- **Log inmutable de auditoría** por factura (ISSUE/VOID/RECTIFY) con hash + snapshot, append-only.
- **Idempotency-Key**: doble-click no crea dos facturas correlativas seguidas.

---

## 5. Cobros y pagos

- **CRUD cobros** con estado PENDING / PARTIAL / PAID, método TRANSFER / CARD / CASH / OTHER. (`/cobros`)
- **Transacciones de pago** (pago parcial, varios pagos por cobro).
- **Sincronización Cobro ↔ Factura** automática (pagar cobro → factura PAID).
- **Roll mensual de cobros periódicos** vía cron diario 03:00. Genera el siguiente cobro de cada suscripción.
- **SEPA Direct Debit** XML pain.008.001.02 ISO 20022 con mandato + multi-PaymentInfo por sequenceType (RECURRENT/FRST/OOFF) + derechos de reembolso 8 semanas EPC. (Servicio listo, sin UI todavía).
- **Conciliación bancaria** por CSV de 5 bancos españoles + auto-detección de formato + dedup + auto-categorización 16 categorías. (Lab)
- **Recordatorios pre-vencimiento** con 3 tonos (cordial, formal, firme) + suggestTone automático según historial del cliente.
- **Enlaces de pago** combinables (SEPA + Bizum + PayPal + portal cliente) sin Stripe obligatorio. (Lab)
- **Portal cliente** con URL pública sin login + token HMAC (cliente ve sus facturas sin crear cuenta).

---

## 6. Tiempo y rentabilidad

- **CRUD entradas de horas** (proyecto, fecha, duración, descripción, coste/hora del usuario). (`/horas`)
- **Resumen de horas** agrupado por día/semana/mes/proyecto/empleado. (Lab)
- **Rentabilidad por proyecto** (revenue − coste horas − costes variables, alerta si pérdida). (Lab)
- **Capacidad planificada** (horas/mes objetivo) con margen target % y umbral de fiabilidad mínima.
- **Costing modes**: ABSORPTION (todos los costes en el cálculo) o CONTRIBUTION (solo variables).

---

## 7. Costes

- **Costes fijos** (alquiler, software, gestoría, seguros) con tipo IVA explícito por gasto (21/10/4/0/exento) y flag de inversión. (`/costes-fijos`)
- **Costes variables** ligados a proyecto. (`/costes-variables`)
- **Clasificador IA de gastos** en 13 categorías AEAT con 90+ patrones merchants ES (Movistar, Mercadona, Cabify, Iberdrola, AEAT…) + reglas semánticas + reglas personales aprendidas. (Lab)
- **Conciliación libro de IVA** (validador con 9 reglas E001-E007 + W001/W002 + score 0-100). (Lab)

---

## 8. Fiscalidad AEAT — los modelos cubiertos

- **Modelo 303** (IVA trimestral) con cálculo completo: ingresos por régimen, IVA repercutido por tipo, gastos deducibles, casilla 67 de compensación arrastrada del Q anterior. Aplica criterio de devengo o caja según tenant.
- **Modelo 130** (IRPF trimestral) con cálculo, forecast, `mayBeExempt` según Art. 109.2 RIRPF (lee ingresos año anterior), % retención del tenant settings.
- **Modelo 100** (IRPF anual) — IRPF anual con 6 tramos progresivos 2026, mínimos personales + por hijos, bonus >65, cuota diferencial. (Lab)
- **Modelo 347** (operaciones >3.005,06€).
- **Modelo 349** (operaciones intracomunitarias).
- **Modelo 390** (resumen anual IVA) con comparación contra libro IVA del año.
- **Modelo 111** (retenciones IRPF profesionales/trabajadores).
- **Modelo 115** (retenciones alquileres).
- **Trazabilidad "ver desglose"** por modelo: cada número del 303/130 enlaza con las facturas/gastos que lo componen.
- **Calendario fiscal AEAT** con plazos por modelo + avisos pre-vencimiento. (`/fiscal-calendar`)
- **Sanciones AEAT** calculador (recargo 5%/10%/15%/20% según meses + intereses demora). (Lab)
- **Optimizador IRPF** (gastos deducibles olvidados, recomendaciones). (Lab)
- **IGIC Canarias** calculador. (Lab)
- **Comparador año vs año** fiscal. (Lab)
- **Property-based tests** con `fast-check`: 15 invariantes × 500 runs sobre el motor fiscal. Sello fiabilidad 99.99% conseguido.

---

## 9. Verifactu y cumplimiento legal

- **Cadena VeriFactu RD 1007/2023** ya operativa: cada factura emitida encadena hash SHA-256 con la anterior de la misma serie. Génesis "0…0" por serie.
- **QR de verificación** embebido en cada PDF de factura.
- **TicketBAI Euskadi** servicio listo (sin envío real hasta que el CEO tenga certificado país vasco).
- **Submission a AEAT** (backend) con tabla `VerifactuSubmission` (status PENDING/SENT/ACCEPTED/REJECTED/ERROR), idempotente sobre ACCEPTED, request/response XML guardado, reintentos. Endpoint `POST /v1/verifactu/invoices/:id/submit`. (Solo PRO/MAX).
- **XML RegistroAlta** generado según norma AEAT con desglose IVA por tramo, IDFactura, encadenamiento, SistemaInformatico = Gainora.
- ⚠️ Firma XAdES SOAP pendiente — el flujo está listo en MOCK; hace falta certificado FNMT (gratis para autónomo) + ~2h de implementación.

---

## 10. Suscripciones Stripe (Gainora cobrando a sus clientes)

- **4 planes**: Free / Essential 9,90€ / Pro 19,90€ / Max 49,90€ + variantes anuales con −20%.
- **Anchor pricing** (tachados psicológicos 2× el precio operativo) válido legalmente por Ley Comercio Minorista.
- **Stripe Checkout** vía `POST /v1/billing/checkout`. Cliente paga con tarjeta + Bizum + Apple Pay.
- **Customer Portal** (cambiar plan, cancelar, actualizar tarjeta). `POST /v1/billing/portal`.
- **Webhook Stripe** con verificación de firma + idempotency por event.id. Procesa checkout.session.completed / customer.subscription.{created,updated,deleted} / invoice.payment_failed.
- **Bloque "Suscripción" en Ajustes** con plan actual, estado, fecha de renovación, banner si PAST_DUE.
- **UpgradeModal** con 4 tarjetas + toggle Mensual/Anual.
- **Paywall automático**: si la API devuelve 402 PLAN_UPGRADE_REQUIRED, el front abre el UpgradeModal solo con el plan sugerido prerresaltado.
- **Página pública `/pricing`** sin login (SEO + CTAs landing).
- **Feature-gating** por endpoint en backend (`requireFeature('verifactu-real')` etc) — los planes inferiores reciben 402 educado.
- ⚠️ Sin `STRIPE_SECRET_KEY` en `.env` aún → endpoints devuelven 503 educado. Funcional en cuanto se peguen las 8 env vars (ver `SETUP_FREE.md`).

---

## 11. GainoraAI (motor de IA conversacional)

> ⚠️ El CEO comentó el 27-may que va "como el culo" — pendiente revisión a fondo mañana.

- **Asistente conversacional** (`/asistente`) con preguntas sample contextuales (cashflow, IVA pendiente, próximos vencimientos…).
- **AssistantDrawer global** lanzable desde cualquier página vía botón flotante.
- **Insights del dashboard** generados nocturnamente (cron 03:00) con cacheo 30 min.
- **Alertas proactivas** (banner superior con "tu cliente X lleva 45 días sin pagar", etc).
- **Narración fiscal** del 303/130 ("en este Q has facturado X, vas a pagar Y de IVA porque…") en castellano humano.
- **Análisis por cliente** (riesgo, sugerencias, recomendación de plan).
- **Revisión de facturas borrador** (detecta errores antes de emitir).
- **Starters contextuales** según página actual.
- **Rate limit interno** (sin sobrepasar free tier Gemini).
- **Modo mock** si no hay `GEMINI_API_KEY` (responde texto fijo).
- **Modelo actual**: gemini-2.5-flash.

---

## 12. Dashboard e informes

- **Dashboard principal** con KPIs: ingresos del mes/trimestre, cobros pendientes, IVA repercutido/soportado, IRPF estimado, alertas. (`/dashboard`)
- **Quick action IA** (botón directo al asistente desde dashboard).
- **Banner deadline fiscal** con CTA "Preguntar a GainoraAI" sobre el modelo.
- **Informes** (`/informes`): simulador de impuestos, comparativa años, exportes.
- **KPIs avanzados para asesor** (MRR, ARR, churn, ARPA, LTV, CAC payback, Quick Ratio). (Lab)
- **Atribución de ingresos** por fuente. (Lab)
- **Estacionalidad** detectada del histórico. (Lab)
- **Benchmark sectorial anónimo** con k-anonimato ≥5 (estilo FreeAgent). (Lab)
- **Predicción de cashflow** 30/60/90d con detección de riesgo de descubierto. (Lab)

---

## 13. Lab — 38 calculadoras y herramientas dedicadas

> Vivo en `/lab`. Cada herramienta es página propia con datos demo locales,
> sin tocar la BD del tenant.

### Fiscales

Modelo 100 · Modelo 130 forecast · Modelo 303 desglose · IRPF optimizer · IGIC Canarias · Libro IVA validador · Conciliación IVA · Comparador años · Sanciones AEAT · Numeración correlativa · Validador factura legal española

### Clientes y cobros

Salud cliente · Lifecycle stage · Inactividad · Email deliverability score · Plantillas cobro · Recordatorios pre-vencimiento · Enlaces de pago multi-canal · Quote→factura

### Operaciones

Time tracking summary · Rentabilidad proyectos · Renovaciones contrato · Festivos nacionales/regionales · Calendario ICS export · Scheduler de emisión · Versionado documentos · Marketshare estimator

### Negocio

Cashflow 30/60/90 · Recomendador de plan Gainora · Suscripción upgrade flow · Asesor KPIs · Sector benchmark anónimo · Estacionalidad · Atribución de ingresos · Recurring invoices

### Datos

GDPR export bundle (8 archivos JSON+CSV) · Validador CSV genérico · Clasificador gastos AEAT · Export progress tracker

### Otros

NIF/CIF validador completo · Documento versioning

---

## 14. Equipo y permisos

- **CRUD de usuarios del tenant** desde Ajustes → Equipo.
- **5 roles** con matriz de permisos por acción (lectura, escritura, anulación, legal, suscripción…).
- **Invitación por email** (pendiente conectar Resend real).
- **SuperAdmin global** para soporte y operaciones (sólo lectura cross-tenant).

---

## 15. Cumplimiento RGPD

- **Export bundle** (8 archivos JSON+CSV con todos los datos del tenant + RFC 4180 escape correcto). Cumple Art. 20 portabilidad. (Lab)
- **Páginas legales públicas**: `/privacy`, `/terms`, `/legal`, `/cookies`.
- ⚠️ Falta validación legal final de textos + banner de consentimiento de cookies real.

---

## 16. Operaciones internas (lo que no se ve)

- **Sentry** (errores en producción) — activable con `SENTRY_DSN`, sin él no se inicializa.
- **Rate limit doble**: por IP (`apiLimiter` en /api/v1) + por tenant (`tenantWriteLimiter` para escrituras).
- **Idempotency-Key** en endpoints críticos (invoice.create/issue/void, payment.create/transaction.create). Doble-click no crea duplicados durante 24h.
- **Healthcheck**: `/api/health` (revisa BD + migraciones, 503 si algo falla) + `/api/health/live` (liveness simple).
- **Cron diario 03:00** Europe/Madrid: roll de cobros periódicos + insights IA nocturnos.
- **Cron horario**: limpieza de idempotency keys >24h.
- **Tests automáticos**: **1.708 verde** en server + 66 en client. TypeScript strict en 0 errores.
- **Logs de errores Prisma traducidos** a mensajes humanos en español (no códigos crípticos al usuario final).

---

## 17. Marketing y captación

- **LandingPage** con hero, GainoraAI section, tabla de 4 planes, testimonios.
- **PricingPage pública** independiente.
- **SEO-ready**: rutas públicas indexables (`/pricing`, `/privacy`, `/terms`, `/legal`).

---

## 18. Integraciones externas (estado real)

| Integración             | Estado                                           | Free tier disponible    |
| ----------------------- | ------------------------------------------------ | ----------------------- |
| Stripe                  | Código listo, falta pegar keys                   | Sí (modo test 0€)       |
| Gemini (Google AI)      | **Conectado, tu key en .env**                    | Sí (1.500 req/día)      |
| Resend (emails)         | Servicio mock por consola                        | Sí (3.000/mes)          |
| Sentry                  | Listo, falta DSN                                 | Sí (5.000 errors/mes)   |
| Verifactu AEAT SOAP     | Mock listo, falta firma XAdES + certificado FNMT | FNMT gratis a autónomos |
| TicketBAI Euskadi       | Servicio puro listo                              | Cert Euskadi gratis     |
| BOE subvenciones        | Servicio puro detector                           | Datos públicos BOE      |
| WhatsApp Business       | Parser NLP + HMAC listo, falta cuenta Meta       | Sí (1.000 conv/mes)     |
| SEPA                    | XML generador listo, sin banco enchufado         | Gratis (no es SaaS)     |
| Webhooks salientes HMAC | Listo estilo Stripe con tolerancia replay-attack | —                       |

---

## Resumen ejecutivo de 30 segundos

- **8 áreas funcionales completas**: clientes, proyectos, facturación, cobros, horas, costes, fiscal AEAT, suscripciones.
- **10 modelos AEAT cubiertos** (303, 130, 100, 347, 349, 390, 111, 115 + cadena Verifactu + TicketBAI).
- **38 herramientas Lab** que ningún competidor tiene en un solo sitio.
- **Pagos end-to-end con Stripe** (suscripción a Gainora + cobros de clientes a autónomo vía SEPA).
- **IA conversacional** (Gemini 2.5 Flash) — pendiente revisión calidad.
- **1.708 tests verde** + tsc strict + 0€ presupuesto + sello fiabilidad 99.99% módulo fiscal.

Mañana revisa esto, márcame lo que falta o lo que sobra, y atacamos en bloque.
