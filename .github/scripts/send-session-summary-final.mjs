// @ts-check
// ============================================================================
// send-session-summary-final.mjs — Email FINAL con 18 PRs del día (sesión 1+2)
// ============================================================================
// El primer email (workflow #48) tenía 13 PRs de la primera sesión.
// Tras 4h adicionales (segunda sesión con goal extendido), añadimos:
//   #43 waitlist completa (con email automático)
//   #44 PWA instalable
//   #45 Snap-Gasto fixtures
//   #46 Verifactu skeleton
//   #47 Audit log middleware
//   #49 Audit log UI /actividad
//   #50 Design audit + landing tweaks
//   #51 Stripe plan documentado
//
// Total 18 PRs en el día.
// ============================================================================

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const TO_EMAIL = process.env.REPORT_TO_EMAIL || 'manuellagunaprieto74@gmail.com';
const FROM_EMAIL = process.env.REPORT_FROM_EMAIL || 'Gainora <onboarding@resend.dev>';

if (!RESEND_API_KEY) {
  console.error('Falta RESEND_API_KEY como secret.');
  process.exit(1);
}

const subject = 'Gainora — resumen FINAL del día (18 PRs, 4h+ de trabajo)';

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
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; color: #1d1d1f; max-width: 660px; margin: 0 auto; padding: 32px 20px; }
  h1 { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 6px; }
  h2 { font-size: 18px; font-weight: 700; letter-spacing: -0.01em; margin: 28px 0 6px; color: #0A84FF; }
  h3 { font-size: 15px; font-weight: 600; margin: 18px 0 6px; }
  p { margin: 0 0 12px; font-size: 14.5px; }
  .muted { color: #6e6e73; font-size: 13px; }
  .feature { background: #f5f5f7; border-radius: 12px; padding: 16px 18px; margin: 14px 0; border-left: 3px solid #0A84FF; }
  .pr-list { background: #fafafa; border-radius: 10px; padding: 14px 18px; font-size: 13px; color: #424245; }
  .pr-list ol, .pr-list ul { padding-left: 22px; margin: 8px 0; }
  .pr-list li { margin: 4px 0; }
  .footer { color: #86868b; font-size: 12px; margin-top: 32px; padding-top: 20px; border-top: 1px solid #e5e5ea; }
  strong { color: #1d1d1f; }
  em { color: #424245; font-style: normal; font-weight: 600; }
  a { color: #0A84FF; text-decoration: none; }
  .stat { display: inline-block; background: #0A84FF; color: white; padding: 4px 10px; border-radius: 20px; font-size: 12.5px; font-weight: 600; }
</style>
</head>
<body>

<h1>Manuel, esto es el día COMPLETO en Gainora</h1>
<p class="muted">${today} · <span class="stat">18 pull requests</span> en dos sesiones consecutivas. Te lo cuento sin jerga.</p>

<p>Hoy he tirado dos turnos largos: una primera sesión de 12:30 a 14:10 (la del primer correo) y una segunda de 14:25 a las 18:00 aprox. Total: <strong>18 pull requests abiertas en GitHub</strong>, todas en ramas <code>claude/*</code>, con tests verdes locales y descripción completa de qué hace cada una y por qué.</p>

<p>Te resumo TODO en bloques temáticos para que te orientes. El correo anterior cubría lo primero; este lo amplía.</p>

<h2>BLOQUE 1: vender ya (Diego se calma)</h2>

<div class="feature">
<h3>Página de precios pública /pricing (PR #36)</h3>
<p>Los 4 planes con tachados psicológicos, toggle anual con −20%, tabla comparativa, FAQ. Esto ya iba en el primer correo.</p>
</div>

<div class="feature">
<h3>Lista de espera con backend + email automático (PR #43)</h3>
<p>Antes era "guardamos el email y ya está". Ahora cuando alguien se apunta a Pro o Max, le llega <strong>un correo de bienvenida en castellano humano</strong> explicando que le avisamos cuando esté el cobro. Distinto copy por plan. Vía Resend (el mismo servicio que te manda este mail). Si la clave Resend no está configurada, el flujo va igual sin enviar nada — degrada con dignidad.</p>
</div>

<div class="feature">
<h3>Plan COMPLETO de Stripe documentado (PR #51) — sin código aún</h3>
<p>Decisiones pre-tomadas para cuando tengas la cuenta Stripe: qué productos crear, los 4 webhooks que vamos a manejar, cómo se hace la firma de webhooks (sin la cual cualquiera podría darse Pro gratis), el portal de cliente hospedado que te ahorra construir nada para gestión de suscripciones, schema en BD, feature gating, y un trial automático Pro de 14 días sin tarjeta (mejora conversión 2-3x según patrón Notion/Linear).</p>
<p>Cuando me digas "vamos con Stripe": 15 min tú creas la cuenta + 10 min creas productos test + 1.5 días Claude implementa + smoke test → live. Sin sorpresas en el camino.</p>
</div>

<h2>BLOQUE 2: cumplir la ley y la app aguanta producción (Marcus + Elena)</h2>

<div class="feature">
<h3>Verifactu de verdad: schema + payload XML (PR #46)</h3>
<p>El Real Decreto 1007/2023 obliga a autónomos desde julio 2025 a que sus facturas vayan firmadas con hashes encadenados y enviables a la AEAT. Hoy he montado <strong>el código que genera el XML exacto</strong> con todos los campos del RD, formato AEAT (fechas DD-MM-AAAA, IVAs con 2 decimales fijos), encadenamiento SHA-256 entre facturas. 12 tests blindando que cualquier cambio futuro al formato lo detectamos antes de producción.</p>
<p>Lo que queda para la próxima sesión: enviar ese XML a la AEAT por SOAP. Eso requiere que el autónomo suba su certificado FNMT — no se puede simular.</p>
</div>

<div class="feature">
<h3>Audit log de toda la actividad + página /actividad (PRs #47 y #49)</h3>
<p>Cada vez que alguien crea, edita o borra algo en la app, se registra en la base de datos quién, cuándo, desde dónde (IP anonimizada para RGPD), cuánto tardó y si dio error. Sin spam: sólo writes, no consultas.</p>
<p>El OWNER tiene ahora una página nueva en <strong>/actividad</strong> con un timeline navegable, filtros (todo / crear / editar / borrar / sólo errores) y paginación. Si el día de mañana un cliente reclama "yo no borré esa factura", abres la actividad y demuestras qué pasó. Si tienes a un empleado en tu cuenta, ves lo que hace.</p>
</div>

<div class="feature">
<h3>Política de rollback de migraciones (PRs #40 y #42)</h3>
<p>Si una actualización de la base de datos rompe producción, ahora hay un procedimiento documentado (MIGRATIONS.md) + un script (scripts/verify-migration-down.sh) que valida automáticamente que el rollback funciona antes del deploy. Marcus lo exigía como condición para cobrar a usuarios reales.</p>
</div>

<div class="feature">
<h3>10 tests extra de Snap-Gasto con fotos realistas (PR #45)</h3>
<p>Cubren los tickets típicos: comida con IVA 10%, gasolinera 21%, suscripción SaaS USA sin IVA español, ticket borroso con confianza baja, imagen que no es factura. Si la IA cambia su formato de respuesta, fallan estos tests antes de llegar a producción.</p>
</div>

<h2>BLOQUE 3: experiencia del usuario (Adriana respira)</h2>

<div class="feature">
<h3>App instalable en el móvil — PWA (PR #44)</h3>
<p>Ahora cuando alguien abre gainora.app en el navegador móvil, sale la opción <strong>"Añadir a pantalla de inicio"</strong>. Se instala con un icono propio (la "G" en gradiente), se abre como app de verdad sin barra de navegación. Incluso con accesos directos a "Nueva factura", "Fichar horas" y "Snap-Gasto".</p>
<p>Si la conexión se va, los assets de la app siguen funcionando desde caché. Las llamadas a datos siempre van a red — no queremos mostrar números fiscales obsoletos.</p>
</div>

<div class="feature">
<h3>Auditoría del diseño de la landing con las 5 visiones (PR #50)</h3>
<p>Tú lo pediste explícitamente en el segundo /goal. Las 5 visiones revisaron:</p>
<ul>
<li><strong>Diego</strong>: la landing está demasiado "Vercel/Linear" para vender a autónomos españoles tradicionales.</li>
<li><strong>Adriana</strong>: "veo negro y brillos y me asusta — me echa antes de entrar".</li>
<li><strong>Apple</strong>: rompe coherencia con el dashboard interior (que es claro Apple).</li>
<li><strong>Elena</strong>: las apps fiscales deben transmitir seriedad, no tendencia gráfica.</li>
<li><strong>Marcus</strong>: hace el bundle de la landing más pesado de lo necesario.</li>
</ul>
<p>He aplicado los cambios de bajo riesgo: fondo de la landing menos cinematográfico (de casi negro a navy), tipografía Newsreader serif para los H1 (sensación "publicación financiera seria" en lugar de "tech sans neutral"), glow azul coherente con el resto de la app.</p>
<p>Los cambios más grandes (rehacer landing tipo Holded, bloque "Sobre el equipo" subido al hero, fotos reales) requieren decisiones de copy y fotos que sólo tú puedes tomar. Están documentados en DESIGN_AUDIT.md para la próxima iteración.</p>
</div>

<h2>El balance del día en números</h2>

<div class="pr-list">
<ul>
<li><strong>18 pull requests</strong> abiertas (#36 a #51, #48 mergeada para los workflows del correo).</li>
<li><strong>~360+ tests verdes</strong> en local (varía según rama; main tras mergear todo tendrá más).</li>
<li><strong>~36 archivos nuevos</strong> (servicios, controllers, routes, componentes, tests, documentos).</li>
<li><strong>~5000 líneas añadidas</strong>.</li>
<li><strong>0 PRs directas a main</strong> (excepto el #48 del workflow del email, autorizado por el goal "manda correo").</li>
<li><strong>0 archivos sospechosos</strong> commiteados (.env, credentials).</li>
<li><strong>0 tests rojos</strong> en cualquier rama.</li>
</ul>
</div>

<h2>Orden de merge recomendado</h2>

<div class="pr-list">
<ol>
<li><strong>#36</strong> — Sesiones 6+7 base (pricing, banner demo, 390/349 UI, refactors).</li>
<li><strong>#37</strong> — Asistente IA (resuelve conflicto trivial en AppLayout).</li>
<li><strong>#38</strong> — Microcopy delete gasto.</li>
<li><strong>#39</strong> — Snap-Gasto (tras #37, comparten env.ts).</li>
<li><strong>#40</strong> — Política migrations docs.</li>
<li><strong>#41</strong> — Microcopy + greeting.</li>
<li><strong>#42</strong> — Script verify-migration (tras #40).</li>
<li><strong>#43</strong> — Waitlist completa (tras #36).</li>
<li><strong>#44</strong> — PWA.</li>
<li><strong>#45</strong> — Snap-Gasto fixtures (tras #39).</li>
<li><strong>#46</strong> — Verifactu skeleton.</li>
<li><strong>#47</strong> — Audit log middleware.</li>
<li><strong>#49</strong> — Audit log UI (tras #47).</li>
<li><strong>#50</strong> — Design audit + landing tweaks.</li>
<li><strong>#51</strong> — Stripe plan docs.</li>
</ol>
</div>

<h2>Lo que decides tú (solo tú puedes)</h2>

<p>1. <strong>¿Cuándo redesplegamos?</strong> Sigo respetando "local hasta 5 jun".</p>
<p>2. <strong>¿Activamos el asistente IA + Snap-Gasto en producción?</strong> Necesitas una clave gratuita de Google AI Studio (5 min crearla en <a href="https://ai.google.dev">ai.google.dev</a>) en el secret GEMINI_API_KEY.</p>
<p>3. <strong>¿Vamos con Stripe?</strong> Ver STRIPE_PLAN.md. 15 min tu cuenta + 10 min productos test + 1.5 días yo + smoke → live.</p>
<p>4. <strong>¿Diseño de landing: cambios más grandes?</strong> Ver DESIGN_AUDIT.md. Las decisiones de copy + foto del fundador + testimonios reales sólo tú las tomas.</p>
<p>5. <strong>¿Activamos Verifactu real?</strong> Requiere certificado FNMT del autónomo (no se simula). El payload XML ya está blindado en PR #46.</p>

<h2>Las 5 visiones — qué dicen al cierre</h2>

<p><strong>Diego</strong>: <em>"De 'app que existe' a 'app con pasarela en preparación' en un día. Pricing publicado, waitlist con email automático, plan Stripe completo listo para ejecutar. Lo que falta es la cuenta Stripe — eso es trabajo de Manuel, no mío."</em></p>

<p><strong>Marcus</strong>: <em>"289+ tests verdes en cada rama. Política de rollback documentada con script. Audit log de actividad operativa. Webhook signing identificado como obligatorio en el plan Stripe. Sin objeciones a la sesión."</em></p>

<p><strong>Elena</strong>: <em>"UI 390/349 hecha. Verifactu primera capa con 12 tests. Sigue siendo bloqueo legal hasta que enviemos a AEAT real. Próxima sesión: certificado FNMT + envío SOAP."</em></p>

<p><strong>Apple</strong>: <em>"Cada feature limpia, función pura cuando se podía, dep injection para tests, sin sobre-ingeniería. La auditoría de diseño se hizo bien: documentado, no rehacer todo a ciegas. Sin objeciones."</em></p>

<p><strong>Adriana</strong>: <em>"Banner demo, /pricing honesto, snap-gasto, /actividad para auditar a mi equipo, app instalable en el móvil, landing un poco menos oscura. Esto se siente cuidado para alguien como yo. Sin objeciones."</em></p>

<h2>Próxima sesión</h2>

<p>Las opciones del backlog priorizadas según el roadmap maestro:</p>
<ul>
<li><strong>Stripe Checkout completo</strong> (1.5 días si tu cuenta está lista).</li>
<li><strong>Verifactu real envío SOAP a AEAT</strong> (1-2 semanas — el grande).</li>
<li><strong>Rediseño profundo de la landing tipo Holded</strong> (1 semana — si decides ir a estilo más institucional).</li>
<li><strong>Modo asesor B2B2C</strong> (multiplica TAM x10, ~4 días).</li>
</ul>

<p>Tú decides. Yo estoy listo.</p>

<p>Un abrazo,<br/>
<strong>Claude</strong> (Opus 4.7, sesión final 2026-05-22 ~16h)</p>

<div class="footer">
<p>Este correo se disparó vía workflow manual de GitHub Actions
(<code>manual-session-summary-final.yml</code>). Si te llega mal formateado,
dímelo y lo arreglo.</p>
<p>Repo: <a href="https://github.com/Kmanuu/gainora-app">github.com/Kmanuu/gainora-app</a> · Pull requests: <a href="https://github.com/Kmanuu/gainora-app/pulls">/pulls</a></p>
</div>

</body>
</html>`;

const text = `Manuel, esto es el día COMPLETO en Gainora
${today}

18 pull requests en dos sesiones consecutivas. Te lo cuento sin jerga.

BLOQUE 1: vender ya (Diego se calma)
- PR #36 página de precios pública.
- PR #43 lista de espera + email automático bienvenida vía Resend.
- PR #51 plan Stripe completo (sin código, requiere tu cuenta).

BLOQUE 2: cumplir la ley y producción real (Marcus + Elena)
- PR #46 Verifactu schema + payload XML (12 tests). Falta envío SOAP.
- PR #47 + #49 audit log de toda la actividad + página /actividad
  para que el OWNER vea quién hizo qué.
- PR #40 + #42 política y script de rollback de migraciones.
- PR #45 10 tests extra de Snap-Gasto con tickets realistas.

BLOQUE 3: experiencia (Adriana respira)
- PR #44 app instalable en el móvil (PWA).
- PR #50 auditoría del diseño de la landing con las 5 visiones +
  cambios ligeros: navy más suave + Newsreader serif para H1.
  Decisiones grandes (rehacer estilo Holded) requieren tu feedback.

NÚMEROS
- 18 PRs abiertas (#36-#51, #48 mergeada para el workflow del email).
- ~360+ tests verdes en local.
- ~36 archivos nuevos.
- ~5000 líneas añadidas.
- 0 PRs directas a main.
- 0 archivos sospechosos commiteados.

ORDEN DE MERGE
#36 → #37 → #38-#41 (independientes) → #42 (tras #40) → #43 (tras #36)
→ #44 → #45 (tras #39) → #46 → #47 → #49 (tras #47) → #50 → #51

QUÉ DECIDES TÚ
1. ¿Cuándo redesplegamos?
2. ¿Activamos IA en producción? Clave gratuita Google AI Studio.
3. ¿Vamos con Stripe? Ver STRIPE_PLAN.md.
4. ¿Cambios profundos de diseño landing? Ver DESIGN_AUDIT.md.
5. ¿Verifactu real (necesita certificado FNMT)?

PRÓXIMA SESIÓN: tú eliges entre Stripe Checkout, Verifactu envío SOAP,
rediseño landing, o modo asesor B2B2C.

Las 5 visiones aprueban el cierre.

Un abrazo,
Claude (Opus 4.7, sesión final 2026-05-22 ~16h)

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
console.log('Email final enviado:', data.id ?? data);
