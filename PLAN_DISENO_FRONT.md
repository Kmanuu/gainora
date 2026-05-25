# PLAN DISEÑO FRONT — investigación profunda

> **Generado:** 2026-05-25 tras Manuel pedir investigación de diseño front
> sin tocar nada visual todavía.
> **Regla 0 INVIOLABLE:** este documento NO incluye cambios de layout.
> Solo investigación catalogada para que Manuel valide qué se aplica.
> **Beta expo:** 5 junio 2026 — quedan 11 días.

---

## ÍNDICE

1. Estado actual del front Gainora — qué hay
2. Apps de referencia premium 2026 (ingeniería inversa visual)
3. Patrones de diseño extraídos (60+ patrones concretos)
4. Sistema de diseño Gainora — qué ya tiene
5. Ideas concretas para añadir (categorizadas)
6. Las 5 visiones opinan sobre diseño
7. Detalles de micro-interacciones
8. Tipografía, color, espaciado — investigación profunda
9. Componentes faltantes
10. Patrones móviles / responsive
11. Accesibilidad y dark mode
12. Pendientes del back acumulados
13. Orden de trabajo propuesto

---

## 1. Estado actual del front Gainora

### Stack

- React 18 + Vite + TypeScript estricto.
- Tailwind CSS 4 (importado con `@import "tailwindcss"`).
- Inter como tipografía principal.
- Sistema de diseño v2 ya empezado con CSS variables ("Inspirado en
  Apple / iOS 18").

### Componentes UI ya construidos (`client/src/components/ui/`)

- `Badge.tsx`
- `Button.tsx`
- `Card.tsx`
- `CommandPalette.tsx` (esqueleto)
- `ConfirmDialog.tsx`
- `DatePicker.tsx`
- `DemoBadge.tsx`
- `DraftStatusIndicator.tsx`
- `EmptyState.tsx`
- `HelpTooltip.tsx`
- `Input.tsx`
- `KpiCard.tsx`
- `Modal.tsx`
- `SegmentedControl.tsx`
- `Select.tsx`
- `Sparkline.tsx`
- `Textarea.tsx`
- `TimeInput.tsx`
- `Toast.tsx`
- `Toggle.tsx`

### Páginas ya construidas

21 páginas: Admin, Clients, Cobros, ContractDetail, Dashboard, FixedCosts,
Help, Horas, Invoices, Landing, Legal, NotFound, Plans, ProjectDetail,
Projects, Reports, Settings, ValidarNif, VarCosts + auth.

### Sistema de color (de `index.css`)

- Fondo `#F5F5F7` (gris muy claro iOS-style).
- Acento azul iOS `#0A84FF`.
- Semáforo: verde `#30D158`, naranja `#FF9F0A`, rojo `#FF453A`.
- Texto: `#1D1D1F` (negro suave), `#6E6E73` (gris medio).
- Border: `rgba(0, 0, 0, 0.06)` muy sutil.

**Observación:** la base estética está bien — iOS / Apple style coherente.
El problema previo fue el rollback del 22-may donde se intentó cambiar
todo a la vez. Lo que necesita Gainora son **microcambios incrementales
visibles**, no rediseños.

---

## 2. Apps de referencia premium 2026 — ingeniería inversa visual

### 2.1 Linear (linear.app)

**Lo que destaca:**

- Tipografía: Inter con tracking ajustado, leading muy estricto.
- Densidad: alta sin sentirse abarrotada.
- Acentos: cero. Background blanco/casi-negro. Solo color en estados
  (priority badges, status dots).
- **Comando-K omnipresente** (CTRL+K). Hace TODO desde ahí.
- Sidebar: secciones colapsables, iconos lineales 16px, hover sutil.
- Iconos: Lucide React (open-source, 1000+ iconos, peso lineal).
- Cursor `pointer` en absolutamente cada elemento clicable. Sin
  ambigüedad.
- Animaciones: 150ms ease-out en transitions. Casi imperceptibles.
- **Sin sombras** salvo modales. Bordes 1px hairline.
- Empty states con dibujo sutil + 1 CTA + texto humano.

**Lo aplicable a Gainora:**

- Comando-K conectado a todas las acciones (ya tenemos parser).
- Densidad por rol (asesor más denso, autónomo más cards).
- Iconos Lucide React si no se ha definido todavía.
- Cursor `pointer` audit en cada elemento.

### 2.2 Stripe Dashboard (dashboard.stripe.com)

**Lo que destaca:**

- **Tipografía Sohne** custom (no usable, pero Inter Display es alternativa).
- Tabs internas con underline animado (200ms).
- Tablas con padding generoso (12px vertical), fila hover sutil.
- Iconos pequeños SIEMPRE alineados a baseline del texto.
- Cantidades en mono-space (`tabular-nums` CSS) — alinean perfectamente.
- **Empty states con 3 niveles**: cero datos, datos pendientes, datos
  filtrados sin resultados.
- Acción primaria SIEMPRE arriba a la derecha de la sección.
- Status colored dot (8px) con texto al lado, NUNCA badges grandes.
- Hover en filas resalta sólo background, no border.

**Lo aplicable a Gainora:**

- `font-variant-numeric: tabular-nums` en todos los números monetarios.
- Status dot patrón en facturas/cobros (ya parcial en `Badge.tsx`).
- 3 niveles de empty state.
- Acción primaria arriba derecha consistente.

### 2.3 Notion (notion.so)

**Lo que destaca:**

- Página entera editable con `/` slash commands.
- Bloques reordenables drag-and-drop.
- **Doble click = renombrar inline.**
- Mouseover muestra controles secundarios; sin hover, todo limpio.
- Animación al añadir/borrar bloque (suave, 200ms slide + fade).
- Modo lectura sin chrome — pantalla completa para presentar.
- Comentarios inline anclados a párrafos.

**Lo aplicable a Gainora:**

- Inline edit en CUALQUIER número (factura amount, IRPF rate, etc).
- Slash command en notas de factura (`/fecha`, `/cliente`, `/concepto`).
- Modo lectura sin chrome para enseñar PDF a cliente.

### 2.4 Mercury Bank (mercury.com)

**Lo que destaca:**

- Visualizaciones de cashflow con líneas SUAVES (curves, no rectos).
- Números BIG. La cifra principal de la pantalla ocupa 48-64px.
- Gradients sutiles solo en charts.
- Sidebar con cuentas listadas como CARDS clicables, no como tabla.
- Fade-out cuando un dato se actualiza (200ms).
- Toggle entre $ y %.
- Tooltip MUY rich (data + comparativa) al hover sobre cualquier número.

**Lo aplicable a Gainora:**

- Tipografía display 48px para "Tu trimestre fiscal" hero number.
- Tooltips ricos en cada celda fiscal con cita norma.
- Toggle entre €/% en márgenes.

### 2.5 Vercel Dashboard (vercel.com)

**Lo que destaca:**

- Geist como tipografía (open-source, Vercel-made).
- **Pre-cargas optimistas** — todo aparece antes de que termine el fetch.
- Skeleton loaders con shimmer effect SUTIL.
- Cards con border-radius generoso (8-12px), shadow casi imperceptible
  (0 1px 0 rgba).
- Color scheme: blanco puro + acentos púrpura/azul.
- Logs streaming en vivo con auto-scroll.
- Buttons con micro-shadow al hover (sube 1px).

**Lo aplicable a Gainora:**

- Skeleton loaders en tablas (ya hay parcial).
- Buttons con micro-shadow al hover.
- Streaming de cron status en `status.gainora.app`.

### 2.6 Apple App Store / iOS 18 Settings

**Lo que destaca:**

- Background con **noise grain** (0.5% opacity) — humaniza.
- Cards con `backdrop-filter: blur(20px)` cuando algo se solapa.
- Toggles iOS (NO checkboxes) por defecto.
- Confirmaciones SIEMPRE en bottom sheet en móvil, modal centrado en
  desktop.
- Iconos siempre dentro de "squircle" (cuadrado con esquinas
  redondeadas más que rectangulares).
- Tipografía SF Pro con `font-weight: 590` (intermedio).
- Color sistema: light + dark con accent color custom.

**Lo aplicable a Gainora:**

- Noise grain sutil en background.
- backdrop-filter en modales.
- Toggles iOS-style (`Toggle.tsx` ya existe — verificar).
- Bottom sheet en móvil, modal en desktop.

### 2.7 Raycast (raycast.com)

**Lo que destaca:**

- Comando-K es TODA la app.
- Resultados con preview a la derecha.
- Atajos visibles SIEMPRE (al lado de cada item: `⌘+N`, `↵`, etc).
- Animación de filtro instantánea (sin debounce visible).
- Iconos coloridos SOLO para apps; iconos lineales para acciones.
- Footer del modal muestra atajos contextuales (cambia según selección).

**Lo aplicable a Gainora:**

- Atajos visibles en CommandPalette (`⌘+N` "Nueva factura").
- Footer dinámico con atajos contextuales.
- Iconos color para tipos de documento (factura azul, gasto rojo).

### 2.8 Granola (granola.ai)

**Lo que destaca:**

- Onboarding ULTRA simple: 3 pantallas.
- Pantalla 1: "¿Qué haces?" con 4 opciones-card grandes.
- Pantalla 2: avatar/perfil + nombre.
- Pantalla 3: bienvenida con video Loom del fundador.
- Cero text input innecesario.
- Empty state es la primera lección.

**Lo aplicable a Gainora:**

- Onboarding 3 pantallas estilo Granola.
- "¿Qué facturas?" con 4 opciones cards (servicios profesionales,
  comercio, hostelería, otros) — segmentación visual.

### 2.9 Anthropic Console (console.anthropic.com)

**Lo que destaca:**

- Layout asimétrico: sidebar fina + área principal generosa.
- Métricas en formato "número grande / etiqueta pequeña".
- Cards con background gradient muy sutil (top-bottom 1% diferencia).
- Estado vacío con ilustración minimalista.
- Tabla densa pero legible.

**Lo aplicable a Gainora:**

- Métricas hero con "número 48px / etiqueta 12px".
- Gradient muy sutil en cards (1% top-bottom).

### 2.10 Cron / Notion Calendar (cron.com)

**Lo que destaca:**

- Vista de calendario con drag-resize de eventos.
- Tags coloridos por categoría.
- Comando-K integrado con calendario ("crear meeting con Pedro mañana").
- Time zones visibles en hover sobre cualquier hora.

**Lo aplicable a Gainora:**

- Calendario fiscal con drag para mover plazos personales.
- Comando-K "presentar 303" lleva al calendario.

---

## 3. Patrones de diseño extraídos (60+ patrones concretos)

### 3.1 Tipografía (10 patrones)

P1. **Tabular-nums** para CUALQUIER número monetario. CSS
`font-variant-numeric: tabular-nums`. Stripe, Mercury lo aplican
en todos lados.

P2. **Pesos solo 400/500/700**. Más pesos confunden. 400 cuerpo,
500 énfasis, 700 títulos. Linear, Stripe limitan a 3 pesos.

P3. **Tamaño base 14px en desktop, 16px en móvil**. Apple, Linear.
Mejora densidad sin sacrificar legibilidad.

P4. **Leading 1.5 para texto, 1.1 para títulos grandes**. Stripe usa
exactamente esto.

P5. **Tracking negativo en títulos > 24px**. `letter-spacing: -0.02em`.
Vercel, Linear.

P6. **Display font diferente del cuerpo solo si tamaño > 36px**. Apple
HIG.

P7. **Texto secundario al 65% opacity** (no nuevo color). Linear,
Notion.

P8. **Cita normativa en monospace** (cuando aparece). JetBrains Mono
o IBM Plex Mono.

P9. **Mayúsculas SOLO en labels de tabla y badges**. Nunca en cuerpo.
Stripe.

P10. **Subrayar links SOLO en hover, jamás en estado normal**. Patrón
Linear / Vercel.

### 3.2 Color (10 patrones)

C1. **Color semántico fijo por toda la app**. Verde = OK. Rojo = error.
Naranja = atención. NUNCA cambian de significado.

C2. **Acento único** (en Gainora ya es azul iOS). No mezclar morado,
verde, rosa como Holded.

C3. **Backgrounds con max 3 niveles**: bg principal, bg surface
(cards), bg surface-alt (hover). Apple lo hace.

C4. **Bordes 1px hairline** con opacity 6-10%. Casi invisible salvo
foco.

C5. **Dark mode con colores invertidos NO simétricos**. Bg dark =
#000 puro o #18181B oklch, no gris. Stripe dashboard, Linear.

C6. **Status dots de 6-8px** en vez de badges grandes para estados
binarios (pagado/pendiente).

C7. **Hover background +2% opacity**, no nuevo color. Notion.

C8. **Focus ring 2px solid acento + 2px solid background** (efecto
halo). Apple.

C9. **Gradient sutil 1-2% diferencia** en cards "premium" (Pro/Max plan).
Vercel.

C10. **Disabled = 30% opacity, no nuevo color**. Sencillez Linear.

### 3.3 Espaciado (8 patrones)

S1. **Sistema base-4** (espacios múltiplos de 4: 4, 8, 12, 16, 24, 32,
48, 64). Apple, Tailwind, Linear.

S2. **Padding interno cards generoso**: 24px desktop, 16px móvil.

S3. **Gap entre cards / secciones**: 16-24px desktop.

S4. **Padding vertical filas tabla**: 12px (no 16 — abruma; no 8 —
amontona).

S5. **Max-width texto largo**: 65ch (~600px). Mejor lectura.

S6. **Containers app**: sidebar 240-280px, main fluido pero
`max-width: 1280px` (Linear, Stripe).

S7. **Modales centrados**: max-width 480px para confirmaciones, 720px
para forms, 100% en móvil.

S8. **Sticky headers** con offset 8-12px sutil para crear "edge"
visual.

### 3.4 Iconografía (5 patrones)

I1. **Lucide React** como sistema base. 1000+ iconos open-source.
Linear, Vercel.

I2. **Tamaño 16px en línea de texto, 20px en botones, 24px en
secciones**.

I3. **Stroke-width 1.75** (no 2 default, queda más sutil).

I4. **Color SIEMPRE heredado** (`stroke="currentColor"`). Permite
estilar con CSS sin tocar SVG.

I5. **Animación rotate 200ms** en iconos toggle (chevron arriba/abajo).

### 3.5 Componentes (12 patrones)

K1. **Botón primario**: filled con acento. Solo 1 por sección.

K2. **Botón secundario**: outline subtle. Cero o varios por sección.

K3. **Botón terciario**: text only, hover con bg subtle.

K4. **Botón destructivo**: outline rojo. Texto rojo. Confirmación
obligatoria.

K5. **Input border 1px**. Focus border 1.5px acento + ring sutil.

K6. **Tabla con divide-y** (líneas horizontales). Border vertical
NUNCA. Mercury, Stripe.

K7. **Empty state**: ilustración SVG 64-96px + título + descripción +
1 CTA.

K8. **Skeleton loader**: rectángulos con shimmer 1.5s. NO spinners
para datos.

K9. **Toast** posición bottom-right desktop, top en móvil.

K10. **Tooltip con delay 500ms abrir / 0ms cerrar**. Apple HIG.

K11. **Date picker inline** (no popup) cuando hay espacio. Cron lo
hace.

K12. **Segmented control** para 2-5 opciones mutuamente exclusivas
(en vez de tabs).

### 3.6 Micro-interacciones (10 patrones)

M1. **Transition CSS 150-200ms ease-out** para hover/focus.

M2. **Transition 300ms ease-in-out** para apertura modal.

M3. **Scale 0.97 al active** en botones (clic visible).

M4. **Fade-in 200ms** al cambiar de página (router transition).

M5. **Spring physics** en arrastrar items. Framer Motion / Motion One.

M6. **Confeti** en cierre de trimestre fiscal exitoso (UNA vez).

M7. **Pulse animation** en notificación nueva (3s).

M8. **Shake** en validation error de form (200ms, 3 pulsos).

M9. **Number tick animation** cuando un total cambia (rolling digits).

M10. **Underline draw** en links activos (300ms left-to-right).

### 3.7 Estados (5 patrones)

E1. **Loading**: skeleton para datos, spinner solo para acciones.

E2. **Error**: card roja con icono + título + descripción + acción
"reintentar".

E3. **Vacío**: ilustración + texto + CTA.

E4. **Filtrado vacío**: "Sin resultados con estos filtros" + botón
"Limpiar".

E5. **Success**: toast verde 4s + opcional animación en el item afectado.

---

## 4. Sistema de diseño Gainora — qué ya tiene

Lo que existe en `index.css` y `components/ui/`:

**Tokens de color** ya bien definidos:

- 4 backgrounds, 3 surfaces, 4 borders.
- Texto 4 niveles.
- Azul iOS 5 variantes + subtle.
- Semáforo verde/naranja/rojo con subtle.

**Tipografía**: Inter cargado de Google Fonts.

**Componentes base**: 20 componentes UI listos.

**Lo que FALTA según patrones identificados:**

- `tabular-nums` en helpers de formato monetario.
- Lucide React (verificar si está instalado).
- Sparkline (existe, pero verificar implementación).
- Patrón Empty state con 3 niveles.
- Comando-K conectado a TODAS las acciones (parser ya hecho).
- Skeleton consistente.
- Toast bien posicionado.
- Confirmación con preview de impacto (`actionPreview` ya hecho backend).
- Status dots consistentes.

---

## 5. Ideas concretas para añadir (categorizadas)

### 5.1 P0 — Bajo riesgo, alto impacto (cambios cosméticos)

D1. **Activar `tabular-nums` en helper monetario**. Una línea CSS:
`.font-mono-nums { font-variant-numeric: tabular-nums; }`. Aplicar
en `Money` component (si existe) o en cada número monetario.

D2. **Cursor pointer audit**: verificar que TODO elemento clicable
tenga `cursor: pointer`. Hoy hay incoherencias.

D3. **Focus visible accesible**: outline 2px solid acento en TODOS
los elementos focuseables.

D4. **Selección de texto** con `::selection { background:
var(--color-blue-subtle) }`. Detalle Apple.

D5. **Smooth scroll**: `html { scroll-behavior: smooth }`.

D6. **Hover color en filas tabla** (background +2% opacity).

D7. **Empty state con ilustración** en cada lista vacía. Hoy son
texto solo en muchas.

D8. **Status dots de 6px** en estado de factura (en vez de texto).

D9. **Tooltip con delay 500ms** consistente.

D10. **Toast nueva posición** bottom-right desktop.

### 5.2 P1 — Microinteracciones que enamoran

D11. **Number tick animation** cuando cambia el total de un trimestre.
Lib `react-countup` o implementación manual.

D12. **Confeti** al cerrar trimestre (canvas-confetti, 50KB).

D13. **Skeleton consistente** en TODAS las cargas de tabla.

D14. **Pulse en notificación nueva** del inbox.

D15. **Shake en error de validación** form.

D16. **Underline animado** en links activos.

D17. **Page transition fade** 200ms con react-router.

D18. **Optimistic UI** en marcar pagada / anular factura — UI cambia
antes de respuesta servidor.

D19. **Comando-K visible en header** con icono `⌘K`.

D20. **Atajos en footer** del CommandPalette.

### 5.3 P2 — Diferenciadores visuales (necesita Manuel)

D21. **Hero number 48px** en home (tu cifra fiscal principal).

D22. **Score AEAT con gauge circular** (de los 0-100 ya calculados).

D23. **Sparkline 30 días** en cards de cashflow.

D24. **Gradient sutil 1%** en cards Pro/Max planes.

D25. **Modo "presentación"** sin chrome para mostrar PDF al cliente.

D26. **Dark mode** completo (todas las variables ya están preparadas).

D27. **Noise grain background** muy sutil.

D28. **Backdrop blur en modales**.

D29. **Bottom sheet en móvil** en vez de modal.

D30. **Animación "Verifactu enviado"** con tick verde flotante.

### 5.4 P3 — Funcionalidades visuales nuevas

D31. **Línea temporal fiscal vertical** (sidebar derecha en
`/reports`) — datos ya en `fiscalTimeline.ts`.

D32. **Inbox de insights** con bell icon en header.

D33. **Calendar view de plazos** estilo Cron — drag para reprogramar
recordatorio personal.

D34. **Mini-dashboard en sidebar** con 3 números clave siempre
visibles (los de `businessSnapshot`).

D35. **Vista split-screen** "este trimestre vs el anterior".

D36. **Cards de cliente con avatar+nombre+revenue** estilo Mercury.

D37. **Bulk select en tablas** con shift-click range.

D38. **Inline edit en cualquier número** de factura.

D39. **Slash commands** en notas (`/fecha`, `/cliente`).

D40. **Comando-K con preview** lateral de resultados.

### 5.5 P4 — Reservados para post-Serie A

D41. **Animaciones Pixar-level** en 3 momentos (factura emitida,
pago recibido, trimestre cerrado).

D42. **Personalización de tema** completa por usuario.

D43. **Vista mapa** de clientes geolocalizada.

D44. **Streaming de cron status** en vivo.

D45. **Modo "negocio" móvil simplificado** — tres botones gigantes.

### 5.6 Ideas "tío" visuales (efectistas)

D46. **El Pulpo** (mascota error grave) — modal con dibujo SVG.

D47. **Fondo navy en pantalla cierre trimestre**.

D48. **Confeti diferente por % de margen** (más alto, más confeti).

D49. **Sonido sutil** al emitir factura (toggle off).

D50. **Easter egg**: clic 5 veces en el logo abre "About" con créditos
del equipo de las 5 visiones.

---

## 6. Las 5 visiones opinan sobre diseño

### Elena Vargas (fiscal)

"El diseño debe **mostrar la norma** en cada número fiscal. Tooltip
con cita exacta (`Art. 95 RIRPF`) en cada casilla. Hoy el tooltip
existe parcialmente — me gustaría verlo en TODO número AEAT."

**Prioridad Elena:** tooltips con norma (D9), número hero con score
AEAT (D22), línea temporal fiscal vertical (D31).

### Marcus Kowalski (técnico)

"Optimistic UI o nada. Adriana no debe esperar al servidor para ver
si su click funcionó. Lo demás son adornos. Y no metas confeti si
añade 200kb de JS."

**Prioridad Marcus:** optimistic UI (D18), skeleton consistente
(D13), focus visible (D3).

### Adriana Ferrer (usuaria)

"Yo solo necesito un botón GIGANTE 'EMITIR FACTURA' arriba a la
derecha en cada pantalla. Y que cuando me equivoque, no me asuste."

**Prioridad Adriana:** botón primario consistente top-right (D-?),
preview de qué pasará (ya en `actionPreview`), confeti al cerrar
trimestre (D12), empty states con ilustración (D7).

### Apple Engineer

"Quita la mitad. Lo que queda dóblalo en espacio. Si el botón está
solo, gana. La densidad iOS 18 es 14px texto, 24px padding, eso es
todo. Y por dios, `tabular-nums` ya."

**Prioridad Apple:** `tabular-nums` (D1), padding generoso ya está
correcto, pesos solo 400/500/700 (P2), cursor pointer audit (D2).

### Diego Folch (mercado)

"El diseño debe **enseñar la cifra** en 1 segundo. Hero number
gigante 48-64px de 'pago este trimestre'. Eso vende demos. Score
AEAT con gauge circular. Sparkline 30 días en cashflow. Confeti al
cerrar trimestre — la gente comparte screenshots."

**Prioridad Diego:** hero number (D21), gauge score AEAT (D22),
sparkline cashflow (D23), confeti (D12).

---

## 7. Detalles de micro-interacciones

### 7.1 Botones

```css
.btn-primary {
  transition:
    background-color 150ms ease-out,
    transform 100ms ease-out,
    box-shadow 150ms ease-out;
}
.btn-primary:hover {
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
.btn-primary:active {
  transform: scale(0.97);
}
```

### 7.2 Inputs

```css
.input {
  border: 1px solid var(--color-border-medium);
  transition:
    border-color 150ms,
    box-shadow 150ms;
}
.input:focus {
  border-color: var(--color-blue);
  box-shadow: 0 0 0 3px var(--color-blue-subtle);
  outline: none;
}
.input.error {
  border-color: var(--color-red);
  animation: shake 200ms ease-in-out 3;
}
@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-4px);
  }
  75% {
    transform: translateX(4px);
  }
}
```

### 7.3 Skeletons

```css
.skeleton {
  background: linear-gradient(
    90deg,
    var(--color-surface-alt) 0%,
    rgba(255, 255, 255, 0.6) 50%,
    var(--color-surface-alt) 100%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}
@keyframes shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
```

### 7.4 Number tick (sin lib)

```tsx
function TickingNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const start = display;
    const diff = value - start;
    const duration = 400;
    const startTime = performance.now();
    const animate = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - (1 - t) ** 3;
      setDisplay(start + diff * eased);
      if (t < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [value]);
  return <span>{Math.round(display).toLocaleString('es-ES')}€</span>;
}
```

### 7.5 Comando-K (atajos visibles)

```tsx
<Footer>
  <Kbd>⌘+N</Kbd> Nueva factura
  <Kbd>⌘+K</Kbd> Buscar
  <Kbd>↵</Kbd> Confirmar
  <Kbd>esc</Kbd> Cerrar
</Footer>
```

---

## 8. Tipografía, color, espaciado — investigación profunda

### 8.1 Tipografía decisiones

**Inter** ya está cargado. Inter es la elección correcta — open-source,
soporta tabular-nums, buena legibilidad. Alternativas valoradas y
descartadas:

- **SF Pro** — solo Apple, licencia restrictiva.
- **Geist** (Vercel) — open-source pero menos universal.
- **General Sans** — más decorativa, NO para fiscal.
- **JetBrains Mono** — usar SOLO para citas normativas (monospace).

**Pesos a permitir:** 400 / 500 / 600 / 700. Cuatro pesos máximo.
Nada de Light/ExtraLight (no se leen).

**Tamaños sistema:**

- 12px — labels secundarios.
- 13px — texto secundario.
- 14px — cuerpo principal desktop.
- 16px — cuerpo principal móvil.
- 18px — secciones.
- 24px — títulos página.
- 32px — títulos sección importante.
- 48-64px — hero numbers fiscales.

### 8.2 Color decisiones

El sistema actual está BIEN. No tocar.

Añadir solo:

- `--color-text-tabular-nums` para diferenciar números (mismo valor
  pero clase aplicada).
- `--color-gradient-pro-card` (1% diferencia top-bottom para Pro/Max).
- Variables dark mode preparadas (ya están comentadas? verificar).

### 8.3 Espaciado decisiones

Tailwind 4 ya da base 4. Mantener.

Añadir guidelines a `docs/DESIGN_TOKENS.md`:

- Componente atómico: padding 8-12px.
- Card pequeña: padding 16px.
- Card grande / hero: padding 24-32px.
- Sección entre cards: gap 16-24px.
- Página padding: 24-32px desktop, 16px móvil.

---

## 9. Componentes faltantes

Lo que NO existe en `components/ui/`:

- `Avatar.tsx` — para clientes (iniciales o foto).
- `Money.tsx` — wrapper con tabular-nums + formato es-ES.
- `Sheet.tsx` — bottom sheet móvil.
- `Tabs.tsx` — tabs con underline animado.
- `DataTable.tsx` — tabla con sort/filter/empty consistente.
- `Stepper.tsx` — onboarding 3 pasos.
- `Sparkline.tsx` (existe, mejorar).
- `Gauge.tsx` — para score AEAT.
- `Timeline.tsx` — vertical para hitos fiscales.
- `Kbd.tsx` — para atajos.
- `Combobox.tsx` — autocompletar con teclado.

---

## 10. Patrones móviles / responsive

### 10.1 Breakpoints sugeridos

- `< 640px` — móvil (iPhone, Android pequeño).
- `640-768px` — móvil grande / tablet pequeño.
- `768-1024px` — tablet.
- `> 1024px` — desktop.

### 10.2 Adaptaciones móvil necesarias

- Sidebar → bottom navigation (5 iconos máximo).
- Modal → bottom sheet (animación slide-up).
- Tablas densas → cards apilados.
- Tipografía base 16px en móvil (no 14).
- Padding página 16px (no 24).
- CTA primario fijo bottom con safe-area-inset-bottom.
- Touch target mínimo 44x44px.

### 10.3 PWA específico

- Manifest ya existe (Ola 22-may parcial).
- Service Worker para offline mínimo (lista de facturas en cache).
- Splash screens iOS preparadas (parcial).
- "Añadir a pantalla inicio" con prompt manual.

---

## 11. Accesibilidad y dark mode

### 11.1 Accesibilidad (WCAG 2.1 AA mínimo)

- Contraste 4.5:1 cuerpo, 3:1 títulos. **Verificar con axe DevTools**.
- Focus visible en TODOS los elementos interactivos (D3).
- `aria-label` en iconos sin texto.
- `aria-live="polite"` en toasts.
- Skip-to-content link en `<header>`.
- Modal con `role="dialog"` y `aria-modal="true"`.
- Tablas con `<th scope>` correcto.
- Form errors con `aria-describedby`.

### 11.2 Dark mode

Variables ya preparadas como light. Añadir:

```css
@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: #000000;
    --color-bg-elevated: #18181b;
    --color-surface: #1c1c1e;
    --color-surface-alt: #2c2c2e;
    --color-text: #ffffff;
    --color-text-secondary: rgba(255, 255, 255, 0.65);
    /* ... */
  }
}
```

Toggle manual via `data-theme="dark"` en `<html>`. Persistir en
localStorage.

---

## 12. Pendientes del back acumulados

### 12.1 Implementables sin Manuel

B1. **Detector duplicados de facturas** (Marcus M15) — función pura
similar a la de gastos pero para facturas emitidas.

B2. **Recomendación régimen óptimo** (Elena E11) — comparativa
ESTIMACIÓN_DIRECTA_SIMPLIFICADA vs NORMAL vs MÓDULOS para el usuario
concreto.

B3. **Calculadora cuota SS proyección** (E6) — reforma 2023+ con
tramos por base de cotización.

B4. **Modelo 720 + cripto** (E5) — integración Binance/Coinbase API
para autónomos con activos en exchanges. Necesita API keys del
usuario (no de Gainora).

B5. **Histórico tipo Instagram** (A12) — feed cronológico de acciones
del usuario con texto humano generado.

B6. **Buscador por NIF empresarial (BORME)** — el portal AEAT permite
consulta gratuita por NIF para datos de empresa.

B7. **Modo offline temporal con sync correlativo** (Marcus M3) —
service worker + IndexedDB + queue de sync.

B8. **Detección automática oportunidades fiscales ampliada** — añadir
3 reglas más al actual `fiscalOpportunities`:

- Cliente que paga >60 días → factor (Ley Morosidad).
- Compra >3.000€ con NIF extranjero → atención 347.
- Compras grandes en diciembre por encima del año → posible
  gastos personales que se intentan colar.

B9. **Validación VIES con cache compartido** — Marcus F2 — endpoint
que cachea (anonimizado) las validaciones de NIFs intracom durante
7 días.

B10. **TicketBAI completo** (no solo skeleton) — XML para 3
territorios con XSD validación.

B11. **Modelo 184 (atribución de rentas)** mejorado — falta
generador de PDF, sólo tenemos el cálculo.

B12. **Modelo 100 (renta IRPF)** completo — calculadora con tramos
2026, reducciones, mínimos personales.

B13. **Calendario fiscal sincronizable** (.ics export) — el autónomo
suscribe el calendario en su Apple/Google Calendar.

B14. **Recordatorio "guardar 25% para Hacienda"** automático al
cobrar — Marcus opina que debe ser ratio configurable.

B15. **Cron de health-check externo** (UptimeRobot free tier — ya
mencionado, no implementado).

### 12.2 Necesitan Manuel (claves, decisiones, UI)

- Activar Verifactu real (cert FNMT).
- Conectar Gemini Flash para mejorar NLP parsers.
- Cuenta WhatsApp Business Cloud API.
- Stripe Connect para cobros con tarjeta.
- Vercel / Railway deploy.
- Schemas Prisma para todas las features post-fiscal.
- Diseño concreto de cada pantalla nueva.

### 12.3 Documentos de Olas pasadas pendientes de aplicar

- Migración Prisma de tabla `Subscription` (Ola 7 feature gating).
- Migración Prisma de tabla `VerifactuSubmission` (Ola 3 doc).
- Migración Prisma de tabla `AuditLog` con diff JSON (Ola 1.3).
- Cifrado pgcrypto NIF/IBAN (Ola 1.2 toolkit, falta migración).

---

## 13. Orden de trabajo propuesto

Diego firma. Manuel decide final.

### Wave-front-1 (1 sesión) — Microcambios cosméticos

Trabajo en `client/` con cambios atómicos, fáciles de revertir.

- D1 tabular-nums helper + aplicar en `Money` component (crear).
- D2 cursor pointer audit con grep.
- D3 focus visible global en CSS.
- D4 selection color.
- D5 smooth scroll.
- D6 hover bg en filas tabla.
- D7 EmptyState consistente.
- D8 status dots.

### Wave-front-2 (1 sesión) — Componentes nuevos

- `Money.tsx`, `Kbd.tsx`, `Tabs.tsx`, `Sheet.tsx`.
- `Gauge.tsx` para score AEAT.
- `Avatar.tsx` con iniciales.

### Wave-front-3 (2 sesiones) — Micro-interacciones

- D11 Number tick animation.
- D13 Skeleton consistente.
- D17 Page transitions.
- D18 Optimistic UI en marcar pagada.
- D19+D20 Comando-K visible + atajos footer.

### Wave-back-A (1-2 sesiones) — Pendientes ligeros

- B1 detector duplicados facturas.
- B2 recomendador régimen.
- B3 calculadora SS proyección.
- B8 +3 reglas oportunidades.
- B9 VIES cache.

### Wave-back-B (2 sesiones) — Más sustancia

- B10 TicketBAI completo.
- B11 Modelo 184 PDF generator.
- B12 Modelo 100 calculadora.
- B13 .ics calendar export.
- B5 histórico Instagram.

### Wave-deferred — Esperan Manuel

- D21-D30 (cambios visuales notables).
- B4 (cripto exchanges API).
- B7 (offline temporal).
- Todo lo de schemas Prisma + UI.

---

## 14. Reglas que NO se rompen al ejecutar

1. **NO se toca layout actual sin Manuel.** Microcambios en estilos
   CSS y componentes UI nuevos sin impacto layout sí. Rediseños
   completos no.
2. **NO se mete dependencia JS pesada** sin justificar (`react-countup`,
   `canvas-confetti` permitidos por pequeños; lottie no).
3. **NO se toca `LandingPage.tsx` ni `LandingPage.css`** (regla 0 bis
   por rollback del 22-may).
4. **Cada microcambio commiteable independiente** para reversión fácil.
5. **Tests pasan tras cada cambio.** Si una microinteracción rompe un
   test, fix o revert.
6. **TypeScript strict verde.**

---

## 15. GOAL para arrancar trabajo

> **Empieza por Wave-front-1 (microcambios cosméticos seguros), commit
> tras cada microcambio en rama `claude/diseno-front-1`. NO toques
> LandingPage. Luego Wave-front-2. Después alterna con Wave-back-A.
> Para Wave-front-3 (microinteracciones más fuertes) avísame antes con
> ejemplos en sandbox aislado. NO mergees a main sin que yo revise
> visualmente. NO toques layout sin pedir referencia visual concreta.**

---

## 16. Firma del comité

**Apple Engineer** — "Aprobado siempre que sea reductivo, no aditivo.
Si añades dos cosas, quita una vieja. Sin objeciones a Wave-front-1."

**Adriana** — "Aprobado si añade botón gigante 'EMITIR FACTURA' y
empty states que no me asusten."

**Marcus** — "Aprobado si tabular-nums y optimistic UI van antes que
confeti. Confeti es lo último."

**Elena** — "Aprobado si tooltip con norma aparece en cada número
fiscal. Sin objeciones."

**Diego** — "Aprobado. Hero number 48px + gauge score AEAT + sparkline
cashflow + confeti trimestre cerrado son los 4 que más venden demos."

---

_Generado tras investigación 10 apps premium + análisis del front
Gainora actual + 5 visiones × 12 categorías de patrones._
