import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const readSrc = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const themeService = readSrc("../src/services/themeService.ts");
const themeContext = readSrc("../src/theme/ThemeContext.tsx");
const css = readSrc("../src/index.css");
const header = readSrc("../src/components/layout/Header.tsx");
const brandLogo = readSrc("../src/components/logo/BrandLogo.tsx");
const brandRotation = readSrc("../src/components/logo/useBrandRotation.ts");
const brandRotator = readSrc("../src/components/logo/BrandLogoRotator.tsx");
const brandAssets = readSrc("../src/components/logo/brandAssets.ts");
const christmasScene = readSrc("../src/components/theme/ChristmasScene.tsx");
const christmasTree = readSrc("../src/components/theme/ChristmasTree.tsx");
const christmasSnow = readSrc("../src/components/theme/ChristmasSnowfall.tsx");
const santaSleigh = readSrc("../src/components/theme/SantaSleighFlyby.tsx");
const christmasGarland = readSrc("../src/components/theme/ChristmasGarland.tsx");
const carolControl = readSrc("../src/components/theme/ChristmasCarolControl.tsx");
const christmasMusic = readSrc("../src/services/christmasMusicService.ts");
const themeManager = readSrc("../src/components/admin/ThemeManager.tsx");
const accountViews = readSrc("../src/components/views/AccountViews.tsx");
const app = readSrc("../src/App.tsx");
const main = readSrc("../src/main.tsx");
const appLoader = readSrc("../src/components/common/AppLoader.tsx");
const footer = readSrc("../src/components/layout/Footer.tsx");


test("el tema se persiste y aplica los 16 tokens documentados", () => {
  for (const required of [
    "velyxora_theme_v1",
    "root.dataset.theme",
    "applyStoredTheme",
    "THEME_IDS",
    "root.style.setProperty",
    "--theme-radius",
  ]) {
    assert.ok(themeService.includes(required), `themeService debe incluir "${required}"`);
  }
  for (const token of [
    "bgMain", "bgSecondary", "surface", "surfaceElevated", "surfaceHover",
    "primary", "primaryHover", "primaryGlow", "violetBright", "accentGlow",
    "textPrimary", "textSecondary", "textMuted", "borderSubtle", "borderFocus",
  ]) {
    assert.ok(themeService.includes(token), `el contrato debe declarar "${token}"`);
  }
  assert.ok(main.includes("themeService.applyStoredTheme()"), "el tema debe aplicarse antes del primer render");
  assert.ok(main.includes("ThemeProvider"), "la app debe montarse dentro de ThemeProvider");
  assert.equal(themeContext.includes("pointerdown"), false, "el primer gesto no debe arrancar y detener la música a la vez");
  assert.ok(themeContext.includes("christmasMusic.stop()"), "salir de Navidad debe detener la música");
});

test("las paletas coinciden con docs/themes y migran el id cyberpunk", () => {
  for (const theme of ["velyxora", "christmas", "tokyo-night", "cyberpunk-purple"]) {
    assert.ok(themeService.includes(`'${theme}'`), `debe existir el tema ${theme}`);
  }
  // Christmas Magic
  for (const color of ["#04120C", "#0B2518", "#B4232B", "#E6C879", "#FFF7E8", "#254734"]) {
    assert.ok(themeService.includes(color), `Christmas debe usar ${color} de docs/themes`);
  }
  // Tokyo Night
  for (const color of ["#1A1B26", "#24283B", "#7AA2F7", "#F7768E", "#C0CAF5", "#292E42"]) {
    assert.ok(themeService.includes(color), `Tokyo Night debe usar ${color} de docs/themes`);
  }
  // Cyberpunk Purple
  for (const color of ["#080611", "#19122B", "#7C3AED", "#C084FC", "#F5F3FF", "#35264F"]) {
    assert.ok(themeService.includes(color), `Cyberpunk Purple debe usar ${color} de docs/themes`);
  }
  assert.ok(themeService.includes("value === 'cyberpunk'"), "el id anterior debe migrar a cyberpunk-purple");
  assert.ok(css.includes("--vx-bg: var(--bg-main)"), "los alias deben derivar del token bg-main");
  assert.ok(css.includes("--color-slate-400: var(--text-secondary)"), "la paleta debe derivar de text-secondary");
  assert.ok(css.includes("--radius-xl: var(--theme-radius)"), "el radio debe seguir el tema");
});

test("los dos logos de logo 3 alternan en topbar, footer, carga y login", () => {
  assert.ok(brandLogo.includes("useBrandRotation"), "el topbar debe usar la rotación compartida");
  assert.ok(brandRotator.includes("useBrandRotation"), "el rotador debe compartir la rotación");
  assert.ok(brandRotator.includes("images.map"), "el rotador debe alternar ambos logos");
  assert.ok(footer.includes("BrandLogoRotator"), "el footer debe alternar ambos logos");
  assert.ok(appLoader.includes("BrandLogoRotator"), "la pantalla de carga debe alternar ambos logos");
  assert.ok(accountViews.includes("BrandLogoRotator"), "el login debe alternar ambos logos");
});

