import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { THEMES, THEME_IDS } from "../src/services/themeCatalog";

const readSrc = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
const repoPath = (relative: string) => fileURLToPath(new URL(`../../${relative}`, import.meta.url));

const themeService = readSrc("../src/services/themeService.ts");
const themeCatalog = readSrc("../src/services/themeCatalog.ts");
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


test("el tema se persiste y aplica los 15 tokens documentados", () => {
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
    assert.ok(themeCatalog.includes(token), `el contrato debe declarar "${token}"`);
  }
  assert.ok(main.includes("themeService.applyStoredTheme()"), "el tema debe aplicarse antes del primer render");
  assert.ok(main.includes("ThemeProvider"), "la app debe montarse dentro de ThemeProvider");
  assert.equal(themeContext.includes("pointerdown"), false, "el primer gesto no debe arrancar y detener la música a la vez");
  assert.ok(themeContext.includes("christmasMusic.stop()"), "salir de Navidad debe detener la música");
});

test("el catálogo implementa los 18 temas y respeta docs/themes", () => {
  assert.deepEqual(
    [...THEME_IDS],
    [
      "velyxora", "christmas", "tokyo-night", "cyberpunk-purple", "anime-cyber",
      "anime-dream", "cosmic-universe", "developer-studio", "dracula-night",
      "glassmorphism", "gothic-eclipse", "hacker-terminal", "industrial-tech",
      "luxury-gold", "neural-ai", "retro-computer", "rock-metal", "synthwave-80s",
    ],
    "el registro debe exponer los 18 temas en orden estable",
  );
  assert.equal(THEMES.length, 18);
  assert.equal(new Set(THEME_IDS).size, THEME_IDS.length, "los ids no deben repetirse");
  for (const theme of THEMES) {
    assert.ok(theme.name && theme.description && theme.tags.length > 0, `${theme.id} debe describirse`);
    assert.equal(theme.swatches.length, 4, `${theme.id} debe mostrar 4 muestras`);
    assert.ok(theme.borderRadius, `${theme.id} debe declarar radio base`);
  }
  assert.ok(themeService.includes("value === 'cyberpunk'"), "el id anterior debe migrar a cyberpunk-purple");
  assert.ok(css.includes("--vx-bg: var(--bg-main)"), "los alias deben derivar del token bg-main");
  assert.ok(css.includes("--color-slate-400: var(--text-secondary)"), "la paleta debe derivar de text-secondary");
  assert.ok(css.includes("--radius-xl: var(--theme-radius)"), "el radio debe seguir el tema");
});

const DOC_TOKENS = [
  "bgMain", "bgSecondary", "surface", "surfaceElevated", "surfaceHover",
  "primary", "primaryHover", "primaryGlow", "violetBright", "accentGlow",
  "textPrimary", "textSecondary", "textMuted", "borderSubtle", "borderFocus",
] as const;

test("cada documento de docs/themes coincide con la paleta implementada", () => {
  const docsDir = repoPath("docs/themes");
  const files = readdirSync(docsDir).filter(
    (file) => file.endsWith(".md") && !file.startsWith("_") && file !== "README.md",
  );
  assert.ok(files.length >= 16, "debe haber un documento por tema artístico");
  for (const file of files) {
    const text = readFileSync(join(docsDir, file), "utf8");
    const id = text.match(/\| ID \| `([^`]+)`/)?.[1];
    assert.ok(id, `${file} debe declarar su ID`);
    const theme = THEMES.find((item) => item.id === id);
    assert.ok(theme, `${file} debe existir en el catálogo (${id})`);
    for (const token of DOC_TOKENS) {
      const value = text.match(new RegExp("`" + token + "`[^|]*\\| `([^`]+)`"))?.[1];
      assert.ok(value, `${file} debe documentar ${token}`);
      assert.equal(theme.colors[token], value, `${id}.${token} debe coincidir con ${file}`);
    }
  }
});

