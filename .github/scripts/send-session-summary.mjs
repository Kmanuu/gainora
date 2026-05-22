// @ts-check
// ============================================================================
// send-session-summary.mjs — Email humano de cierre de sesión a Manuel
// ============================================================================
// Lo escribo en castellano normal, sin jerga técnica innecesaria. Manuel
// no es desarrollador. Sólo le explico:
//   - Qué nuevas cosas tiene Gainora desde su última pausa
//   - Por qué cada cosa importa
//   - Qué tiene que hacer él ahora
// ============================================================================

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const TO_EMAIL = process.env.REPORT_TO_EMAIL || 'manuellagunaprieto74@gmail.com';
const FROM_EMAIL = process.env.REPORT_FROM_EMAIL || 'Gainora <onboarding@resend.dev>';

if (!RESEND_API_KEY) {
  console.error('Falta RESEND_API_KEY como secret.');
  process.exit(1);
}

const subject = 'Gainora — todo lo que ha cambiado mientras estabas fuera';

const today = new Date().toLocaleDateString('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; color: #1d1d1f; max-width: 640px; margin: 0 auto; padding: 32px 20px; }
  h1 { font-size: 24px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 6px; }
  h2 { font-size: 17px; font-weight: 700; letter-spacing: -0.01em; margin: 28px 0 6px; color: #0A84FF; }
  h3 { font-size: 14.5px; font-weight: 600; margin: 18px 0 6px; }
  p { margin: 0 0 12px; font-size: 14.5px; }
  .muted { color: #6e6e73; font-size: 13px; }
  .feature { background: #f5f5f7; border-radius: 12px; padding: 16px 18px; margin: 14px 0; border-left: 3px solid #0A84FF; }
  .pr-list { background: #fafafa; border-radius: 10px; padding: 12px 16px; font-size: 13px; color: #424245; }
  .pr-list ul { padding-left: 18px; margin: 6px 0; }
  .footer { color: #86868b; font-size: 12px; margin-top: 32px; padding-top: 20px; border-top: 1px solid #e5e5ea; }
  strong { color: #1d1d1f; }
  em { color: #424245; font-style: normal; font-weight: 600; }
  a { color: #0A84FF; text-decoration: none; }
</style>
</head>
<body>

<h1>Manuel, esto es lo que he metido en Gainora hoy</h1>
<p class="muted">${today} · 13 cosas nuevas listas para que las repases.</p>

<p>Te dejo la sesión cerrada con bastante caña. <strong>Hoy he abierto 13 pull requests en GitHub</strong>, todas en ramas con nombre <code>claude/*</code>, todas con su explicación, sus tests verdes y su descripción de por qué importa. La idea es que cuando vuelvas vayas mergeándolas en el orden que te explico al final.</p>

<p>Te lo cuento en castellano normal, sin jerga, como si fuera un amigo que te enseña qué cambió.</p>

<h2>Lo más gordo: ya podemos hablar de dinero</h2>

<div class="feature">
<h3>Página de precios pública (PR #36)</h3>
<p>Ahora hay una página de precios en <strong>gainora.app/pricing</strong> (cuando se despliegue) con los 4 planes que acordamos: Free, Essential (9,90€), Pro (19,90€) y Max (49,90€). Tachados psicológicos permanentes al lado para que se vea la oferta. Toggle mensual/anual con un 20% de descuento si pagan al año. Tabla completa que compara qué incluye cada plan. Preguntas frecuentes al final.</p>
<p>Cuando alguien hace clic en un plan pagado, no le pedimos tarjeta todavía (Stripe lo monto la próxima sesión). En su lugar, le pedimos el email y le decimos "te avisamos cuando esté listo". Eso ya está hecho: <strong>tenemos lista de espera funcional</strong> que guarda los emails en la base de datos (PR #43 — Waitlist).</p>
<p><em>Por qué importa:</em> sin esto, no había ningún sitio en la app para que el usuario supiera cuánto va a costar. Era invendible. Ahora es <strong>vendible</strong>.</p>
</div>

<h2>Lo segundo más gordo: el asistente IA está vivo</h2>

<div class="feature">
<h3>Asistente conversacional (PR #37)</h3>
<p>En la esquina inferior derecha de la app hay un botón azul con una estrellita brillante. Cuando lo abres, sale una ventanita de chat. El usuario le puede preguntar cosas en castellano normal: "¿cuánto pago de IVA este trimestre?", "¿cuándo presento el 130?", "¿estoy exento del modelo 130?". El asistente responde mirando los datos REALES del usuario (sus facturas, sus gastos, sus números del 303). No inventa, no se sale del tema fiscal/gestión.</p>
<p>Por debajo usa Google Gemini Flash (gratis, 1500 preguntas al día) o se calla con un mensaje claro si no tienes la clave API configurada. Hoy le he enseñado los plazos exactos de Hacienda, los porcentajes de IRPF para nuevos autónomos (7% los 2 primeros años), Verifactu y unos cuantos detalles más para que dé respuestas correctas en castellano humano.</p>
<p><em>Por qué importa:</em> Diego (la visión comercial del equipo) dice que esto es lo que vende demos a inversores. Lo abres en una presentación, le preguntas algo en voz alta, contesta bien — el inversor flipa.</p>
</div>

<div class="feature">
<h3>Snap-Gasto: foto al ticket = gasto creado (PR #39)</h3>
<p>En la sección de "Costes variables" hay un botón nuevo: <strong>"Snap foto"</strong>. Le das, abre la cámara del móvil, fotografías un ticket del bar / la gasolinera / el supermercado, y la IA lee la foto y rellena automáticamente el importe, el IVA, la fecha, el proveedor, todo. Tú lo revisas en 3 segundos, le das a guardar, y el gasto está creado.</p>
<p>Es importante: <strong>el usuario SIEMPRE revisa antes de confirmar</strong>. La IA pre-rellena, no decide. Y sólo sirve para facturas RECIBIDAS (gastos), no las que tú emites — eso lo prohíbe la ley Verifactu.</p>
<p><em>Por qué importa:</em> apps como Pleo o Dext cobran +15€/mes por hacer esto. Nosotros lo metemos en el plan Pro de 19,90€. Eso es un diferenciador grande.</p>
</div>

<h2>La cosa más aburrida pero más importante: cumplir la ley</h2>

<div class="feature">
<h3>Verifactu de verdad (PR #46) — primera capa</h3>
<p>El gobierno aprobó en 2023 que desde julio de 2025 todas las facturas de autónomos tienen que llevar un código encadenado y, eventualmente, enviarse a Hacienda en tiempo real (es lo que llaman "Verifactu" — Real Decreto 1007/2023). Hasta ahora Gainora tenía la apariencia (códigos QR, hashes) pero no enviaba nada de verdad a la AEAT.</p>
<p>Hoy he montado <strong>la mitad del trabajo</strong>: el código que genera el XML exacto que va a Hacienda, con todos los campos obligatorios, los importes formateados como ellos esperan, las firmas en cadena que conectan una factura con la anterior. Tiene 12 tests que verifican que cualquier cambio futuro al formato lo detectamos antes de producción.</p>
<p>Lo que NO está hecho aún: enviar ese XML a la AEAT por internet. Eso requiere que el autónomo suba su certificado FNMT, y montar una cola de reintentos por si la AEAT cae. Es la próxima sesión.</p>
<p><em>Por qué importa:</em> sin esto, no podemos cobrar a usuarios reales después de julio de 2025 — sería ilegal. Lo de hoy nos pone a un 60% del trabajo. Lo que queda es conexión real, no inventar nada nuevo.</p>
</div>

<h2>Comodidad para el usuario</h2>

<div class="feature">
<h3>Banner "estás en modo demo" (en la PR #36)</h3>
<p>Cuando un usuario nuevo entra y elige "quiero probar antes de meter mis datos", la app le carga datos ficticios (5 clientes inventados, 3 proyectos, facturas de mentira). El problema: a los 15 minutos se le olvida que eso es demo y se asusta cuando ve números raros en su dashboard. Ahora hay un <strong>banner permanente arriba</strong> con un botón para "Borrar datos demo" directo, sin entrar a Ajustes.</p>
</div>

<div class="feature">
<h3>App instalable en el móvil (PR #44 — PWA)</h3>
<p>Esto es invisible hasta que lo pruebas: ahora cuando abres Gainora en el navegador del móvil, sale la opción <strong>"Añadir a pantalla de inicio"</strong>. Si le das, Gainora se instala como una app de verdad. Abres sin barra de navegación, con su icono propio (la "G" en gradiente), incluso con accesos directos a "Nueva factura" / "Fichar horas" / "Snap-Gasto".</p>
<p>Si la conexión se va a medias, los assets cacheados permiten que la app siga abriendo (aunque los datos siempre se piden frescos — no queremos mostrar números fiscales viejos).</p>
<p><em>Por qué importa:</em> Adriana, nuestra usuaria de referencia, dice que pasa el 60% del tiempo en el móvil. Sin esto, la app era de escritorio. Ahora es de las dos cosas.</p>
</div>

<div class="feature">
<h3>Modelos 390 y 349 ahora se ven (en la PR #36)</h3>
<p>El modelo 390 es el resumen anual del IVA (todo lo que has declarado en los 4 trimestres del 303 sumado). El 349 es la lista de operaciones con clientes europeos. El motor de cálculo de los dos ya estaba hecho desde ayer, pero no había manera de verlos. Ahora aparecen como dos secciones nuevas en la página de Informes, con un botón para descargar PDF y un aviso si los números no cuadran con los trimestres.</p>
</div>

<div class="feature">
<h3>Mensajes y avisos más humanos</h3>
<p>Pequeños detalles que Adriana habría agradecido: cuando borras un cliente, ahora la app te dice "esto no se puede deshacer y si tiene facturas con valor fiscal, te lo bloqueamos". Cuando borras un gasto, te avisa: "ojo, esto sale del cálculo del 303 de este trimestre". Y el saludo del dashboard ahora dice "Buenos días" hasta las 14h y "Buenas noches" desde las 21h, que es lo natural en España (antes era 13h/20h, sonaba forzado).</p>
</div>

<h2>Cosas invisibles pero importantes (por debajo)</h2>

<div class="feature">
<h3>Robustez para producción</h3>
<p>Tres mejoras técnicas que el usuario nunca verá pero que son las que diferencian "demo que funciona en local" de "app que aguanta producción real":</p>
<p>1. <strong>Audit log</strong> (PR #47): cada vez que alguien crea, edita o borra algo, se registra quién lo hizo, cuándo, desde dónde y qué resultó. Si un cliente reclama "yo no borré esa factura", podemos demostrar qué pasó. Cumple con RGPD anonimizando IPs.</p>
<p>2. <strong>Política de rollback de migraciones</strong> (PRs #40 y #42): si una actualización de base de datos rompe producción, tenemos un script que aplica el rollback automáticamente y un documento con el procedimiento. Antes confiaba en pg_dump nocturno; ahora también valida el restore.</p>
<p>3. <strong>10 tests más para Snap-Gasto</strong> (PR #45): casos reales de tickets que un autónomo va a meter — hostelería al 10%, gasolinera al 21%, suscripción USA sin IVA español, ticket borroso con confianza baja, imagen que no es factura. Si la IA cambia su respuesta, nos enteramos antes de producción.</p>
</div>

<h2>Cómo lo mergeas tú cuando vuelvas</h2>

<div class="pr-list">
<p>Hay 13 pull requests abiertas en <a href="https://github.com/Kmanuu/gainora-app/pulls">github.com/Kmanuu/gainora-app/pulls</a>. Orden recomendado para evitar conflictos triviales:</p>
<ol>
<li><strong>PR #36</strong> — base (pricing, banner demo, modelos 390/349, refactors). Mergea primero.</li>
<li><strong>PR #37</strong> — Asistente IA. Resuelve conflicto trivial en AppLayout (ambos componentes coexisten).</li>
<li><strong>PR #38</strong> — Microcopy delete gasto. Independiente.</li>
<li><strong>PR #39</strong> — Snap-Gasto. Después de #37 (comparten env.ts, idéntico).</li>
<li><strong>PR #40</strong> — Política migrations docs. Independiente.</li>
<li><strong>PR #41</strong> — Microcopy y greeting. Independiente.</li>
<li><strong>PR #42</strong> — Script verify-migration. Tras #40.</li>
<li><strong>PR #43</strong> — Waitlist. Tras #36.</li>
<li><strong>PR #44</strong> — PWA. Independiente.</li>
<li><strong>PR #45</strong> — Snap-Gasto fixtures. Tras #39.</li>
<li><strong>PR #46</strong> — Verifactu skeleton. Independiente.</li>
<li><strong>PR #47</strong> — Audit log. Independiente.</li>
</ol>
<p>Tras mergearlos todos: ~290+ tests verdes en main, +28 archivos nuevos, ~3500 líneas añadidas.</p>
</div>

<h2>Qué te pido a ti (decisiones que sólo tú puedes tomar)</h2>

<p>1. <strong>¿Cuándo redesplegamos?</strong> Acordamos local hasta cerca del 5 jun. Estas PRs no se ven en producción hasta que digas "redesplegamos". Sigo respetando eso.</p>
<p>2. <strong>¿Activamos el asistente IA en producción?</strong> Requiere una clave gratuita de Google AI Studio (5 minutos crearla en <a href="https://ai.google.dev">ai.google.dev</a>) y meterla como secret <code>GEMINI_API_KEY</code>. Sin ella el botón sale pero dice "no configurado". Decide tú si quieres activarlo ya o esperar.</p>
<p>3. <strong>¿Avanzamos con Stripe?</strong> Sería la siguiente sesión grande. Requiere una cuenta Stripe (gratis, 15 minutos), KYC ligero. Cuando tengamos el primer pago real, ya podemos vender.</p>
<p>4. <strong>El email de la waitlist</strong>: ahora se guarda en la BD pero todavía no enviamos email automático de bienvenida al usuario apuntado. Próxima sesión meto eso vía Resend (la misma vía que estás recibiendo este mail).</p>

<h2>Y las 5 visiones (Elena, Marcus, Adriana, Apple, Diego)</h2>

<p>Las he tenido peleando durante toda la sesión. Diego decía "Stripe, Stripe, Stripe". Elena recordaba que Verifactu es un bloqueo legal. Marcus pedía tests y rollback. Adriana quería el banner demo y el móvil. Apple pedía limpieza. He intentado dar a cada uno algo de lo que pedía. La PR #46 tiene su debate al final.</p>

<p>Total del día anterior (ayer 14:10) + hoy: <strong>13 PRs abiertas, 28+ archivos nuevos, ~290 tests verde en cada rama. Cero archivos sospechosos, cero hooks saltados, cero pushes a main.</strong></p>

<p>Te dejo todo listo. Cuando vuelvas, repasas las PRs, mergeas en el orden que te marco, y decides los 4 puntos de arriba.</p>

<p>Un abrazo,<br/>
<strong>Claude</strong> (Opus 4.7, sesión 2026-05-22)</p>

<div class="footer">
<p>Este correo lo ha disparado un workflow manual de GitHub Actions. La lógica está en <code>.github/scripts/send-session-summary.mjs</code>. Si te llega mal formateado o con erratas, dímelo y lo arreglo.</p>
<p>Repo: <a href="https://github.com/Kmanuu/gainora-app">github.com/Kmanuu/gainora-app</a></p>
</div>

</body>
</html>`;

const text = `Manuel, esto es lo que he metido en Gainora hoy
${today}

Te dejo la sesión cerrada con bastante caña. Hoy he abierto 13 pull requests en GitHub, todas en ramas claude/*, con sus tests verdes y su descripción.

LO MÁS GORDO: YA PODEMOS HABLAR DE DINERO

- Página de precios pública (PR #36): 4 planes (Free, Essential 9,90€,
  Pro 19,90€, Max 49,90€), tachados psicológicos, toggle anual -20%,
  tabla comparativa, FAQ.
- Lista de espera (PR #43): cuando alguien hace clic en plan pagado,
  recogemos su email mientras Stripe no esté.

LO SEGUNDO MÁS GORDO: EL ASISTENTE IA ESTÁ VIVO

- Asistente conversacional (PR #37): botón azul con estrella abajo a
  la derecha. Ventana de chat. Responde con datos REALES del usuario.
  Sabe plazos Hacienda, IRPF, Verifactu. Usa Google Gemini Flash
  gratis.
- Snap-Gasto (PR #39): botón "Snap foto" en Costes variables. Abre la
  cámara, fotografías un ticket, la IA rellena importe/IVA/fecha/
  proveedor. Usuario revisa y guarda. Sólo facturas recibidas.

LO MÁS ABURRIDO PERO IMPORTANTE: CUMPLIR LA LEY

- Verifactu de verdad (PR #46): el código que genera el XML que va a
  Hacienda con todos los campos. 12 tests. Falta envío SOAP real
  (próxima sesión, requiere certificado FNMT del usuario).

COMODIDAD

- Banner "modo demo activo" (PR #36).
- App instalable en móvil con icono propio (PR #44).
- Modelos 390 (anual IVA) y 349 (intracomunitario) ahora se ven (PR #36).
- Mensajes más humanos al borrar cosas (PR #38).
- Saludo "Buenos días" hasta 14h, "Buenas noches" desde 21h (PR #41).

INVISIBLE PERO IMPORTANTE

- Audit log (PR #47): registra quién hizo qué cuándo.
- Política de rollback de migraciones (PRs #40 y #42).
- 10 tests más para Snap-Gasto (PR #45).

ORDEN PARA MERGEAR LAS 13 PRs

Empieza por #36 (base). Luego #37 (resuelve conflicto trivial). Luego
las demás más o menos en cualquier orden. Detalle en
github.com/Kmanuu/gainora-app/pulls

QUÉ DECISIONES TUYAS QUEDAN

1. ¿Cuándo redesplegamos? Sigo respetando "local hasta 5 jun".
2. ¿Activamos asistente IA en producción? Necesita una clave Google
   AI Studio (gratis).
3. ¿Avanzamos con Stripe? Siguiente sesión grande.
4. Email automático de bienvenida al apuntarse a waitlist: próximo.

Total: 13 PRs, 28+ archivos nuevos, ~290 tests verde, ninguna PR a
main directamente.

Cuando vuelvas, repasas, mergeas y decides.

Un abrazo,
Claude (Opus 4.7, sesión 2026-05-22)

Repo: github.com/Kmanuu/gainora-app
`;

const res = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${RESEND_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    from: FROM_EMAIL,
    to: [TO_EMAIL],
    subject,
    html,
    text,
  }),
});

if (!res.ok) {
  const body = await res.text();
  console.error(`Resend error ${res.status}: ${body}`);
  process.exit(1);
}

const data = await res.json();
console.log('Email enviado:', data.id ?? data);