test("el logo del topbar alterna entre los dos archivos de logo 3", () => {
  assert.ok(brandAssets.includes("brand/velyxora-logo-3.webp"), "debe usar el logo 3");
  assert.ok(brandAssets.includes("brand/velyxora-logo-3-1.webp"), "debe usar la variante 3.1");
  assert.ok(brandRotation.includes("preferences.logoRotation"), "la rotación debe ser configurable");
  assert.ok(brandRotation.includes("preferences.logoIntervalMs"), "el intervalo debe venir de las preferencias");
  assert.ok(brandLogo.includes("images.map"), "el topbar debe alternar ambos logos también en móvil");
  assert.doesNotMatch(brandLogo, /sm:hidden/, "el topbar no debe volver al isotipo estático en móvil");
  assert.ok(header.split("<BrandLogo").length - 1 === 1, "el topbar no debe duplicar la marca");
});

test("la escena sigue la especificación: aura, nieve canvas, árbol, guirnalda y trineo", () => {
  for (const required of ["ChristmasTree", "xm-aura"]) {
    assert.ok(christmasScene.includes(required), `la escena debe incluir "${required}"`);
  }
  for (const required of ["requestAnimationFrame", "devicePixelRatio", "visibilitychange", "mobile ? 30 : 45", "mobile ? 50 : 100"]) {
    assert.ok(christmasSnow.includes(required), `la nieve debe incluir "${required}"`);
  }
  assert.ok(christmasTree.includes('/svg/arbolnavidad.svg'));
  assert.ok(christmasScene.includes('/svg/chimenea.svg'));
  for (const name of ['arbolnavidad','chimenea']) {
    const asset=readSrc(`../public/svg/${name}.svg`);
    assert.match(asset, /<svg\b/);
    assert.doesNotMatch(asset, /<script|<foreignObject/i);
  }
  assert.ok(christmasGarland.includes("length: 16"), "la guirnalda debe tener 16 bombillas");
  assert.ok(css.includes(".xm-bulb:nth-child(n+9)"), "en móvil deben quedar 8 bombillas");
  assert.ok(css.includes("@keyframes xm-santa-fly"), "Papá Noel debe cruzar la pantalla");
  assert.ok(css.includes("animation: xm-santa-fly 34s linear 3s infinite"), "el trineo cruza cada 34 s tras 3 s");
  assert.ok(css.includes(".xm-tree-layer"), "el árbol debe tener una capa visible sobre el contenido");
  assert.ok(app.includes("ChristmasTreeLayer"), "la app debe montar la capa del árbol");
  assert.ok(css.includes("@media (max-width: 640px)"), "el árbol debe escalar en móvil");
});

test("el trineo lleva los renos delante y Papá Noel dentro del trineo", () => {
  assert.ok(santaSleigh.includes('data-lead="reindeer"'), "los renos deben liderar el vuelo");
  assert.ok(santaSleigh.includes('/svg/papanoel.svg'));
  const artwork = readSrc('../public/svg/papanoel.svg');
  assert.equal(artwork.match(/<use xlink:href="#reindeer-\d"/g)?.length, 5);
  assert.match(artwork, /id="santa-body">\s*<animateTransform/);
  assert.ok(artwork.indexOf('#reindeer-4') < artwork.indexOf('id="sleigh-rock"'));
  assert.match(artwork, /translate\(940 190\) scale\(.88\)">\s*<use xlink:href="#reindeer-4"/);
});

test("los villancicos suenan con volumen audible y control flotante", () => {
  assert.ok(christmasMusic.includes("AudioContext"), "la música debe usar Web Audio");
  assert.ok(christmasMusic.includes("master.gain.setValueAtTime(0.0001"), "debe arrancar en silencio y subir");
  assert.ok(christmasMusic.includes("exponentialRampToValueAtTime(0.38"), "el volumen debe ser audible");
  assert.ok(christmasMusic.includes("createDynamicsCompressor"), "debe evitar saturación");
  assert.ok(christmasMusic.includes(".resume()"), "debe esperar al resume del navegador");
  assert.ok(christmasMusic.includes("sparkle") && christmasMusic.includes("bell"), "debe sonar a campanillas");
  assert.equal(/https?:\/\//.test(christmasMusic), false, "no debe descargar audio externo");
  assert.ok(carolControl.includes('aria-pressed={playing}'), "el control debe anunciar su estado");
  assert.ok(carolControl.includes('className="xm-carol"'), "el control debe ser flotante");
  assert.ok(app.includes("ChristmasCarolControl"), "el control debe montarse en la aplicación");
});

test("el gestor de temas del admin ofrece búsqueda, tarjetas y modal", () => {
  for (const required of [
    "Buscar tema, color o estilo",
    "ThemePreviewModal",
    'role="dialog"',
    'aria-modal="true"',
    "Aplicar tema",
    "logoRotation",
    "LOGO_INTERVALS",
  ]) {
    assert.ok(themeManager.includes(required), `ThemeManager debe incluir "${required}"`);
  }
  assert.ok(accountViews.includes("ThemeManager"), "el panel admin debe integrar el gestor de temas");
});

test("la pantalla de carga, modales y escena usan tokens y accesibilidad", () => {
  for (const required of [
    "var(--bg-main)",
    "var(--surface)",
    "var(--primary-strong)",
    "var(--violet-bright)",
    "var(--text-secondary)",
  ]) {
    assert.ok(css.includes(required), `index.css debe incluir "${required}"`);
  }
  assert.ok(css.includes("pointer-events: none"), "la escena no debe bloquear la interacción");
  assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"), "debe respetar movimiento reducido");
  assert.ok(css.includes('html[data-reduce-motion="true"] .xm-santa'), "el ajuste de movimiento debe ocultar el trineo");
});