test("cada tema tiene su carpeta SVG y arte ambiental propio", () => {
  const themesDir = repoPath("frontend/public/svg/themes");
  const folders = readdirSync(themesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(folders, [...THEME_IDS].sort(), "cada ThemeId debe tener su carpeta");

  const loose = readdirSync(repoPath("frontend/public/svg"), { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);
  assert.deepEqual(loose, [], "no debe haber SVG sueltos fuera de las carpetas de tema");

  for (const theme of THEMES) {
    if (theme.id === "christmas") continue;
    const asset = readFileSync(join(themesDir, theme.id, "ambient.svg"), "utf8");
    assert.match(asset, /<svg\b/, `${theme.id}/ambient.svg debe ser un SVG`);
    assert.doesNotMatch(asset, /<script|<foreignObject|<animate/i, `${theme.id} no debe ejecutar código ni animarse`);
    assert.ok(
      asset.toLowerCase().includes(theme.colors.primary.toLowerCase()),
      `${theme.id}/ambient.svg debe usar el color primario del tema`,
    );
  }

  for (const name of ["tree", "fireplace", "santa", "lights"]) {
    const asset = readFileSync(join(themesDir, "christmas", `${name}.svg`), "utf8");
    assert.match(asset, /<svg\b/, `christmas/${name}.svg debe ser un SVG`);
    assert.doesNotMatch(asset, /<script|<foreignObject/i, `christmas/${name}.svg no debe ejecutar código`);
    assert.doesNotMatch(asset, /<filter\b|filter="url\(/, `christmas/${name}.svg no debe usar filtros SVG (coste alto en móvil)`);
    assert.doesNotMatch(asset, /<animate|<animateTransform/i, `christmas/${name}.svg debe ser arte estático sin SMIL`);
    assert.doesNotMatch(asset, /<style\b/i, `christmas/${name}.svg no debe incluir CSS animado interno`);
  }

  const ambient = readSrc("../src/components/theme/ThemeAmbient.tsx");
  assert.ok(ambient.includes("/svg/themes/${theme}/ambient.svg"), "el arte debe resolverse por carpeta de tema");
  assert.ok(ambient.includes("theme === 'christmas'"), "Navidad usa su escena propia, no el arte ambiental");
  assert.ok(app.includes("ThemeAmbient"), "la app debe montar el arte ambiental");
  assert.ok(css.includes(".theme-ambient"), "el arte ambiental debe tener su capa CSS");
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
  for (const required of [
    "requestAnimationFrame",
    "devicePixelRatio",
    "visibilitychange",
    "IntersectionObserver",
    "hardwareConcurrency",
    "deviceMemory",
    "lowPower",
    "makeFlakeSprites",
    "frameBudget",
    "prefers-reduced-motion: reduce",
    "mobile ? (lowPower ? 24 : 30) : tablet ? (lowPower ? 28 : 36) : (lowPower ? 36 : 45)",
    "mobile ? (lowPower ? 28 : 40) : tablet ? (lowPower ? 36 : 52) : (lowPower ? 55 : 80)",
    "lowPower || mobile || tablet ? 1 : 1.25",
  ]) {
    assert.ok(christmasSnow.includes(required), `la nieve debe incluir "${required}"`);
  }
  assert.ok(christmasTree.includes('/svg/themes/christmas/tree.svg?v=4'));
  assert.ok(christmasTree.includes('decoding="async"'));
  assert.ok(christmasScene.includes('/svg/themes/christmas/fireplace.svg?v=4'));
  assert.ok(christmasScene.includes('xm-fire-glow'));
  assert.ok(christmasScene.includes('useScenePaused'));
  assert.ok(christmasScene.includes('xm-paused'));
  const christmasMotion = readSrc("../src/components/theme/christmasMotion.ts");
  assert.ok(christmasMotion.includes("IntersectionObserver"));
  assert.ok(christmasMotion.includes("visibilitychange"));
  assert.ok(christmasMotion.includes("xmHidden"));
  assert.ok(readSrc('../src/main.tsx').includes('settingsService.getSettings()'), 'el ajuste de movimiento reducido debe aplicarse al arrancar');
  assert.ok(css.includes("@keyframes xm-santa-fly"), "Papá Noel debe cruzar la pantalla");
  assert.ok(css.includes("animation: xm-santa-fly 34s linear 3s infinite"), "el trineo cruza cada 34 s tras 3 s");
  assert.ok(css.includes("@keyframes xm-tree-sway"), "el árbol mece con transform");
  assert.ok(css.includes("@keyframes xm-fire-pulse"), "el brillo de la chimenea usa opacidad");
  assert.ok(css.includes("@keyframes xm-garland-glow"), "la guirnalda pulsa con opacidad");
  assert.match(css, /@keyframes xm-tree-sway \{[^}]*transform: translate3d/s, "el balanceo debe ser GPU-friendly");
  assert.match(css, /@keyframes xm-fire-pulse \{[^}]*opacity/s, "el fuego debe animar solo opacidad");
  assert.doesNotMatch(css.slice(css.indexOf("/* Christmas Magic")), /filter:|drop-shadow|blur\(/, "la escena navideña no debe usar filtros CSS");
  assert.ok(css.includes("animation-play-state: paused !important"), "las animaciones deben pausarse fuera de pantalla u ocultas");
  assert.ok(css.includes('html[data-xm-hidden="true"] .xm-santa'), "la visibilidad de pestaña debe pausar la escena");
  assert.ok(css.includes(".xm-tree-layer"), "el árbol debe tener una capa visible sobre el contenido");
  assert.ok(app.includes("ChristmasTreeLayer"), "la app debe montar la capa del árbol");
  assert.ok(css.includes("@media (max-width: 640px)"), "el árbol debe escalar en móvil");
});

test("la guirnalda usa el SVG secuencial y escala sin desbordar", () => {
  assert.ok(christmasGarland.includes('/svg/themes/christmas/lights.svg?'));
  assert.ok(christmasGarland.includes('decoding="sync"'));
  assert.ok(christmasGarland.includes('fetchPriority="high"'));
  assert.ok(christmasGarland.includes('className="xm-garland"'));
  assert.ok(christmasGarland.includes('aria-hidden="true"'));
  assert.ok(christmasGarland.includes('?v=4'));
  const lights = readSrc('../public/svg/themes/christmas/lights.svg');
  assert.match(lights, /<pattern id="cl-infinite-lights"/, "el patrón debe repetirse horizontalmente");
  assert.match(lights, /height="125"/, "el arte debe conservar su altura de diseño");
  assert.doesNotMatch(lights, /<style\b|@keyframes|@media/i, "la guirnalda debe ser arte estático; el pulso vive en CSS");
  assert.ok(css.includes("--xm-lights-scale"), "la escala debe ser responsive");
  assert.ok(css.includes("transform: scale(var(--xm-lights-scale))"), "la imagen debe escalarse sin deformar");
  assert.equal(css.includes(".xm-bulb"), false, "las bombillas CSS anteriores deben retirarse");
  assert.ok(css.includes('html[data-reduce-motion="true"] .xm-garland-strip'), "el ajuste interno debe ocultar la guirnalda");
});

test("el trineo lleva los renos delante y Papá Noel dentro del trineo", () => {
  assert.ok(santaSleigh.includes('data-lead="reindeer"'), "los renos deben liderar el vuelo");
  assert.ok(santaSleigh.includes('/svg/themes/christmas/santa.svg'));
  const artwork = readSrc('../public/svg/themes/christmas/santa.svg');
  assert.equal(artwork.match(/<use xlink:href="#reindeer-\d"/g)?.length, 5);
  assert.doesNotMatch(artwork, /<animate|<animateTransform/i, "el trineo debe ser estático; el vuelo vive en CSS");
  assert.ok(artwork.includes('id="santa-body"'));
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
  assert.ok(css.includes("animation: none !important; transition: none !important"), "movimiento reducido debe desactivar animaciones y transiciones");
  assert.ok(css.includes('html[data-reduce-motion="true"] .xm-santa'), "el ajuste de movimiento debe ocultar el trineo");
});
