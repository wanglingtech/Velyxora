import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { pathForView, routeFromPath } from '../src/services/appRouting';

test('rutas SPA directas resuelven vistas y short links', () => {
  assert.deepEqual(routeFromPath('/login'), { view: 'auth', authMode: 'login' });
  assert.deepEqual(routeFromPath('/register'), { view: 'auth', authMode: 'register' });
  assert.deepEqual(routeFromPath('/account'), { view: 'account' });
  assert.deepEqual(routeFromPath('/admin'), { view: 'admin' });
  assert.deepEqual(routeFromPath('/s/s1p1UNU'), { view: 'short-link', param: 's1p1UNU' });
  assert.deepEqual(routeFromPath('/missing-page'), { view: 'not-found' });
  assert.equal(pathForView('tool', 'url-shortener'), '/tools/url-shortener');
  assert.equal(routeFromPath('/').view, 'presentation');
  assert.equal(pathForView('home'), '/toolkit');
});

test('Vercel sirve archivos existentes antes del fallback SPA', async () => {
  const config = JSON.parse(await readFile('frontend/vercel.json', 'utf8'));
  const [preview,svgPreview,app,files,fallback] = config.routes;
  assert.equal(preview.dest, '/studio/frame.html');
  assert.match(preview.headers['Content-Security-Policy'], /sandbox allow-scripts;/);
  assert.match(preview.headers['Content-Security-Policy'], /script-src 'self' 'unsafe-inline'/);
  assert.match(preview.headers['Content-Security-Policy'], /style-src 'self' 'unsafe-inline' https:/);
  assert.match(preview.headers['Content-Security-Policy'], /img-src data: blob: https:/);
  assert.doesNotMatch(preview.headers['Content-Security-Policy'], /allow-same-origin|connect-src|frame-src/);
  assert.equal(svgPreview.dest, '/svg-studio/frame.html');
  assert.match(svgPreview.headers['Content-Security-Policy'], /sandbox allow-scripts;/);
  assert.match(svgPreview.headers['Content-Security-Policy'], /script-src 'self' 'unsafe-inline'/);
  assert.match(svgPreview.headers['Content-Security-Policy'], /img-src data: blob: https:/);
  assert.doesNotMatch(svgPreview.headers['Content-Security-Policy'], /allow-same-origin|connect-src|frame-src/);
  assert.equal(app.continue, true);
  assert.doesNotMatch(app.headers['Content-Security-Policy'], /script-src [^;]*'unsafe-inline'/);
  assert.deepEqual(files, { handle: 'filesystem' });
  assert.deepEqual(fallback, { src: '/.*', dest: '/index.html' });
});

test('la vista aislada mantiene HTML, CSS y JavaScript en archivos separados', async () => {
  const html = await readFile('frontend/public/studio/frame.html', 'utf8');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/i);
  assert.doesNotMatch(html, /<style\b/i);
  assert.match(html, /href="\/studio\/frame\.css"/);
  assert.match(html, /src="\/studio\/frame\.js"/);
  const js = await readFile('frontend/public/studio/frame.js', 'utf8');
  const css = await readFile('frontend/public/studio/frame.css', 'utf8');
  assert.match(js, /MessageChannel/);
  assert.match(js, /DOMContentLoaded/);
  assert.match(js, /querySelectorAll\('script'\)/);
  assert.doesNotMatch(js, /document\.write/);
  assert.match(css, /margin:\s*0/);
  const studio = await readFile('frontend/src/components/tools/subtools/WebStudio.tsx', 'utf8');
  assert.match(studio, /\/studio\/frame\.html/);
});

test('los recursos públicos están agrupados y el lector de discos se descarga desde su carpeta', async () => {
  const entries = await readdir('frontend/public', { withFileTypes: true });
  assert.deepEqual(entries.filter(entry => entry.isFile()).map(entry => entry.name), []);
  const svg = await readdir('frontend/public/svg', { withFileTypes: true });
  assert.deepEqual(svg.filter(entry => entry.isDirectory()).map(entry => entry.name), ['themes']);
  assert.deepEqual(svg.filter(entry => entry.isFile()).map(entry => entry.name), []);
  const script = await readFile('frontend/public/downloads/windows/velyxora-disks.ps1', 'utf8');
  assert.match(script, /Get-PhysicalDisk/);
  const disk = await readFile('frontend/src/components/tools/subtools/DiskHealth.tsx', 'utf8');
  assert.match(disk, /\/downloads\/windows\/velyxora-disks\.ps1/);
});

test('refrescos de cuenta y admin usan API sin recargar la SPA', async () => {
  const source = await readFile('frontend/src/components/views/AccountViews.tsx', 'utf8');
  assert.match(source, /["']Recargar["']/);
  assert.match(source, /disabled=\{refreshing\}/);
  assert.doesNotMatch(source, /window\.location\.reload/);
  for (const call of ['adminDashboard()', 'adminUsers()', 'adminComplaints()', 'adminSuggestions()', 'account()']) assert.ok(source.includes(call), call);
});
