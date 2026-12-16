import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  clampZoom,
  detectSvgRisks,
  isExternalUrl,
  measureSvg,
  pngDimensions,
  stripExternalUrls,
  SVG_EXAMPLES,
  validateSvg,
} from '../src/services/svgStudio';
import { getToolById, getToolRunnerKind } from '../src/registry/tools';

test('valida XML, raíz, xmlns y ejemplos del editor SVG', () => {
  for (const example of SVG_EXAMPLES) {
    const result = validateSvg(example.code);
    assert.equal(result.valid, true, `${example.name}: ${result.errors.map((error) => error.message).join('; ')}`);
    assert.equal(result.root, 'svg');
    assert.ok(result.elements >= 3);
  }
  const mismatched = validateSvg('<svg xmlns="http://www.w3.org/2000/svg"><g></svg>');
  assert.equal(mismatched.valid, false);
  assert.match(mismatched.errors[0].message, /Se esperaba <\/g>|Falta cerrar/);
  assert.equal(validateSvg('<div xmlns="http://www.w3.org/1999/xhtml"></div>').valid, false);
  assert.match(validateSvg('<svg></svg>').errors.map((error) => error.message).join(' '), /xmlns/);
  assert.equal(validateSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>').valid, true);
  assert.equal(validateSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width=10 /></svg>').valid, false);
  assert.equal(validateSvg('').valid, false);
});

test('detecta URLs activas y animaciones que intentan cambiar atributos peligrosos', async () => {
  const animated = `<svg xmlns="http://www.w3.org/2000/svg">
    <a href="#x"><animate attributeName="href" values="javascript:alert(1)"/><rect width="1" height="1"/></a>
    <image href="data:image/svg+xml;base64,PHN2Zz4="/>
  </svg>`;
  const risks = detectSvgRisks(animated);
  assert.ok(risks.scripts >= 1);
  const frame = await readFile('frontend/public/svg-studio/frame.js', 'utf8');
  assert.match(frame, /URL_TARGETS/);
  assert.match(frame, /ACTIVE_URL/);
  assert.match(frame, /animatetransform/);
});

test('inventaría scripts, eventos y recursos externos sin marcar los ejemplos', () => {
  const risky = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">
    <script>alert(2)</script>
    <image href="https://example.org/a.png"/>
    <a href="javascript:alert(3)"><rect width="1" height="1"/></a>
    <style>@import url("https://example.org/x.css"); .x{fill:url(https://example.org/p.svg#g)}</style>
  </svg>`;
  const risks = detectSvgRisks(risky);
  assert.equal(risks.scripts, 2);
  assert.equal(risks.events, 1);
  assert.ok(risks.external >= 2, `externos detectados: ${risks.external}`);
  assert.ok(risks.items.some((item) => item.kind === 'script'));
  assert.ok(risks.items.some((item) => item.kind === 'external'));
  for (const example of SVG_EXAMPLES) assert.equal(detectSvgRisks(example.code).total, 0, example.name);
  assert.equal(isExternalUrl('https://cdn.example/a.svg'), true);
  assert.equal(isExternalUrl('//cdn.example/a.svg'), true);
  assert.equal(isExternalUrl('#gradient'), false);
  assert.equal(isExternalUrl('data:image/png;base64,AA=='), false);
  const cleaned = stripExternalUrls('@import url("https://x.test/a.css"); .a{fill:url(#local)} .b{fill:url(https://x.test/b.svg#g)}');
  assert.doesNotMatch(cleaned, /https?:/);
  assert.match(cleaned, /url\(#local\)/);
});

test('mide dimensiones, limita zoom y acota la exportación PNG', () => {
  assert.deepEqual(measureSvg('<svg viewBox="0 0 320 200" width="100%"></svg>'), {
    width: 320, height: 200, viewBoxWidth: 320, viewBoxHeight: 200,
  });
  const sized = measureSvg('<svg width="640px" height="360" viewBox="0 0 64 36"></svg>');
  assert.equal(sized.width, 640);
  assert.equal(sized.height, 360);
  assert.deepEqual(measureSvg('<svg></svg>'), { width: 300, height: 150, viewBoxWidth: undefined, viewBoxHeight: undefined });
  assert.equal(clampZoom(0.01), 0.25);
  assert.equal(clampZoom(99), 4);
  assert.equal(clampZoom(Number.NaN), 1);
  assert.deepEqual(pngDimensions(240, 120, 2), { width: 480, height: 240 });
  const big = pngDimensions(3000, 2000, 4);
  assert.ok(big.width <= 4096 && big.height <= 4096);
  assert.ok(big.width * big.height <= 16_000_000);
  assert.deepEqual(pngDimensions(100, 50, 0), { width: 100, height: 50 });
});

test('registra el editor SVG como herramienta local con runner propio', () => {
  const tool = getToolById('svg-editor');
  assert.ok(tool);
  assert.equal(getToolRunnerKind(tool), 'svg-studio');
  assert.equal(tool.processingMode, 'CLIENT_SIDE');
  assert.equal(tool.requiresServer, undefined);
  assert.ok(tool.outputTypes.includes('image/svg+xml'));
  assert.ok(tool.outputTypes.includes('image/png'));
});

test('la vista SVG aislada separa HTML, CSS y JavaScript con sandbox y CSP', async () => {
  const html = await readFile('frontend/public/svg-studio/frame.html', 'utf8');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/i);
  assert.doesNotMatch(html, /<style\b/i);
  assert.match(html, /href="\/svg-studio\/frame\.css"/);
  assert.match(html, /src="\/svg-studio\/frame\.js"/);
  const js = await readFile('frontend/public/svg-studio/frame.js', 'utf8');
  const css = await readFile('frontend/public/svg-studio/frame.css', 'utf8');
  assert.match(js, /MessageChannel/);
  assert.match(js, /window\.origin !== 'null'/);
  assert.match(js, /allowScripts/);
  assert.match(js, /allowExternal/);
  assert.match(js, /createElement\('script'\)/);
  assert.doesNotMatch(js, /document\.write/);
  assert.match(css, /background:\s*transparent/);
  assert.match(css, /margin:\s*0/);
  const component = await readFile('frontend/src/components/tools/subtools/SvgStudio.tsx', 'utf8');
  assert.match(component, /\/svg-studio\/frame\.html/);
  assert.match(component, /Cuadrícula/);
  assert.match(component, /sandbox="allow-scripts"/);
  assert.match(component, /renderSvgPng/);
  const config = JSON.parse(await readFile('frontend/vercel.json', 'utf8'));
  const route = config.routes.find((entry: { src: string }) => entry.src.includes('svg-studio'));
  assert.ok(route);
  assert.equal(route.dest, '/svg-studio/frame.html');
  assert.match(route.headers['Content-Security-Policy'], /sandbox allow-scripts;/);
  assert.doesNotMatch(route.headers['Content-Security-Policy'], /allow-same-origin/);
  assert.match(route.headers['Content-Security-Policy'], /default-src 'none'/);
  assert.doesNotMatch(route.headers['Content-Security-Policy'], /connect-src/);
  const backendApp = await readFile('backend/src/app.ts', 'utf8');
  assert.match(backendApp, /\/svg-studio\/frame\.html/);
});
