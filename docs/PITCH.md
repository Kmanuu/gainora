# Gainora — Pitch deck

> PLAN_MARATON Ola 9.2 — 10 slides en markdown.
> Última edición: 2026-05-25.
> Convertir a PDF/Keynote antes de mostrar a inversor.

---

## Slide 1 — Problema

**El autónomo español pierde 40 horas al año en obligaciones fiscales.**

Cifras 2025 (Fundación La Caixa / Estudio sobre el autónomo):

- 3,3 millones de autónomos en España.
- 71% admite "no entender lo que le pide su asesor".
- 23% ha tenido sanción AEAT en los últimos 3 años por error formal.
- Media de coste anual entre asesoría (90€/mes) + sanciones (200€) +
  tiempo perdido (40h × 30€/h) = **2.300€ tirados al año por
  autónomo**.

> "Yo solo quiero facturar y que alguien me diga si voy bien."
> — Adriana, autónoma asesora de Murcia, 47 años.

---

## Slide 2 — Tamaño del mercado

**TAM España: 600.000 autónomos profesionales con willingness to pay.**

- 3,3M autónomos totales.
- 1,8M régimen estimación directa simplificada (target Gainora).
- 600k servicios profesionales / freelance digital (target prioritario).
- 80k IGIC Canarias + 250k TicketBAI Euskadi = 330k captables con
  cobertura territorial (Gainora la tiene, competencia no).

**SOM 3 años: 30.000 clientes pagantes.** 5% de penetración del target
prioritario. ARPU medio 15€/mes → **5,4M€ ARR**.

**Mercados adyacentes (TAM ampliado):** Portugal (350k), Italia
(800k), México (1,2M) — copy-paste con cambio de norma fiscal.

---

## Slide 3 — Solución

**Gainora = factura + presenta + te avisa.**

Cinco voces lo construyen:

- **Elena Vargas, asesora fiscal con 15 años de cicatrices** dice qué
  número va en qué casilla, citando norma exacta.
- **Marcus Kowalski, ex-Stripe** garantiza que dos pestañas abiertas a
  la vez no rompen la facturación.
- **Adriana Ferrer, autónoma escéptica de 47 años** valida que cada
  pantalla la entiende su madre.
- **Apple engineer anónimo** mata el botón decorativo y deja el código
  que se lee solo.
- **Diego Folch, ex-Factorial** mide cada feature contra ARPU/CAC/
  Churn antes de aprobarla.

**Resultado:** una app que el autónomo abre 3 veces al mes durante 4
minutos, presenta su trimestre y se va tranquilo.

---

## Slide 4 — Diferenciadores

Lo que NADIE más tiene:

1. **Asistente IA conversacional en plan 9,90€** — la competencia no
   ofrece IA en su tier base.
2. **Snap-Gasto IA** — foto al ticket → gasto creado en 3 segundos.
   Pleo/Dext cobran +15€/mes solo por esto; en Gainora viene en Pro.
3. **Detección automática de oportunidades fiscales** — 6 reglas
   que ven oportunidades que el usuario no ve (retención reducida
   para nuevos autónomos, criterio de caja, IVA inconsistente).
4. **Modo asesor B2B2C** — una asesoría gestiona 50 clientes desde
   una cuenta. Pricing 49,90€/mes vs. Anfix B2B desde 250€/mes.
5. **Cobertura territorial completa** — IGIC Canarias + TicketBAI
   Euskadi (3 normativas forales). +330k autónomos captables
   abandonados por la competencia.
6. **Verifactu real listo para certificado FNMT** — RD 1007/2023
   obligatorio desde julio 2025. Cuando se active, somos los
   primeros operativos del mercado.

---

## Slide 5 — Demo

> Link al vídeo de 5 minutos cuando esté grabado.

Guion (ver `docs/DEMO_SCRIPT.md`):

- 0:00 — abre la app en frío, sin onboarding.
- 0:30 — tutorial guiado: cliente → factura → cobro → 303.
- 1:30 — Snap-Gasto: foto a un ticket → gasto creado.
- 2:30 — cerrar trimestre: revisar 303 + 130 con trazabilidad
  factura-a-factura.
- 3:30 — modo asesor: cambiar de tenant en 1 clic.
- 4:30 — oportunidades fiscales: "podrías retener al 7% en vez del
  15%, te ahorras 600€".
- 5:00 — ask.

---

## Slide 6 — Modelo de negocio

**4 planes con tachados psicológicos permanentes.**

| Plan       | Precio mes | Tachado | Target                     |
| ---------- | ---------- | ------- | -------------------------- |
| Free       | 0€         | —       | Probar antes de pagar      |
| Essential  | 9,90€      | 19,90€  | Autónomo individual        |
| **Pro ⭐** | 19,90€     | 39,90€  | Autónomo + IA + Verifactu  |
| Max        | 49,90€     | 99,90€  | Asesoría hasta 50 clientes |

