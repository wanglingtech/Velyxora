import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const readSrc = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const header = readSrc("../src/components/layout/Header.tsx");
const footer = readSrc("../src/components/layout/Footer.tsx");
const app = readSrc("../src/App.tsx");
const floating = readSrc("../src/components/common/FloatingSupportButton.tsx");
const toasts = readSrc("../src/components/common/ToastContainer.tsx");
const indexHtml = readSrc("../index.html");
const commandPalette = readSrc("../src/components/common/CommandPalette.tsx");
const indexCss = readSrc("../src/index.css");

test("la paleta de búsqueda bloquea el scroll de la página de fondo", () => {
  assert.ok(
    commandPalette.includes("useScrollLock"),
    "la paleta debe usar el bloqueo de scroll compartido",
  );
  assert.match(
    commandPalette,
    /onClick=\{onClose\}/,
    "la paleta debe cerrarse al hacer clic fuera del diálogo",
  );
});

test("el footer ocupa el ancho completo y comparte la superficie del topbar", () => {
  const mainEnd = app.indexOf("</main>");
  const footerIndex = app.indexOf("<Footer");
  assert.ok(mainEnd > -1 && footerIndex > mainEnd, "el footer debe renderizarse fuera de <main>");
  assert.ok(footer.includes("bg-[#08090D]/90"), "el footer debe usar la superficie del topbar");
  assert.ok(footer.includes("backdrop-blur-md"), "el footer debe compartir el blur del topbar");
  assert.equal(
    indexCss.includes('html[data-theme="christmas"] .app-footer'),
    false,
    "el tema navideño no debe volver transparente el footer",
  );
});

test("tablet mantiene villancicos y árbol sin invadir la navegación inferior", () => {
  assert.match(
    indexCss,
    /@media \(max-width: 1023px\) \{\s*\.xm-carol \{ bottom: calc\(4\.75rem \+ env\(safe-area-inset-bottom\)\); \}/,
    "el botón de villancicos debe elevarse sobre MobileNav hasta 1023px",
  );
  assert.match(
    indexCss,
    /@media \(min-width: 768px\) and \(max-width: 1023px\) \{\s*\.xm-tree \{[^}]*width: 140px;/,
    "el árbol debe compactarse en tablet",
  );
  assert.match(indexCss, /\.xm-tree-layer \{[^}]*z-index: 1;/);
});

test("el Header conserva identidad, menú, cuenta y estado de servicio", () => {
  for (const required of [
    'aria-label={isMobileMenuOpen ? "Cerrar menú" : "Abrir menú"}',
    "BrandLogo",
    'aria-label="Menú de cuenta"',
    "Administración",
    "Estado del servicio",
  ]) {
    assert.ok(header.includes(required), `el Header debe conservar "${required}"`);
  }
});

test("la marca del Header se renderiza una sola vez", () => {
  assert.equal(
    header.split("<BrandLogo").length - 1,
    1,
    "el Header debe montar un único componente de marca para evitar el duplicado",
  );
  assert.equal(header.includes("VelyxoraLogo"), false, "el Header no debe montar dos variantes del logo");
});

test("el Header adapta densidad por breakpoint sin desbordar", () => {
  for (const required of ["sm:hidden", "hidden sm:flex", "hidden lg:inline-flex", "hidden md:flex", "min-w-0"]) {
    assert.ok(header.includes(required), `el Header debe incluir "${required}"`);
  }
  assert.doesNotMatch(header, /\bw-screen\b/, "el Header no debe usar el ancho completo del viewport");
  assert.equal(header.includes("overflow-x"), false, "el Header no debe ocultar el desbordamiento");
});

test("el estado de servicio no se comunica solo por color", () => {
  assert.ok(header.includes('role="status"'), "el estado debe ser un role=status");
  assert.ok(header.includes("SERVICE_STATE_LABELS[state]"), "el estado debe mostrar la etiqueta textual");
  assert.ok(header.includes("SERVICE_STATE_DOTS[state]"), "el estado debe conservar el punto de color");
  assert.doesNotMatch(header, /truncate[^"]*SERVICE_STATE_LABELS/, "la etiqueta de estado no debe truncarse");
});

test("el Footer reorganiza su contenido con grid y wrap, sin anchos que desborden", () => {
  for (const required of [
    "flex-wrap",
    "min-w-0",
    "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]",
    'aria-label="Enlaces del sitio"',
    'aria-label="Redes sociales y comunidad"',
    "onNavigate('support')",
  ]) {
    assert.ok(footer.includes(required), `el Footer debe incluir "${required}"`);
  }
  assert.doesNotMatch(footer, /min-w-\[\d{3,}px\]|w-\[\d{3,}px\]/, "el Footer no debe fijar anchos grandes en píxeles");
  assert.equal(footer.includes("overflow-x"), false, "el Footer no debe ocultar el desbordamiento");
});

test("el botón flotante de apoyo es accesible y respeta las safe areas", () => {
  for (const required of [
    "<button",
    'aria-label="Apoyar VELYXORA"',
    "safe-area-inset-bottom",
    "safe-area-inset-right",
    "z-40",
  ]) {
    assert.ok(floating.includes(required), `el botón flotante debe incluir "${required}"`);
  }
  assert.equal(floating.includes("animate-pulse"), false, "el botón no debe pulsar");
});

test("los avisos emergentes no colisionan con el botón flotante", () => {
  assert.ok(toasts.includes("top-24"), "los avisos deben anclarse arriba");
  assert.doesNotMatch(toasts, /bottom-4/, "los avisos no deben compartir la esquina inferior del botón flotante");
});

test("el shell integra el aviso y el botón de apoyo reutilizando el flujo existente", () => {
  for (const required of [
    "SupportPromptModal",
    "FloatingSupportButton",
    "shouldShowSupportPrompt",
    "markSupportPromptShown",
    "activeView !== 'support'",
  ]) {
    assert.ok(app.includes(required), `App debe incluir "${required}"`);
  }
  assert.ok(app.includes("handleNavigate('support')"), "el apoyo debe navegar a la vista existente");
});

test("el cuerpo no oculta el desbordamiento horizontal a nivel de página", () => {
  assert.equal(indexHtml.includes("overflow-x-hidden"), false, "index.html no debe ocultar el desbordamiento");
});