import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getToolById } from '../src/registry/tools';
import {
  categoryIdForTool,
  createToolOrigin,
  directToolOrigin,
  normalizeToolOrigin,
  resolveToolBackTarget,
  searchToolOrigin,
} from '../src/services/toolOrigin';

test('Regresar devuelve a la categoría de origen', () => {
  const target = resolveToolBackTarget(createToolOrigin('category', 'dev-tools'));
  assert.equal(target.view, 'category');
  assert.equal(target.param, 'dev-tools');
  assert.equal(target.path, '/category/dev-tools');
  assert.equal(target.label, 'Volver a Dev Tools');
});

test('Favoritos, historial e Inicio conservan su propio destino', () => {
  assert.deepEqual(resolveToolBackTarget(createToolOrigin('favorites')), {
    view: 'favorites',
    path: '/favorites',
    label: 'Volver a Favoritos',
  });
  assert.deepEqual(resolveToolBackTarget(createToolOrigin('history')), {
    view: 'history',
    path: '/history',
    label: 'Volver al historial',
  });
  assert.deepEqual(resolveToolBackTarget(createToolOrigin('home')), {
    view: 'home',
    path: '/toolkit',
    label: 'Volver al inicio',
  });
});

test('una búsqueda desde una categoría vuelve a esa categoría', () => {
  const origin = searchToolOrigin('category', 'images');
  assert.equal(origin.kind, 'search');
  const target = resolveToolBackTarget(origin);
  assert.equal(target.path, '/category/images');
  assert.equal(target.label, 'Volver a Images');
});

test('enlaces directos derivan la categoría real de la herramienta', () => {
  const jwt = getToolById('jwt-decoder');
  const markdown = getToolById('markdown-to-html');
  const png = getToolById('png-to-jpg');
  assert.ok(jwt && markdown && png);

  assert.equal(categoryIdForTool(jwt), 'dev-tools');
  assert.equal(resolveToolBackTarget(directToolOrigin(jwt)).path, '/category/dev-tools');

  // Converter tools live under developer by category but are listed in the
  // Converters group; explicit membership must win.
  assert.equal(categoryIdForTool(markdown), 'converters');
  assert.equal(resolveToolBackTarget(directToolOrigin(markdown)).path, '/category/converters');

  assert.equal(categoryIdForTool(png), 'images');
});

test('categorías desconocidas o manipuladas degradan a Todas las herramientas', () => {
  const target = resolveToolBackTarget({
    kind: 'category',
    view: 'category',
    categoryId: 'no-existe',
  });
  assert.equal(target.param, 'all');
  assert.equal(target.path, '/category/all');
  assert.equal(target.label, 'Volver a Todas las herramientas');
});

test('normalizeToolOrigin acepta estados válidos y descarta basura', () => {
  assert.equal(normalizeToolOrigin(null), null);
  assert.equal(normalizeToolOrigin('category'), null);
  assert.equal(normalizeToolOrigin({}), null);
  assert.equal(normalizeToolOrigin({ view: '' }), null);

  assert.deepEqual(normalizeToolOrigin({ view: 'category', kind: 'category', categoryId: 'images' }), {
    kind: 'category',
    view: 'category',
    categoryId: 'images',
  });
  assert.deepEqual(normalizeToolOrigin({ view: 'home', kind: 'inventado' }), {
    kind: 'view',
    view: 'home',
    categoryId: undefined,
  });
});

test('otras vistas internas vuelven a sí mismas y lo desconocido a Inicio', () => {
  assert.equal(resolveToolBackTarget(createToolOrigin('settings')).path, '/settings');
  assert.equal(resolveToolBackTarget(createToolOrigin('support')).path, '/support');
  assert.equal(resolveToolBackTarget(null).path, '/toolkit');
});

test('la app guarda el origen en el historial y lo muestra en Regresar', async () => {
  const app = await readFile('frontend/src/App.tsx', 'utf8');
  assert.match(app, /toolOrigin: origin/);
  assert.match(app, /fromToolList/);
  assert.match(app, /window\.history\.back\(\)/);
  assert.match(app, /backLabel=\{resolveToolBackTarget\(toolOrigin\)\.label\}/);

  const runner = await readFile('frontend/src/components/tools/ToolRunner.tsx', 'utf8');
  assert.match(runner, /aria-label=\{backLabel\}/);
});