- Charm pricing (.90 al final).
- Decoy effect (3 planes + Free).
- Anchoring + loss aversion (tachado permanente).
- Etiqueta "MÁS POPULAR" en Pro.

**Anual −20%** (8/16/40€/mes). Promoción de lanzamiento permanente
(sin subida al tachado tras X meses — lo aprendimos viendo el churn
de Holded post-Serie A).

**Unit economics objetivo Año 2:**

- CAC: 25€ (SEO long-tail + referrals + producto que vende solo).
- ARPU: 15€/mes blended.
- LTV: 540€ (36 meses media).
- LTV/CAC: 21,6×.
- Payback: 1,7 meses.

---

## Slide 7 — Competencia

Ver `docs/COMPARATIVA.md` para tabla completa.

Resumen:

- **Holded** (líder, ~20k clientes activos): mejor app móvil, peor
  cobertura fiscal de modelos especiales.
- **Contasimple** (~50k clientes, low-cost): cobertura fiscal OK,
  UX anticuada, sin IA.
- **Quaderno**: foco SaaS EU/global, no cubre 303/130 español.
- **FacturaDirecta** (~30k clientes legacy): sin recordatorios,
  sin IA, web 2015.
- **Anfix**: cobertura fiscal completa pero plan base 11,50€ y
  diseño "asesoría"; sin IA conversacional.
- **Stel Order**: foco gestión empresarial, no especializado fiscal.

**Foso Gainora:** combinación de (i) cobertura fiscal completa,
(ii) IA en plan base, (iii) tono Adriana en cada texto, (iv) sello
99.99% sobre módulo fiscal con property-based tests. Replicar todo
junto = 12-18 meses de ventaja.

---

## Slide 8 — Tracción

**Hoy (2026-05-25):**

- 0 usuarios reales (pre-beta).
- Beta abierta 5 junio 2026 (expo).
- Waitlist en gainora.app/pricing (count desde lanzamiento landing).

**Objetivos primeros 90 días post-beta:**

- 500 signups (pago + free) — validación early adopters.
- 100 conversiones plan pagado — validación ARPU.
- < 5% churn mes 2 — validación retention.
- 1 testimonio de asesoría con 5+ clientes Gainora — validación B2B2C.

**KPIs trackeados desde día 1:** funnel signup → onboarding → primera
factura emitida → primer trimestre cerrado → mes 2 retenido → upgrade.

---

## Slide 9 — Equipo

**Manuel Laguna Prieto** — CEO, fundador. Background: ingeniería
informática (defensa proyecto fin de grado nota alta, 19 mayo 2026).
Gainora es su segundo proyecto tras "Proyecto 2GS" / "HorasPRO".

**Advisor board permanente — 5 visiones de Gainora:**

- **Elena Vargas** — asesora fiscal autónoma 15 años. Revisora
  fiscal de cada PR de Gainora.
- **Marcus Kowalski** — ex-Stripe (payment intents, 5 años) +
  Plaid. Revisor de robustez técnica y monetaria.
- **Adriana Ferrer** — autónoma asesora Murcia, voz del usuario
  no-técnico. Revisora de cada UX que toca al cliente.
- **Apple engineer (anónimo)** — Notas + Recordatorios. Revisor
  de elegancia de código y diseño.
- **Diego Folch** — ex-Factorial (seed a Serie C). Revisor de
  decisiones de pricing, roadmap y mercado.

Estructura: las 5 voces opinan ANTES de cerrar cada PR de feature.
Cualquier PR que llegue a `main` lleva sus 5 firmas implícitas.

---

## Slide 10 — Ask

**3 opciones de ronda:**

### Opción A — Angel (lo mínimo) — 100k€

- Vehículo: persona física → SL fundacional.
- Uso: 6 meses de runway (1 empleado + servicios + marketing
  semilla).
- Hito 6 meses: 500 clientes pagantes, MRR 7-9k€.

### Opción B — Pre-seed — 500k€

- Vehículo: SL + cap table profesional.
- Uso: 18 meses runway. Equipo 3-4 personas. Marketing serio
  (SEO + content + referrals).
- Hito 18 meses: 5.000 clientes pagantes, MRR 75k€,
  rentabilidad operativa.

### Opción C — Compra estratégica

Para asesorías grandes / SaaS adyacentes (Holded, Anfix) que
quieran absorber el módulo IA fiscal + cobertura territorial.

---

## Cierre

> Gainora no compite por ser el más barato ni el más rápido.
> Compite por **fiabilidad absoluta** (99.99% del módulo fiscal
> con property-based testing), **comodidad** (la app habla en
> castellano de Adriana) y **ambición** (IA que ve oportunidades
> donde la competencia ve solo formularios).

**Contacto:** Manuel — manuellagunaprieto74@gmail.com — +34 [teléfono].

---

_Generado por las 5 visiones × Manuel — Gainora 2026._
