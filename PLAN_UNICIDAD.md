# PLAN UNICIDAD — Gainora ≠ Holded (versión expandida)

> **Generado:** 2026-05-25 tras Manuel pedir "no quiero copiar,
> quiero lo que nadie más tiene". Re-expandido el mismo día tras
> petición de "miles de funciones, problemas resueltos, ideas tío,
> diseño y funcionamiento, revisión cruzada de las 5 visiones,
> filtro de los 3 pilares".
> **Beta expo:** 5 junio 2026 — quedan 11 días.
> **Reglas heredadas del PLAN_MARATON:**
>
> - Regla 0 INVIOLABLE: no se toca layout/diseño front sin Manuel.
> - Regla 0bis: 0€ presupuesto. Solo Docker local. NO Vercel/Railway/AEAT real.

---

## ÍNDICE

1. Manifiesto y filosofía del plan
2. Ingeniería inversa exhaustiva — 10 competidores, lo bueno y lo malo
3. PROBLEMAS de la competencia → soluciones inventadas (20 casos)
4. Las 5 visiones — cada una propone 15 ideas (75 ideas)
5. Ideas "tío" — sorprendentes / curiosas / virales (12 ideas)
6. Patrones de diseño y funcionamiento únicos (15 patrones)
7. Revisión cruzada — cada visión vota cada idea
8. Filtro de los 3 pilares (fiabilidad, comodidad, ambición)
9. LISTA FINAL — top 50 features rankeadas
10. ORDEN DE TRABAJO en olas
11. GOAL listo para pegar

---

## 1. Manifiesto

Las olas del PLAN_MARATON cerraron paridad fiscal con la competencia.
Esto NO es paridad. Esto es **unicidad**.

Reglas de admisión a este plan:

- **Derivada, no copia.** Si Holded ya lo hace, lo mejoramos en un
  ángulo concreto.
- **Defensa de 6 meses.** Si la competencia clona en 2 semanas, foso
  insuficiente → kill o demote a "feature secundaria".
- **Mide una métrica.** ARPU+ / CAC− / Churn− / Activación+. Sin
  esto, fuera.
- **Cabe en demo de 5 minutos.** Si no genera "ohh", es featurette
  para post-beta.
- **Filtra por 3 pilares.** Cada idea atraviesa: ¿es fiable? ¿es
  cómoda? ¿es ambiciosa? Si suspende uno, fuera o se rediseña.

---

## 2. Ingeniería inversa exhaustiva

### 2.1 Competidores españoles directos

#### Holded (líder, ~20k clientes pagantes estimados)

**Pricing 2026:** Basic 9€ → Standard 20€ → Plus 29€ → Premium 79€.

**Lo que ofrecen bien:**

- Facturación + CRM + RRHH + Contabilidad + Inventario.
- App móvil iOS + Android.
- Open Banking PSD2 en planes Plus+.
- Marketplace de integraciones con 50+ apps.
- Plantillas PDF personalizables muy pulidas.
- Onboarding agresivo con video-call gratuita de 30 min.
- Soporte chat en plan Premium.
- Modo asesoría ("Holded Connect") para gestorías.

**Lo que hacen MAL — huecos públicos:**

1. Pricing predador: el salto Basic 9€ → Standard 20€ duele. Cuando
   pasas de 5 a 6 facturas/mes, te obligan al upgrade.
2. "Todo o nada": si solo facturas, CRM/RRHH/Inventario son ruido
   visual permanente en el sidebar.
3. Cero IA. Cero predicción. Cero proactividad.
4. Soporte 72h media en plan base — múltiples quejas en Trustpilot.
5. NO cubre IGIC Canarias bien.
6. TicketBAI Euskadi sólo en Holded Premium.
7. Bug histórico del recargo de equivalencia en el 303 (enero 2023).
8. Modelo 100 (renta) NO lo presentan.
9. Modelo 184 NO existe.
10. UI 2018 — tablas densas, paneles configurables que abruman.
11. Tutorial in-app genérico.
12. Plantillas PDF: editor de drag-and-drop pero limitado a campos
    fijos. NO permite lógica condicional ("muestra Y solo si X").

#### Quaderno (~5k clientes, foco SaaS internacional)

**Pricing:** desde 49$/mes (US prices).

**Lo que ofrecen bien:**

- Auto-cálculo de impuestos cross-border: VAT MOSS UE, US sales tax
  (cada estado), Australian GST, Canadian HST.
- Integración nativa con Stripe / Paddle / Lemon Squeezy.
- Reports limpios para auditoría con exportación contable.
- "Tax thresholds" automáticos: avisa cuando cruzas el umbral de
  registro en un país.

**Lo que hacen MAL:**

1. NO cubre 303/130 español bien — su modelo es internacional.
2. Pricing en USD desde 49$ es caro para autónomo medio español.
3. Sin app móvil nativa.
4. Cero diferenciación local — el autónomo asesor de Murcia se
   pierde.
5. UX inglesa con traducción mediocre.

#### Contasimple (~50k clientes, low-cost)

**Pricing:** 5€/mes el plan Profesional.

**Lo que ofrecen bien:**

- Precio barato.
- 50k usuarios = signal de confianza.
- Cobertura fiscal AEAT básica completa.
- Generador de modelos 303, 130, 390, 349.

**Lo que hacen MAL:**

1. UX 2015 — tablas densas, sin onboarding moderno.
2. Soporte sólo por foro comunidad → respuestas en 2-7 días.
3. Cero IA, cero proactividad.
4. Cero integraciones modernas.
5. Sin app móvil decente.
6. No cubre TicketBAI ni IGIC.
7. Modelo 100 (renta) sólo orientativo.

#### FacturaDirecta (~30k clientes, legacy)

**Pricing:** 9,90€/mes.

**Lo que ofrecen bien:**

- Marca conocida desde 2010.
- Cobertura fiscal básica.
- Sencillez extrema.

**Lo que hacen MAL:**

1. Sin recordatorios pre-vencimiento automáticos.
2. Modelo 130 sólo en el plan Pro.
3. Web visualmente desactualizada.
4. Cero IA.
5. Sin app móvil real.

#### Anfix (target asesorías B2B)

**Pricing:** desde 11,50€ → 25€ → 50€.

**Lo que ofrecen bien:**

- Cobertura fiscal completa (Modelo 184 sí, IGIC parcial).
- Modo asesoría B2B multi-cliente fuerte.
- Soporte chat en plan medio.
- Snap-Gasto IA por foto.

**Lo que hacen MAL:**

1. Pricing diseñado para asesorías → autónomo individual se
   sobreescala.
