# Auditoría de diseño front — 2026-05-22

> Las 5 visiones revisan a fondo el frontend de Gainora. El usuario apuntó
> que en la sesión anterior apenas se cubrió el aspecto visual y pidió un
> análisis a fondo + posible cambio hacia algo más profesional.

## Tras revisar el código, conclusión rápida

**La app interior (sidebar + dashboard + tablas + formularios) tiene un
diseño claro y elegante estilo Apple light**, con tokens CSS bien definidos
en `client/src/index.css`:

- Fondo `#F5F5F7`, surface `#FFFFFF`, texto `#1D1D1F`. Patrón macOS/iOS clásico.
- Acento azul `#0A84FF` (Apple Blue). Indigo `#5E5CE6` reservado para
  combos puntuales (asistente IA, snap-gasto).
- Tipografía Inter, jerarquía tracking-tight.
- Cards con bordes sutiles y sombras finas. Skeleton loaders consistentes.

**Esto NO es el problema.** Adriana entra al dashboard tras login y ve algo
muy parecido a Holded o Linear claro. Confianza: ok.

**El problema visual REAL está en la LandingPage pública** (`/`) y por
contagio en `/pricing` (mismo lenguaje):

- Fondo casi negro `#050816`.
- Gradients indigo-azul-cyan en cada bloque.
- Animaciones decorativas (FadeUp, glow radial, mesh gradient).
- "Linear / Vercel / Apple keynote 2024" aesthetic.

Es excelente para impresionar a un developer / inversor tech. Es **dudoso**
para un autónomo de 47 años que llega buscando alternativa a Holded. La
landing y el producto cuentan dos historias visualmente distintas.

---

## Diagnóstico de las 5 visiones

### Diego Folch — comercial

> "Holded, Anfix, FacturaDirecta, Quaderno comparten un patrón: paleta
> sobria (azul corporativo + blanco + gris), tipografía clásica, fotos
> de gente real, lenguaje institucional. Nuestra landing es de startup
> tech. Genera fricción porque rompe la expectativa del usuario español
> de un producto fiscal serio. Recomiendo: bajar la oscuridad, eliminar
> gradients excesivos, añadir testimonios reales (placeholders por
> ahora), añadir bloque 'sobre nosotros' con foto del fundador.
>
> Mantener la app interior tal cual — esa SÍ es buena."

### Apple Engineer

> "Coherencia es lo que falta entre `/` y `/dashboard`. El usuario sale
> de la oscuridad cinemática y aterriza en luminosidad apple. Choca.
>
> Tres opciones para arreglarlo (de menor a mayor coste):
>
> 1. **Mantener landing oscura pero suavizar gradients** (5h trabajo).
>    Bajar opacidad de los radials, quitar 2-3 elementos decorativos.
> 2. **Landing en modo "graphite" claro pero serio** (1-2 días). Fondo
>    `#FAFAFA`, acentos `#0A84FF`, tipografía serif (Newsreader, IBM Plex
>    Serif) para H1, sans para body. Línea entre dos textos. Más Stripe
>    / Linear /pricing que Vercel /home.
> 3. **Rehacer landing tipo Holded** (4-5 días). Cuerpo blanco, secciones
>    bien separadas, fotos, testimonios. Producto fiscal tradicional.
>
> Para una sesión de 1 hora, opción 1. Para una semana, opción 2."

### Adriana Ferrer — usuaria real

