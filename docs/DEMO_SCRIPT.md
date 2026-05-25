# Demo script — 5 minutos cronometrados

> Guion para la beta del 5 junio 2026 y para demos a inversores en
> reunión presencial o Zoom. Ola 9.4 del PLAN_MARATON.

## Antes de empezar

- Abrir Gainora en una pestaña nueva (sin sesión previa).
- Tener listo el modo demo borrable (`tenant.settings.isDemoMode = true`).
- 1 cliente demo, 3 facturas demo, 2 gastos demo.
- Camera-ready: ventana del navegador maximizada, fondo limpio,
  pestañas adicionales cerradas.

---

## 0:00 — el problema (30 segundos)

**"Hoy un autónomo español pierde 40 horas al año en fiscal.**
**Cita Adriana de Murcia, 47 años, asesora autónoma:**
**'yo solo quiero facturar y que alguien me diga si voy bien'.**
**Eso hace Gainora."**

Mostrar la landing oscura con el hero `Tu trimestre, sin sustos`.

---

## 0:30 — onboarding en 60 segundos

Click en "Empezar gratis".

Tutorial guiado interactivo overlay paso a paso:

1. Crea tu primer cliente (`Demo Cliente SL` precompletado, basta enter).
2. Crea tu primera factura (`100€ + 21% IVA`, precompletado).
3. Marca como cobrada.
4. Ver el dashboard fiscal con los números reales.

Mensaje clave: **"En menos de un minuto, tu primer dato del 303 ya
está calculado."**

---

## 1:30 — Snap-Gasto (60 segundos)

Mostrar móvil (si demo en sala) o vista PWA del navegador.

Click en `+ Nuevo gasto` → opción `📸 Hacer foto`.

Subir foto de ticket de gasolina precargada.

Mostrar 3 segundos de spinner.

Aparece la preview con:

- Importe: 47,80€
- IVA: 8,30€
- Fecha: 2026-05-25
- Proveedor: Repsol Las Tablas
- NIF: A28019878

Mensaje clave: **"Pleo y Dext cobran 15€/mes solo por esto.
Aquí viene en el plan Pro de 19,90€."**

Click `Confirmar gasto` → aparece en el listado, foto adjunta como
justificante.

---

## 2:30 — cerrar trimestre (60 segundos)

Ir a `Resumen fiscal`. Mostrar:

- Modelo 303 trimestre actual con casillas rellenas.
- Botón `Ver desglose`. Click.
- Modal con factura-a-factura: cada número del 303 trazable a su
  origen.

Mensaje clave: **"Cuando Hacienda te pregunte 'de dónde sale este
487,32€', tú abres este modal y se lo enseñas. Trazabilidad total.
Es la diferencia entre Excel y un asesor virtual."**

Mostrar también el banner del calendario fiscal:
**"📅 20 de abril a 5 días: presenta el 303 Q1. Aquí tienes los
números preparados."**

---

## 3:30 — modo asesor (30 segundos)

Click en el selector del header → cambiar de tenant `Manuel Laguna`
a `Cliente Pedro García` en 1 segundo.

Mostrar el banner púrpura: **"Estás viendo los datos de Pedro García
como su asesor."**

Mensaje clave: **"Si eres asesoría, gestionas hasta 50 clientes desde
una cuenta. Sin reentrar credenciales. Anfix B2B cobra 250€/mes por
esto. Aquí 49,90€."**

---

## 4:30 — oportunidades fiscales (30 segundos)

Ir a la inbox de insights. Mostrar 2-3 tarjetas:

- **Crítica:** "Factura A0042 lleva 95 días vencida — considera
  monitorio o IVA por impagados (Art. 80.Cuatro LIVA)."
- **Advertencia:** "Más del 70% de tu facturación viene de un solo
  cliente — riesgo recalificación TGSS."
- **Información:** "Podrías estar reteniendo al 7% en vez del 15% —
  llevas 2 años como autónomo (Art. 95.1 RIRPF). Te ahorras 600€."

Mensaje clave: **"Esto es lo que la competencia no tiene. Gainora ve
cosas que el usuario no ve. Y cita la norma exacta."**

---

## 5:00 — ask (15 segundos)

**"Beta el 5 de junio en [evento]. Buscamos:**
**(a) primeros 500 autónomos beta-testers,**
**(b) angel de 100k€ para 6 meses de runway**
**(c) o asesoría grande que quiera modo white-label.**

**Manuel — manuellagunaprieto74@gmail.com. Demo en 30 minutos."**

---

## Backup: preguntas frecuentes anticipadas

**¿Y si Hacienda me ve algo raro?**
"Verifactu envía cada factura en tiempo real desde julio 2025.
Gainora ya lo cumple en cuanto subes tu certificado FNMT —
implementación legalmente conforme con RD 1007/2023."

**¿Y mis datos?**
"Cifrados at-rest con AES-256-GCM. Multi-tenant isolation testeado
con property-based testing. Backups verificados con restore real
(no solo 'se ejecuta el script')."

**¿Y si me equivoco?**
"Modo demo con datos ficticios borrables. Confirmaciones en cada
acción destructiva. Autosave de borradores cada 3 segundos. Si te
equivocas, hay rectificativas con asignación correcta al Q original
(no como otras apps que lo cargan al Q actual)."

**¿Cuánto cuesta migrar de Holded?**
"Importar Excel/CSV de Holded en 5 minutos. Sin contrato anual,
puedes cancelar en cualquier momento. Si te quedas, los primeros
3 meses con descuento garantizado para siempre."

**¿Y la IA cómo funciona, con OpenAI o qué?**
"Gemini Flash gratuito hasta 1.500 peticiones/día — suficiente para
plan Essential. En Pro/Max acceso ilimitado. Versión BYOK (bring
your own key) disponible para usuarios que quieran usar Claude o
GPT con su propia API key."

**¿Cuánto tiempo lleváis?**
"6 semanas activos. Sello 99.99% del módulo fiscal en mes 2. Beta
en mes 3. Es deliberadamente rápido — el equipo de las 5 visiones
opina en cada PR y eso evita iteraciones perdidas."

---

## Notas para el presentador

- Si la conexión va lenta, tener screenshots de los 5 pasos en
  Keynote / Loom de backup.
- Si preguntan precio en directo, abrir gainora.app/pricing en
  pestaña paralela.
- Si preguntan competencia, abrir `docs/COMPARATIVA.md` en pantalla.
- Si preguntan equipo, mencionar "advisor board permanente de 5
  voces — no son nombres pegados al deck, opinan en cada PR".
- Cronometrar: si vas por encima de 5:00, salta el modo asesor o
  las oportunidades. El Snap-Gasto SIEMPRE va (es el WOW).

---

_Versión 2026-05-25 — revisar antes de cada demo importante._