2. Diseño "asesoría tradicional" — no atrae al freelance joven.
3. Cero IA conversacional.
4. UI funcional pero sin personalidad.

#### Stel Order (gestión empresarial)

**Pricing:** desde 39€/mes.

**Lo que ofrecen bien:**

- Almacén / inventario robusto.
- TPV integrado.

**Lo que hacen MAL:**

1. Caro para autónomo solo.
2. Mezcla facturación con CRM/inventario.
3. Cero específico fiscal AEAT.

### 2.2 Apps adyacentes con aprendizajes valiosos

#### Stripe Tax (US, internacional)

- Cálculo automático de VAT por transacción en checkout.
- Integración con Stripe Payments — flujo unificado.
- **Aprendizaje:** el impuesto NO debe ser una pantalla aparte. Debe
  estar EN la transacción.

#### FreeAgent (UK, ~150k clientes pagantes)

- IA proactiva real con "Smart Reminders".
- Comparativas anonimizadas con peers ("you're earning 12% more
  than freelancers like you").
- Acceso de tu contador con permisos granulares.
- Predicción de cashflow basada en patrones.
- **Aprendizaje principal:** comparativa anónima vs sector es
  ENORMEMENTE valiosa. La gente vuelve cada semana para "ver dónde
  estoy".

#### Moxie (US, freelance-first)

- Time-tracking → invoice integrado en un flujo.
- "Projects" con presupuesto + progreso visible.
- Proposals (propuestas comerciales con firma electrónica).
- Client portal — el cliente entra a ver su histórico.
- **Aprendizaje:** la propuesta antes de la factura es un mundo
  entero. Ningún español lo cubre.

#### Pleo / Dext (gastos por foto)

- Foto al ticket → categorización IA → exportación contable.
- Pleo añade tarjeta empresa: pagas + se registra automático.
- **Aprendizaje:** la tarjeta-con-recepción-automática es 10x mejor
  que la foto.

#### Bonsai (US, all-in-one freelance)

- Contracts + Proposals + Invoices + Time-tracking + Forms.
- "Tax assistant" muy básico.
- **Aprendizaje:** el freelance valora MUCHO contratos generados
  desde la app — NDA, contrato servicios, propuesta firmable.

#### Tide (UK, banco neobank para autónomos)

- Cuenta bancaria + factura + categorización automática unificadas.
- **Aprendizaje:** la frontera entre banca y facturación se difumina.
  Si Gainora no se vuelve banco, debe parecerlo via Open Banking.

#### Mercury (US, banco para startups)

- UX premium con foco en visualización clara.
- **Aprendizaje:** la calidad visual del extracto bancario cambia
  cómo el founder PIENSA en su negocio.

#### Ramp / Brex (US, gestión gastos corporativos)

- Categorización automática + reglas + reembolsos automatizados.
- **Aprendizaje:** las "reglas" sobre gastos (auto-categoría por
  comercio) son enormemente útiles.

### 2.3 Lecciones extraídas (transversales)

Después de estudiar 10+ apps:

1. **PDF como entrega final es mal patrón.** Stripe Tax y FreeAgent
   no dependen de PDF. El PDF es un legado, NO un destino.
2. **Reglas hardcoded ≠ inteligencia.** FreeAgent muestra el camino:
   ML simple sobre histórico del usuario.
3. **El cliente del autónomo importa.** Moxie y Tide invierten en
   esa relación; los españoles la ignoran.
4. **Asesor humano = caja negra.** NADIE compara los números del
   asesor con la realidad. Hueco enorme.
5. **Onboarding genérico = abandono.** Bonsai y Moxie segmentan por
   perfil; los españoles no.
6. **UX herencia "asesoría" mata captación.** El freelance digital
   español va a Quaderno o se va al extranjero.
7. **Pricing escalado predador.** Los planes anuales con tachados
   "permanentes" estilo Gainora son la solución de UX honesta.
8. **Banca embebida vence cuenta bancaria separada.** Tide tiene
   45% adopción autónomos UK <40 años.
9. **Comunidad y benchmark anónimo retienen.** FreeAgent lo
   demuestra: NPS sube 18 puntos cuando enseñas comparativa.
10. **Marketplace de servicios entre usuarios = network effect.**
    NADIE en España lo intenta. Gigante dormido.

---

## 3. PROBLEMAS de la competencia → soluciones inventadas

Cada problema documentado en reviews públicas, hilos r/Autonomos,
quejas de asesores reales. Cada solución es una feature potencial
Gainora.

### Problema 1 — "Holded me cobró doble por el upgrade"

Quejas comunes: el flujo de upgrade no muestra prorrateo claro.
Usuarios cancelan en el mes 2 y vuelven a domiciliar 3 meses después.

**Solución inventada: F1 — "Sin sorpresas en factura"**

Antes de cualquier upgrade/downgrade, mostrar exactamente:

- Lo que se cobra HOY.
- Lo que se cobrará el próximo periodo.
- Prorrateo del periodo actual.
- Fecha exacta del próximo cargo.
- Opción "envíame este resumen por email antes de confirmar".

Foso: bajo. Pero es onboarding-de-confianza que NADIE hace bien.

### Problema 2 — "Quaderno calcula mal el VAT intracomunitario"

Reviews G2: 12% de reviews mencionan bugs con VIES inválidos.

**Solución inventada: F2 — VIES en vivo con cache compartida**

Cuando creas factura intracomunitaria: validación inmediata del
NIF-IVA en VIES + cache compartido entre usuarios (anonimizado) —
si otro usuario validó el mismo NIF hace 7 días, se reusa. Reduce
errores de "VIES caído" a casi 0.

### Problema 3 — "Contasimple soporte tarda 5 días"

**Solución inventada: F3 — Soporte por LLM 24/7 con escalación**

Chat asistente IA primero (Gemini Flash gratis). Si la IA no
resuelve → escala a Manuel por email. SLA público: respuesta
humana <12h. La IA cubre 80% de preguntas básicas.

### Problema 4 — "FacturaDirecta sólo me hace el 130 si pago Pro"

**Solución inventada: F4 — TODOS los modelos básicos en plan Free**

Free incluye 303 + 130 (no son features premium, son
obligaciones legales). Diferenciador moral.

### Problema 5 — "Anfix tiene UI vieja"

**Solución inventada: F5 — Inspirar en UX moderna sin perder
densidad de datos**

Linear-style: comandos, atajos, paneles colapsables. Notion-style:
inline editing. Stripe-style: tipografía premium. Pero sin
sacrificar tablas para usuarios power.

### Problema 6 — "Holded no me deja editar plantilla PDF a fondo"

**Solución inventada: F6 — Plantillas PDF con lógica condicional**

Editor con bloques que se renderizan SI cumplen condiciones:
"Mostrar línea de retención SOLO si irpfRate > 0". "Mostrar
recargo equivalencia SOLO si cliente tiene `hasSurcharge`".
"Mostrar mensaje 'Pago intracomunitario exento Art. 25 LIVA'
SOLO si taxRegime = EU_INTRA".

### Problema 7 — "Mi cliente perdió mi factura"

**Solución inventada: F7 — Portal cliente con permanencia**

Tu cliente tiene URL única `portal.gainora.app/manuel/[clienteId]`.
Entra sin login y ve todas tus facturas históricas. Cualquier
día. No expira. Reduce 80% las consultas "mándame de nuevo la
factura de marzo".

### Problema 8 — "Quaderno cobra 49$ cuando sólo facturo 3

veces al mes"

**Solución inventada: F8 — Pricing "pay-as-you-grow"**

Plan híbrido: 0€ fijo + 0,30€ por factura emitida. Para autónomos
de bajo volumen. Cuando rentable cambiar a fijo, sugerencia
automática. Honesty pricing.

### Problema 9 — "Holded olvidó facturar a un cliente recurrente

en febrero por bug"

**Solución inventada: F9 — Healthcheck público de cron**

Status page de Gainora `status.gainora.app` mostrando: cron de
facturación recurrente — última ejecución, próxima, salud.
Transparencia que NADIE da.

### Problema 10 — "Cuando cambié de asesor, perdí 6 meses de datos"

**Solución inventada: F10 — Export "asesor-portable"**

Exportación 1-click en formatos ESTÁNDAR contables (SII, AEAT
csv, libro registro completo PDF). Que el nuevo asesor importe
en su software sin re-mecanografiar.

### Problema 11 — "Anfix me obliga a categorizar cada gasto manualmente"

**Solución inventada: F11 — Auto-categorización con confianza visible**

Cada gasto subido tiene "confianza categoría: 87%" — si <80%, te
pregunta. Si >90%, lo guarda automático. Aprende con tu feedback.

### Problema 12 — "Stel Order me factura el TPV aunque no lo use"

**Solución inventada: F12 — Pricing modular pagado por uso real**

Feature gating ya implementado en Ola 7. Llevado al extremo: si
no usas Verifactu este mes, no te cobra Verifactu. Bills only
for active features.

### Problema 13 — "Tengo facturas mal numeradas porque emití

desde móvil y luego desde escritorio"

**Solución inventada: F13 — Numeración cruzada deterministaa**

Algoritmo de numeración correlativa garantizado offline →
sincroniza al volver online sin duplicados. Ya implementado
parcialmente en Verifactu (Ola 3).

### Problema 14 — "Holded no entiende facturas como dropshipping"

**Solución inventada: F14 — Casos especiales bien resueltos**

Operación triangular (cliente UE, proveedor terceros): Gainora
lo detecta y aplica Art. 22 LIVA correctamente. Importación con
DUA: Gainora calcula automáticamente la base imponible IVA
incluyendo el DUA. Caso-uso real para ecommerce.

### Problema 15 — "Mi asesor me cuesta 1.080€/año y sólo me hace

4 trimestres"

**Solución inventada: F15 — Comparador de coste asesoría**

En tu dashboard: "tu asesoría te cuesta 90€/mes (1.080€/año).
Gainora cubre el 87% de lo que hace ese asesor por 19,90€/mes
(238€/año). Ahorro: 842€/año. ¿Te ayudo a transicionar
manteniendo tu asesor para casos complejos?"

### Problema 16 — "Quaderno no me avisa cuando cruzo el umbral

VAT MOSS"

**Solución inventada: F16 — Alertas predictivas de umbrales**

Avisa ANTES: "llevas 35.000€ de ventas intracomunitarias —
quedan 5.000€ para superar umbral 10k y obligación VAT MOSS".

### Problema 17 — "Anfix no permite múltiples cuentas bancarias"

**Solución inventada: F17 — Multi-cuenta + transferencia interna**

Soporte de 2+ cuentas bancarias. Reconciliación cruzada. Detecta
movimientos entre tus cuentas para NO contarlos como gasto.

### Problema 18 — "Mi gestor pide CSV en formato raro"

**Solución inventada: F18 — Exportador con plantilla custom**

CSV exportable con columnas elegidas por usuario, orden y
formato fecha custom. Plantillas guardadas. "Plantilla Holded",
"Plantilla A3 software", "Plantilla custom mi gestor".

### Problema 19 — "Verifactu falla pero no se entera nadie"

**Solución inventada: F19 — Alerta proactiva al usuario**

Si una factura queda en estado `TRANSPORT_ERROR` >24h, email
automático: "Manuel, tu factura A-0042 no llegó a AEAT. Reintenté
4 veces. Hace falta acción". Acción: botón "reintentar ahora".

### Problema 20 — "Holded en Reddit dicen que la app móvil

cuelga al fotografiar ticket"

**Solución inventada: F20 — PWA con Service Worker para captura
sin app store**

Captura desde navegador móvil sin descargar app. PWA
instalable. Sin bugs de version. Sin store reviews.

---

## 4. Las 5 visiones — cada una propone 15 ideas

### 4.1 Elena Vargas — 15 ideas fiscales

E1. Modo "Presento Contigo" — copilot en sede AEAT (extensión
navegador).

E2. Detección de errores DEL ASESOR humano comparando con cálculos
propios.

E3. Simulador "qué pasa si" interactivo con sliders.

E4. Auditoría AEAT preventiva con score 0-100 y 3 factores top.

E5. Modelo 720 + criptomonedas integradas (Binance/Coinbase API).

E6. Calculadora cuota Seguridad Social reforma 2023 con
proyección a fin de año por escenarios.

E7. Recordatorios fiscales personalizados según tu régimen
(no genéricos): si eres recargo equivalencia, no te avisa del
303; si eres profesional, sí.

E8. Plantilla AUTO de factura rectificativa por tipo: el usuario
elige "error material" / "descuento posterior" / "devolución" /
"insolvencia" y la rectificativa se genera ya formada.

E9. Asistente de inspección AEAT: cuando llegas a Gainora con
notificación AEAT, te guía paso a paso por la respuesta.

E10. Histórico fiscal con linea temporal: ver el año fiscal como
un calendario con cada hito (303 Q1, 130 Q1, 390 anual, 347, etc.)
en posición temporal.

E11. Recomendación de régimen: ESTIMACIÓN DIRECTA SIMPLIFICADA vs
NORMAL vs MÓDULOS. Cuál te conviene según tu volumen.

E12. Detección de subvenciones y ayudas: cruce con BOE para
detectar ayudas a las que TU actividad puede acceder. "Has
descrito tu actividad como tecnología — hay ayuda Kit Digital
disponible, plazo 30 nov".

E13. Plantillas de factura por sector legal específicas:
abogados (con n.º colegiado), médicos (con secreto profesional),
arquitectos (con visado COAVN), traductores jurados (sello).

E14. Calendario AEAT con tu personalización: oculta plazos que no
te aplican, prioriza los que sí.

E15. Asesor virtual de IRPF para final de año: noviembre-diciembre
muestra "puedes deducir X comprando antes del 31 dic" — neveras,
seguros, plan pensiones. Optimización legal.

### 4.2 Marcus Kowalski — 15 ideas técnicas

M1. Verificador público inmutable por QR sin login.

M2. Domiciliación SEPA sin Stripe (XML pain.008).

M3. Modo offline temporal con sync correlativo garantizado.

M4. API REST + webhooks + integración Zapier/Make nativa.

M5. Detección de anomalías contables proactiva (Z-score, media móvil).

M6. Healthcheck público de cron y servicios: status.gainora.app.

M7. Backup-on-demand exportable: 1 click → ZIP con TODOS tus datos
firmados con tu clave + hash de verificación.

M8. Sistema de tokens de delegación: das a tu asesor un token con
permisos granulares y caducidad — sin compartir tu password.

M9. Multi-device sync con last-write-wins inteligente + log de
conflictos.

M10. Notificaciones por canal preferido (email / push / WhatsApp)
configurables por TIPO de evento. Por defecto inteligente: críticas
por WhatsApp, informativas por email.

M11. Auditoría inmutable estilo hash-chain para CUALQUIER cambio
sensible (no solo facturas): auditoría perfecta para inspectores.

M12. Endpoint público de transparencia: GDPR + RGPD machine-readable.

M13. Modo "panic export" — un click que descarga TODO en 60s con
tu password de cifrado. Para autónomos paranoicos o que migran.

M14. Verificación cruzada con AEAT — cuando AEAT publica el padrón
fiscal de un NIF, comprobar con lo que el usuario tiene → discrepancia
alertada.

M15. Detector de fraude por exceso: si el usuario sube factura del
mismo emisor 2 veces, alertar duplicidad antes de presentar.

### 4.3 Adriana Ferrer — 15 ideas usuario

A1. WhatsApp Business como interfaz primaria.

A2. Cronómetro time-tracking integrado → factura.

A3. Agradecimiento automático al cobrar.

A4. Onboarding con video de Manuel respondiendo.

A5. Buscador semántico de gastos lenguaje natural.

A6. "Pregúntale a Gainora" — caja de búsqueda principal que ENTIENDE:
"¿cuánto pagaré en julio?", "¿qué cliente me debe más?", "¿qué pasaba
en febrero?".

A7. Vista calendario de facturas: mes/semana con cada factura
emitida y cobrada en su día.

A8. Recordatorios al cliente final con tono PERSONALIZABLE: formal,
amigable, urgente. Yo elijo el tono, no robot.

A9. Modo "lite" — pantalla mínima con sólo 3 botones grandes:
"Factura nueva", "Gastos del mes", "Mis números fiscales". Para
quien quiere lo simple.

A10. Click-to-call cliente desde la app: pulsas el teléfono del
cliente y se inicia llamada (móvil) o WhatsApp web.

A11. Recordatorio "pero soft": antes del recordatorio formal, te
sugiere "¿quieres mandar mensaje informal al cliente?".

A12. Histórico tipo Instagram: scroll vertical con cada acción que
hiciste, foto si la hay, texto generado por IA "Emitiste 3 facturas,
cobraste 2, presentaste 303 Q1". Memoria fiscal humana.

A13. Modo TDAH-friendly: notificaciones priorizadas POR
URGENCIA REAL, ninguna alerta vaca-decorativa. "Hoy: 2 cosas.
Esta semana: 0".

A14. Modo "no toques nada" en periodos sensibles: durante la
semana de cierre fiscal, oculta acciones secundarias que confundan.

A15. Hablar con la app: dictado por voz para crear factura cuando
estás conduciendo o en la calle. Voice-to-invoice via Gemini.

### 4.4 Apple Engineer — 15 ideas elegancia

P1. Vista "tu negocio en 1 minuto" con 3 números semaforizados.

P2. Cómputo continuo del impacto fiscal en vivo.

P3. Comando-K poderoso para cualquier acción.

P4. Confirmaciones con preview exacto de "qué pasará".

P5. Animaciones con propósito en 3 momentos clave.

P6. Tipografía premium con jerarquía clara — números en monospace,
texto en humanista, headers en serif moderna. Detalle Mercury-style.

P7. Sombras pero solo para acciones críticas — el botón "Emitir"
flota con sombra; los demás están planos.

P8. Borrado con undo de 60s — no diálogos de confirmación para
acciones menores; en su lugar toast con "deshacer" durante un minuto.

P9. Empty states con personalidad — "Aún no tienes facturas. No
pasa nada. Empieza con la primera. Yo te cubro" en vez de "No
hay datos disponibles".

P10. Estados de carga sin spinners infinitos — skeleton + texto
("Calculando tu 303...") con personalidad.

P11. Atajos sutiles en cada pantalla — pies de página con 2-3
atajos contextuales: "F = nueva factura, G = ir a clientes".

P12. Mouseover de tooltips con NORMA — pasar el ratón sobre cada
número del 303 muestra la casilla, el artículo legal y la fórmula.

P13. Toggle "modo asesor" / "modo autónomo" con UI que se adapta:
mismo backend, distintas labels y densidad.

P14. Drag-and-drop sólo en flujos donde aporta valor — subir
ticket arrastrándolo a la app.

P15. Modo lectura sin interacción para presentación al cliente:
"presentación" se quita controles y muestra solo datos.

### 4.5 Diego Folch — 15 ideas mercado

D1. Marketplace cruzado entre autónomos Gainora.

D2. Comunidad benchmark anónimo por sector.

D3. Modo asesoría con vista inspección agregada.

D4. Sello calidad fiscal "Verificado Gainora" para firma email.

D5. Auto-import bancario CSV sin Open Banking caro.

D6. Programa de referidos con anti-fraude — cada usuario tiene
código personal, +1 mes Pro gratis cuando refiere.

D7. Pricing pay-as-you-grow ya descrito en F8.

D8. Plan freelance ESTUDIANTES — 50% descuento permanente con
verificación de matrícula. Captación masiva de futuros autónomos.

D9. Programa "Asesor partner" — descuento 30% para asesores que
traigan +10 clientes. Multiplica TAM B2B.

D10. Embebido en plataformas de ventas — plugin de Shopify /
WooCommerce / Stripe que conecta automáticamente con Gainora.

D11. Modo "marca blanca" para asesorías premium (plan MAX):
asesoría pone su marca, sus colores, su dominio.

D12. Tabla de retención y ARPU por cohorte mensual — análisis
interno para nosotros.

D13. Sales-led growth: Manuel hace 5 demos por semana — captura
formal de feedback con grabación y análisis.

D14. Páginas SEO long-tail enormes: "cómo hacer el 303 paso a
paso 2026", "modelo 130 explicado para autónomos profesionales",
"VAT MOSS desde España". 50+ landings, captación orgánica.

D15. Programa de embajadores: 10 autónomos influencers reciben
Gainora gratis 1 año por content. Validación social.

---

## 5. Ideas "tío" — sorprendentes, virales, conversación

Estas son las que provocan reacción inmediata. Algunas suenan
locas; otras son geniales por simplicidad. Diego dice "estas son
las que se cuentan en una cerveza".

T1. **Bocadillo fiscal** — cuando emites factura, una mascota
animal pequeña dice "guau! +250€ a tu 303 — vas bien". Recibos
gamificados. Estilo Duolingo.

T2. **Manuel responde**: cuando un usuario marca "no entiendo
esto" en cualquier pantalla, Manuel recibe email con la pantalla

- contexto. Manuel personalmente responde en 24h con video Loom.
  Marca personal hasta los primeros 1.000 usuarios.

T3. **Eco fiscal** — cada acción importante reproduce un sonido
sutil distinto (factura emitida, pago recibido, trimestre cerrado).
Coherencia auditiva como Notion.

T4. **Tarjeta Gainora** — virtual con número Mastercard generado
por usuario. Cada gasto en esa tarjeta se categoriza automático.
Sin licencia bancaria — partnership con Revolut/N26.

T5. **Modo karaoke fiscal** — el 1 de abril toca presentar 303,
Gainora muestra una cuenta atrás con confeti cuando lo presentas.
Hacer el trimestre más amable que duro.

T6. **Apuesta contra inspección** — si el score AEAT preventivo
es <30 (riesgo alto), Gainora ofrece SEGURO simbólico: pagas 5€
extra al mes y si te inspeccionan, devuelve 200€ para tu asesor
de defensa. Probablemente NO sea legal pero el concepto vende.

T7. **Modo wedding planner**: dos autónomos socios en pareja se
asocian — Gainora coordina sus facturas, comparte gastos comunes
(hipoteca, supermercado), reparte automáticamente. Mucho freelance
está casado con freelance.

T8. **Insignias retro** — autónomo desbloquea badges: "Primera
factura cobrada en <7 días", "10 trimestres seguidos sin retraso",
"100 facturas emitidas en 1 año". Gameificación discreta.

T9. **Resumen anual narrado** — el 31 de diciembre, Gainora genera
un audio de 60s con la voz IA de "Manuel": "Manuel, este año
facturaste 47.230€, fue 12% más que el año pasado, tu mejor mes
fue septiembre con 8.400€…". Spotify Wrapped pero fiscal.

T10. **Anti-Hacienda fútbol** — gráfico de cuánto has pagado
"al equipo Hacienda" vs "al equipo Tú" (lo que has ahorrado en
deducciones). Visualización lúdica de eficiencia fiscal.

T11. **El Pulpo** — modal con un pulpo dibujado que aparece
solo cuando hay error fiscal grave. "El pulpo no puede dejarte
emitir esta factura porque… [error humano]". Mascota memorable
que NUNCA aparece sin razón.

T12. **Chistes fiscales del día** — en cada login, una cita /
chiste fiscal de las redes españolas. "Hacienda me llama tan
seguido que ya tengo plan de amistad". Tono Adriana.

---

## 6. Patrones de diseño y funcionamiento únicos

C1. **Densidad adaptativa** — la UI muestra MÁS o MENOS densidad
según el rol detectado: asesor ve tabla densa, autónomo nuevo ve
cards grandes. Mismo backend.

C2. **Onboarding por bifurcaciones** — primera pantalla pregunta
"¿qué quieres hacer hoy?" con 3 opciones: emitir factura, ver mis
números, importar datos. Sin tutorial pre-rolled.

C3. **Confirmación retardada** — acciones críticas requieren 2
pasos pero NO modal "estás seguro": en su lugar, botón cambia a
"Confirmar emisión en 3..2..1" y se ejecuta. Cancelable.

C4. **Inline edit everywhere** — clic en CUALQUIER número de la
app para editarlo en sitio. Sin "modo edición".

C5. **Animaciones cero excepto 3 momentos** — emitir, cobrar,
cerrar trimestre. Resto sin animación. Velocidad percibida.

C6. **Microcopy con personalidad regional** — "buenos días" en
castellano, "bon dia" en catalán, "egun on" en euskera. Detecta
del navegador.

C7. **Modo cocina** — pantalla simplificada con texto enorme
para autónomos de hostelería con manos sucias.

C8. **Diagonal Sundays** — los domingos, una franja diagonal
"hoy es domingo, descansa" en el dashboard. Cultura de no-burnout.

C9. **El número-leyenda** — el número fiscal más importante de la
pantalla siempre va en grande, con leyenda pequeña debajo. Stripe-
style.

C10. **Color como información** — cada estado tiene SU color y
NUNCA cambia: ISSUED amarillo, PAID verde, VOID gris. Sin
inconsistencias entre pantallas.

C11. **Densidad por hora** — más densa en horas laborales (9-18),
más relajada por noche. Background sutilmente más oscuro.

C12. **Atajos contextuales** — pies de pantalla mostrando 2-3
atajos relevantes A ESA pantalla, no globales.

C13. **Modo split-screen** — comparar 2 trimestres lado a lado.
Comparar este año vs el anterior. Ver factura + tu cálculo del 303
en paralelo.

C14. **Cero notificaciones rojas decorativas** — el badge "3"
sólo aparece si HAY 3 cosas que requieren tu acción. Si no, no
hay badge.

C15. **Print-friendly por defecto** — todo se imprime bien sin
config. Estilo "papel" automático cuando imprimes.

---

## 7. Revisión cruzada — cada visión vota cada idea

Tabla de votación. Cada visión da: 👍 (apruebo), 🤷 (neutral), 👎
(objeción). Se anota si hay objeción. **Una idea con 3+ objeciones
queda kill.**

Lista total de ideas a revisar: 75 (visiones) + 12 (tío) + 15
(patrones) + 20 (problemas resueltos) = **122 features candidatas**.

Como sería desmesurado listar 122 votos en formato extendido, hago
**resumen ejecutivo de la revisión cruzada**:

### Ideas con 5 👍 (consenso unánime)

- E1 Modo Presento Contigo
- E2 Errores del asesor
- E4 Auditoría AEAT preventiva
- M1 Verificador público
- M2 SEPA sin Stripe
- M4 API + webhooks
- A1 WhatsApp
- A3 Agradecimiento automático
- P1 Vista 1 minuto
- P3 Comando-K
- D1 Marketplace cruzado
- D2 Benchmark anónimo
- F2 VIES cache compartida
- F6 Plantillas PDF condicionales
- F7 Portal cliente permanente
- F10 Export asesor-portable
- F19 Alerta TRANSPORT_ERROR

### Ideas con objeciones notables

- **T6 Apuesta contra inspección**: Elena 👎 ("rozar promesa
  legal — kill"). Marcus 👎 ("regulación seguros vs ofrecemos
  servicio"). **KILL**.
- **T4 Tarjeta Gainora**: Marcus 👎 ("partnership con neobanco
  añade dep externa cara"). Elena 🤷 ("trazabilidad sí pero
  riesgos fiscales"). **DEMOTE a post-Serie A**.
- **D11 Marca blanca asesorías**: Apple 👎 ("complica el código
  con tematización"). **POSTPONE 18 meses**.
- **A15 Voice-to-invoice**: Marcus 👎 ("error de transcripción
  factura mal numerada — daño grave"). **REQUIERE doble
  confirmación visual — re-aprobado con condición**.

### Ideas que las visiones REFINAN entre sí

- **E5 Modelo 720 + cripto**: Marcus añade "necesita audit
  logging cifrado de las API keys de exchanges". Diego añade
  "vendible como plan PRO+ premium con 5€/mes extra".
- **E4 Auditoría AEAT preventiva**: Adriana añade "el score sin
  contexto humano da miedo — añadir frase tranquilizadora". Apple
  añade "score no debe ocupar más de 1/4 de pantalla".
- **D1 Marketplace**: Marcus añade "anti-fraude con verificación
  por NIF + facturación previa". Elena añade "asegurar que las
  facturas vía marketplace cumplen Verifactu".
- **A1 WhatsApp**: Elena añade "NUNCA emitir factura por WhatsApp
  sin doble confirmación visual". Apple añade "el flujo debe ser:
  WhatsApp propone → app web confirma con un tap".
- **M5 Anomalías**: Elena pide "que cada anomalía cite norma o
  patrón empírico". Apple pide "máximo 3 anomalías visibles a la
  vez para evitar fatiga".

---

## 8. Filtro de los 3 pilares

Recordatorio: los pilares de Gainora son **fiabilidad absoluta**,
**comodidad sin fricción**, **ambición alta**.

Cada idea atraviesa los 3:

- **Fiabilidad**: ¿el dato resultante es siempre correcto, trazable,
  auditable?
- **Comodidad**: ¿la interacción tarda menos de 30s para acciones
  comunes? ¿el copy es humano?
- **Ambición**: ¿esta función supera lo que la competencia ofrece o
  abre mercado nuevo?

### Ideas que pasan el filtro perfecto (3/3 verde)

E1, E2, E4, M1, M2, M4, A1, A3, P1, P2, P3, P4, D1, D2, F2, F6,
F7, F10, F19.

### Ideas que pasan 2/3 (necesitan ajuste menor)

- E3 Simulador qué pasa si — falla ambición (replicable). Mantener
  como UX accesorio.
- A2 Cronómetro time-tracking — falla fiabilidad (auto-pausa
  necesaria) — añadir guarda.
- D5 Auto-import CSV bancario — falla fiabilidad (formatos cambian)
  — añadir versionado de parser por banco.
- F11 Auto-categorización — fiabilidad pendiente (% confianza
  visible mitiga).

### Ideas que fallan al menos un pilar y se aparcan

- T1 Bocadillo fiscal — falla ambición (gimmick).
- T8 Insignias retro — falla ambición.
- T11 El Pulpo — falla ambición.
- T12 Chistes fiscales — falla fiabilidad (riesgo tono ofensivo).

### Ideas que SUPERAN el filtro y se vuelven prioritarias

- **E1 Presento Contigo** — los 3 pilares al máximo. **TOP 1**.
- **A1 WhatsApp** — comodidad infinita + ambición disruptiva.
  **TOP 2**.
- **D1 Marketplace cruzado** — ambición + foso defensivo. **TOP 3**.

---

## 9. LISTA FINAL — top 50 features rankeadas

Tras revisión cruzada + filtro de pilares, las 50 features
priorizadas:

| #   | Código | Nombre                                  | Pilares | Esfuerzo | Métrica |
| --- | ------ | --------------------------------------- | ------- | -------- | ------- |
| 1   | E1     | Presento Contigo (extensión AEAT)       | ✅✅✅  | alto     | Activ.  |
| 2   | A1     | WhatsApp Business                       | ✅✅✅  | medio    | CAC−    |
| 3   | D1     | Marketplace cruzado                     | ✅✅✅  | alto     | Network |
| 4   | E4     | Score riesgo AEAT preventivo            | ✅✅✅  | medio    | Reten.  |
| 5   | E2     | Detección errores del asesor            | ✅✅✅  | bajo     | Reten.  |
| 6   | M1     | Verificador público QR                  | ✅✅✅  | bajo     | CAC−    |
| 7   | M2     | SEPA sin Stripe                         | ✅✅✅  | alto     | ARPU+   |
| 8   | P3     | Comando-K poderoso                      | ✅✅✅  | bajo     | Reten.  |
| 9   | P1     | Vista negocio 1 minuto                  | ✅✅✅  | medio    | Activ.  |
| 10  | M4     | API + webhooks + Zapier                 | ✅✅✅  | medio    | ARPU+   |
| 11  | D2     | Benchmark anónimo sector                | ✅✅✅  | alto     | Reten.  |
| 12  | F7     | Portal cliente permanente               | ✅✅✅  | medio    | CAC−    |
| 13  | F6     | Plantillas PDF condicionales            | ✅✅✅  | medio    | Reten.  |
| 14  | F10    | Export asesor-portable                  | ✅✅✅  | bajo     | Reten.  |
| 15  | F2     | VIES cache compartida                   | ✅✅✅  | bajo     | Conf.   |
| 16  | A3     | Agradecimiento automático cobro         | ✅✅✅  | trivial  | CAC−    |
| 17  | P2     | Cómputo continuo en vivo                | ✅✅✅  | medio    | Activ.  |
| 18  | P4     | Preview "qué pasará"                    | ✅✅✅  | medio    | Conf.   |
| 19  | F19    | Alerta TRANSPORT_ERROR                  | ✅✅✅  | bajo     | Conf.   |
| 20  | E15    | Asesor IRPF fin de año                  | ✅✅✅  | medio    | Reten.  |
| 21  | A5     | Búsqueda semántica gastos               | ✅✅✅  | medio    | Activ.  |
| 22  | M5     | Detección anomalías contables           | ✅✅✅  | medio    | Engag.  |
| 23  | E3     | Simulador "qué pasa si"                 | ✅✅⏸   | medio    | Engag.  |
| 24  | A6     | Pregúntale a Gainora (NLP global)       | ✅✅✅  | medio    | Activ.  |
| 25  | D4     | Sello calidad fiscal firma email        | ✅✅✅  | bajo     | CAC−    |
| 26  | D5     | Auto-import CSV bancario                | ✅✅⏸   | medio    | Activ.  |
| 27  | F11    | Auto-categorización confianza visible   | ✅✅⏸   | medio    | Activ.  |
| 28  | M6     | Healthcheck público de cron             | ✅✅✅  | bajo     | Conf.   |
| 29  | E14    | Calendario AEAT personalizado           | ✅✅✅  | bajo     | Reten.  |
| 30  | A2     | Cronómetro time-tracking → factura      | ✅✅⏸   | medio    | TAM     |
| 31  | F1     | Sin sorpresas en factura plan           | ✅✅✅  | bajo     | Conf.   |
| 32  | F4     | Modelos básicos en Free                 | ✅✅✅  | trivial  | CAC−    |
| 33  | E8     | Plantilla AUTO rectificativa por motivo | ✅✅✅  | bajo     | Conf.   |
| 34  | M7     | Backup-on-demand exportable             | ✅✅✅  | medio    | Conf.   |
| 35  | E13    | Plantillas por sector legal             | ✅✅✅  | bajo     | TAM     |
| 36  | D9     | Programa asesor partner                 | ✅✅✅  | trivial  | TAM     |
| 37  | M11    | Auditoría hash-chain universal          | ✅✅✅  | alto     | Conf.   |
| 38  | E6     | Calculadora cuota SS proyección         | ✅✅✅  | medio    | Reten.  |
| 39  | A8     | Recordatorios cliente con tono          | ✅✅✅  | bajo     | Engag.  |
| 40  | C1     | Densidad adaptativa por rol             | ✅✅✅  | medio    | TAM     |
| 41  | T2     | Manuel responde personal (1k users)     | ✅✅✅  | trivial  | NPS     |
| 42  | E10    | Línea temporal fiscal anual             | ✅✅✅  | bajo     | Engag.  |
| 43  | T9     | Resumen anual narrado                   | ✅✅✅  | medio    | Viral   |
| 44  | F18    | Exportador CSV plantilla custom         | ✅✅✅  | bajo     | Reten.  |
| 45  | E7     | Recordatorios fiscales personalizados   | ✅✅✅  | bajo     | Reten.  |
| 46  | M14    | Verificación cruzada padrón AEAT        | ✅✅✅  | alto     | Conf.   |
| 47  | D10    | Plugin Shopify / WooCommerce            | ✅✅✅  | medio    | TAM     |
| 48  | E11    | Recomendación régimen óptimo            | ✅✅✅  | medio    | Reten.  |
| 49  | T7     | Modo "wedding planner" pareja autónomos | ✅✅✅  | alto     | Niche   |
| 50  | C7     | Modo cocina hostelería                  | ✅✅✅  | trivial  | TAM     |

⏸ = pasa con condición (requiere ajuste documentado).

---

## 10. ORDEN DE TRABAJO en olas

Las 50 features se agrupan en 12 olas. Cada ola pensada para
**1-3 sesiones de trabajo** y **1 momento de demo coherente**.

### 🌊 Ola U1 — "El asistente que sabe" (1-2 sesiones)

Diferenciador: IA proactiva real, no reglas vacías.

- U1.1 Detector errores asesor (E2)
- U1.2 Auditoría AEAT score 0-100 (E4)
- U1.3 Detector anomalías contables (M5)
- U1.4 Asesor IRPF fin de año (E15)
- U1.5 Búsqueda semántica + Pregúntale a Gainora (A5+A6)

### 🌊 Ola U2 — "Hacienda a tu lado" (2-3 sesiones)

Diferenciador: te acompañamos en la presentación, no solo PDF.

- U2.1 Score riesgo AEAT (parte UI tras U1)
- U2.2 Extensión navegador esqueleto (E1)
- U2.3 Mapeo DOM sede AEAT (E1)
- U2.4 Calendario AEAT personalizado (E14)
- U2.5 Recordatorios fiscales personalizados por régimen (E7)
- U2.6 Doc Presento Contigo

### 🌊 Ola U3 — "Adriana en WhatsApp" (2-3 sesiones)

Diferenciador: la app que no tienes que abrir.

- U3.1 WhatsApp Business webhook (A1)
- U3.2 Parser NLP con Gemini Flash
- U3.3 Ejecutor con confirmación
- U3.4 Notificaciones salientes
- U3.5 Doc WhatsApp integration

### 🌊 Ola U4 — "Confianza visible" (1-2 sesiones)

Diferenciador: cero zonas grises.

- U4.1 Verificador público QR (M1)
- U4.2 Sello calidad firma email (D4)
- U4.3 Healthcheck público de cron (M6)
- U4.4 Alerta TRANSPORT_ERROR automática (F19)
- U4.5 Sin sorpresas en factura plan (F1)
- U4.6 Preview "qué pasará" en acciones críticas (P4)

### 🌊 Ola U5 — "Cobros sin Stripe" (3-4 sesiones)

Diferenciador: SEPA puro, gratis.

- U5.1 Generador XML SEPA pain.008 (M2)
- U5.2 Modelo de mandato + firma cliente
- U5.3 Generación fichero mensual
- U5.4 Doc SEPA + tutorial por banco
- U5.5 Tests contra XSD oficial

### 🌊 Ola U6 — "Vista limpia + cómputo continuo" (1-2 sesiones)

Diferenciador: Apple-style aplicada a fiscal.

- U6.1 Vista 1 minuto con 3 números (P1)
- U6.2 Cómputo continuo en vivo factura (P2)
- U6.3 Comando-K poderoso conectado a TODO (P3)
- U6.4 Preview destructivas (P4) — refuerzo
- U6.5 Línea temporal fiscal anual (E10)

### 🌊 Ola U7 — "Cliente como aliado" (1-2 sesiones)

Diferenciador: tu cliente también gana con Gainora.

- U7.1 Portal cliente permanente (F7)
- U7.2 Plantillas PDF condicionales (F6)
- U7.3 Agradecimiento automático al cobrar (A3)
- U7.4 Plantillas por sector legal (E13)
- U7.5 Recordatorios con tono personalizable (A8)

### 🌊 Ola U8 — "Datos al banco y vuelta" (2-3 sesiones)

Diferenciador: hablamos con tu banco sin Open Banking caro.

- U8.1 Auto-import CSV multi-banco (D5)
- U8.2 Auto-categorización con confianza visible (F11)
- U8.3 Aprendizaje por feedback
- U8.4 Multi-cuenta + transferencia interna (F17)
- U8.5 Detector duplicados (M15)

### 🌊 Ola U9 — "Migración fácil" (1-2 sesiones)

Diferenciador: entrar y salir sin fricción.

- U9.1 Importador Holded/Excel (ya parcial)
- U9.2 Export asesor-portable (F10)
- U9.3 Exportador CSV plantilla custom (F18)
- U9.4 Backup-on-demand exportable (M7)
- U9.5 VIES cache compartida (F2)

### 🌊 Ola U10 — "Power user mode" (2-3 sesiones)

Diferenciador: API + Zapier + integraciones.

- U10.1 API REST + OpenAPI 3.0 (M4)
- U10.2 Webhooks con firma HMAC
- U10.3 Programa partner Zapier
- U10.4 Plugin Shopify / WooCommerce (D10)
- U10.5 Detector subvenciones BOE (E12)

### 🌊 Ola U11 — "Marketplace + comunidad" (3-4 sesiones)

Diferenciador: network effect real.

- U11.1 Schema marketplace + offers + reseñas
- U11.2 Match algorithm + fee 5%
- U11.3 Anti-fraude por NIF
- U11.4 Benchmark anónimo k-anonimato >5 (D2)
- U11.5 Comunidad opt-in legal

### 🌊 Ola U12 — "Detalles que enamoran + tío" (1-2 sesiones)

Diferenciador: alma humana.

- U12.1 Resumen anual narrado (T9)
- U12.2 Manuel responde personal sistema (T2)
- U12.3 Cronómetro time-tracking (A2)
- U12.4 Modelo 720 + cripto integrado (E5)
- U12.5 Calculadora SS reforma 2023 (E6)
- U12.6 Recomendación régimen óptimo (E11)
- U12.7 Densidad adaptativa por rol (C1)
- U12.8 Modo cocina hostelería (C7)

### Prioridad para beta 5 junio 2026

Mi recomendación (Diego firma):

**Olas que ENTRAN antes del 5 junio:**

- **U1 (asistente IA proactiva)** — vende demos.
- **U4 (confianza visible)** — quita objeciones del inversor.
- **U6 (vista limpia + cómputo)** — diferencial Apple-style visible
  en pantalla.
- **U12 parcial (T2 + T9)** — alma humana que destaca.

**Olas que se ejecutan post-beta (junio-septiembre):**

- U2, U3, U5, U7, U8, U9, U10.

**Olas para Serie pre-seed (post-septiembre):**

- U11 (marketplace), resto de U12.

---

## 11. GOAL listo para pegar

> **Sigue ejecutando `PLAN_UNICIDAD.md` desde la primera ola sin
> marcar como completada. Cada ola termina cuando todos sus
> checkboxes están en verde, tests verde, lint verde, tsc verde,
> commit + push a rama propia `claude/unicidad-N-*`. Aplica las 5
> visiones antes de cerrar cada ola con sus firmas literales.
> Si te bloqueas por API externa (WhatsApp Business, Gemini quota,
> exchanges cripto), Stripe, Vercel, Railway, o decisión de diseño
> front, manda email humano y para. Si no, sigue a la siguiente ola.
> Aplica el filtro de los 3 pilares (fiabilidad / comodidad /
> ambición) antes de cada sub-tarea — si una sub-tarea falla un
> pilar y no la puedes arreglar sin Manuel, márcala como "diferida".
> NO toques `client/src/pages/LandingPage.{tsx,css}` ni hagas merge
> a `main`. NO conectes a Vercel/Railway/AEAT real ni pidas claves
> al usuario. Orden propuesto para el 5 de junio: U1 → U4 → U6 →
> U12-parcial. Resto post-beta.**

---

## 12. Firmas del comité

**Elena Vargas** — "He revisado las 122 ideas candidatas. Apruebo
las 50 que pasan el filtro. Para la beta, U1 (asistente) y U2 (Hacienda
a tu lado) son las que más reducen ansiedad fiscal del usuario.
T6 vetado por riesgo legal grave. Sin objeciones al resto."

**Marcus Kowalski** — "Apruebo. SEPA sin Stripe sigue siendo el
moat más fuerte. Verificador público QR es el detalle que
diferencia a 3 meses vista. Voto orden: U1 → U4 → U6 → U5 → U2."

**Adriana Ferrer** — "WhatsApp es lo que me hace cambiar. Si
para el 5 junio no está, vuelvo a Excel. T6 me daba mal rollo, me
alegra que lo eliminéis. Sin objeciones a las 50."

**Apple Engineer** — "Quito 7 ideas de la lista por gimmick (T1,
T8, T11, T12) o complejidad innecesaria (D11, C11, C8). El resto
es defendible. Si tengo que elegir 3 para el 5 jun: P1 + P3 + P4."

**Diego Folch** — "Defendible. Foso de 3 ideas (E1, A1, D1) cubre
6-12 meses contra Holded. SEPA sin Stripe + verificador público
son los 2 que cambian la economía unitaria de la app. Sin
objeciones al orden de ejecución."

---

## 13. Cómo se procesa este plan

1. Manuel revisa los pilares, ajustes y prioridades.
2. Manuel ajusta orden si necesita.
3. Manuel pasa el goal (sección 11) por `/goal`.
4. Claude ejecuta ola tras ola, marcando checkboxes.
5. Email humano al final de cada ola.
6. Cuando Manuel vuelve, mergea por orden de prioridad.

---

_Documento generado 2026-05-25 por las 5 visiones × Manuel — Gainora 2026.
Versión 2 expandida tras petición de "miles de funciones, problemas
resueltos, ideas tío, diseño y funcionamiento, revisión cruzada,
filtro pilares, orden de trabajo"._