> "Yo entro a gainora.app desde el link que me pasó mi sobrino. Veo
> negro, brillos, una frase enorme, mucho movimiento. Mi primer
> instinto: 'esto es para informáticos, no para mí'. Me asusta.
>
> Si fuera **un poco más blanca**, con frases en castellano normal
> arriba ('Tus 303 cuadrados sin sufrir' en vez de 'Rentabilidad
> instantánea con IA'), me sentiría más cómoda.
>
> Cuando ya estoy DENTRO de la app, el diseño me gusta — me recuerda
> a iCloud. Pero la entrada no. La entrada me echa."

### Elena Vargas — fiscal

> "El branding del PDF de los modelos AEAT está bien — los colores se
> traducen a tonos institucionales suaves al imprimir. El branding
> visual de la app y la landing **deben transmitir cumplimiento legal,
> no tendencia gráfica**. Un autónomo confía cuando ve seriedad. Las
> apps de Hacienda son feísimas — no quiero copiar eso — pero el
> equilibrio actual está demasiado del lado 'tech startup'.
>
> Específicamente: el bloque '99.99% fiabilidad' en la landing está
> bien pero compite visualmente con efectos decorativos. Aislarlo."

### Marcus Kowalski

> "Performance: framer-motion + LandingPage.css + LandingPage.tsx con
> gradients radiales animados pesa. Build chunk de la landing podría
> ser >300KB gzip. Para una landing que se carga UNA vez y luego no
> se vuelve a abrir, es razonable, pero si Diego planea hacer ads
> de Google, cada KB cuenta para Lighthouse / CWV.
>
> Recomendación: si se hace rediseño, considerar Astro o vite-ssg
> para pre-renderizar las páginas públicas (`/`, `/pricing`, `/legal`)
> con HTML estático puro, sin React. La SPA queda detrás del `/login`."

---

## Propuestas concretas (orden de impacto)

### 1. **Reducir contrast/saturación de la LandingPage** (impacto alto, coste bajo)

Cambios SIN rehacer la página:

- Fondo `#050816` → `#0A0F1F` (sigue oscuro pero menos cinematográfico).
- Glow radial central: opacidad `0.15` → `0.08`.
- Gradient indigo-azul de los headers H1 → un solo `#0A84FF` con peso 800.
- Mesh gradient de fondo `client/src/pages/LandingPage.css:204`: quitar
  o reducir a un 30%.

Tiempo: ~30 min. Riesgo: 0.

### 2. **Tipografía Newsreader o IBM Plex Serif para H1 de landing**

Inter en headers funciona pero es "neutral tech". Una serif elegante en
los H1 (titles >40px) cambia la sensación a "publicación financiera
seria". El resto del body queda Inter.

Tiempo: ~20 min (incluir Google Font + variable CSS + cambios H1).
Riesgo: bajo.

### 3. **Quitar 2-3 elementos decorativos de la landing**

Inventario actual de elementos puramente visuales (no aportan
información):

- Mesh gradient animado de fondo.
- Glow radial detrás de cada sección.
- Pills "iOS" con animación de aparición.
- Decorative blurred shapes.

Mantener: el hero, el pricing teaser, el "sobre el equipo", el footer.
Quitar lo demás (o reducir a 1 elemento decorativo total).

Tiempo: ~45 min. Riesgo: medio (estética cambia visible).

### 4. **Bloque "Construido por un autónomo" más prominente**

Adriana y Diego coinciden: la confianza la da la persona, no la
tecnología. Subir ese bloque desde "casi al final" hasta "tras el
hero", con texto reescrito en primera persona, sería un cambio
emocional grande.

Tiempo: ~30 min. Riesgo: bajo.

### 5. **Pre-renderizar landing pública con vite-ssg o Astro** (futuro)

NO en esta sesión. Es un cambio arquitectónico (1-2 días). Apuntado
para cuando la landing esté estable visualmente.

---

## Decisión propuesta

**Aplicar cambios 1 y 2 ahora** (≈50 min, riesgo bajo):

- Suavizar fondo oscuro y reducir gradients.
- Newsreader en H1 de landing.

**Documentar cambios 3 y 4** para próxima sesión iterando con feedback
del CEO. Implementarlos requiere decisiones de copy que sólo Manuel
puede hacer (testimonios, foto del fundador, frase principal del hero).

**Cambio 5** queda como nota arquitectónica futura.

---

## Las 5 visiones aprueban este plan

- Diego: _"Es un paso intermedio sensato. Suavizar + serif comunican
  más seriedad sin tirar lo bueno que ya hay."_
- Apple: _"Mejora coherente sin invalidar el trabajo previo. Sin
  objeciones."_
- Adriana: _"Si bajáis un poco la oscuridad, ya entro sin asustarme.
  Y la serif sí da más confianza."_
- Elena: _"Mientras el módulo fiscal mantenga su look profesional, sin
  objeciones desde mi parcela."_
- Marcus: _"Cambios CSS puros, no afectan al bundle ni a tests. OK."_
