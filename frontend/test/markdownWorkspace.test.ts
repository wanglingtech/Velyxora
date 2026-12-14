import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  applyMarkdownEdit,
  getMarkdownStats,
  markdownDownloadName,
  renderMarkdown,
  sanitizeRenderedHtml,
} from '../src/services/markdownService';

test('el HTML crudo del usuario se escapa antes de renderizar', () => {
  const html = renderMarkdown('<script>alert(1)</script> [enlace](javascript:alert(1))');
  assert.doesNotMatch(html, /<script/i);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /href="javascript:/i);
});

test('el sanitizador elimina elementos activos, eventos y protocolos peligrosos', () => {
  const clean = sanitizeRenderedHtml(
    '<div onclick="alert(1)"><a href="javascript:alert(1)">x</a>' +
      '<img src="x" onerror="alert(1)"><script>alert(1)</script>' +
      '<iframe src="https://evil.test"></iframe><style>body{color:red}</style>' +
      '<p style="background:url(javascript:alert(1))">texto</p></div>',
  );

  assert.doesNotMatch(clean, /onclick|onerror/i);
  assert.doesNotMatch(clean, /javascript:/i);
  assert.doesNotMatch(clean, /<script|<iframe|<style/i);
  assert.doesNotMatch(clean, /url\(/i);
  assert.match(clean, /texto/);
  assert.match(clean, /href="#"/);
});

test('las acciones de formato envuelven la selección y colocan el cursor', () => {
  const bold = applyMarkdownEdit('hola mundo', 5, 10, 'bold');
  assert.equal(bold.value, 'hola **mundo**');
  assert.equal(bold.value.slice(bold.selectionStart, bold.selectionEnd), 'mundo');

  const empty = applyMarkdownEdit('hola', 4, 4, 'bold');
  assert.equal(empty.value, 'hola**texto en negrita**');
  assert.equal(empty.value.slice(empty.selectionStart, empty.selectionEnd), 'texto en negrita');

  const link = applyMarkdownEdit('VELYXORA', 0, 8, 'link');
  assert.equal(link.value, '[VELYXORA](https://)');
  assert.equal(link.value.slice(link.selectionStart, link.selectionEnd), 'https://');

  const code = applyMarkdownEdit('consola', 0, 7, 'inline-code');
  assert.equal(code.value, '`consola`');
});

test('encabezado, lista y cita trabajan por líneas', () => {
  const heading = applyMarkdownEdit('Título', 0, 6, 'heading');
  assert.equal(heading.value, '## Título');
  const unheaded = applyMarkdownEdit('## Título', 3, 3, 'heading');
  assert.equal(unheaded.value, 'Título');

  const list = applyMarkdownEdit('uno\ndos', 0, 7, 'bullet-list');
  assert.equal(list.value, '- uno\n- dos');

  const quote = applyMarkdownEdit('cita', 0, 4, 'quote');
  assert.equal(quote.value, '> cita');
});

test('estadísticas y nombre de descarga son estables', () => {
  assert.deepEqual(getMarkdownStats('Hola mundo\n\nOtra línea'), {
    words: 4,
    characters: 22,
    lines: 3,
  });
  assert.deepEqual(getMarkdownStats(''), { words: 0, characters: 0, lines: 0 });
  assert.equal(markdownDownloadName('Mi documento.md'), 'Mi-documento.html');
  assert.equal(markdownDownloadName('C:\\ruta\\README.markdown'), 'README.html');
  assert.equal(markdownDownloadName(), 'documento.html');
});

test('Markdown → HTML conserva encabezados, listas y blockquotes', () => {
  const html = renderMarkdown('# Título\n\n- uno\n- dos\n\n> cita');
  assert.match(html, /<h1/);
  assert.match(html, /<li/);
  assert.match(html, /<blockquote/);
  assert.match(html, /cita/);
});

test('el workspace usa split en escritorio, tabs en móvil y el preview sanitizado', async () => {
  const workspace = await readFile(
    'frontend/src/components/tools/subtools/MarkdownWorkspace.tsx',
    'utf8',
  );
  assert.match(workspace, /lg:grid-cols-2/);
  assert.match(workspace, /lg:hidden/);
  assert.match(workspace, /renderMarkdown/);
  assert.match(workspace, /dangerouslySetInnerHTML=\{\{ __html: html \}\}/);
  assert.match(workspace, /accept="\.md,\.markdown,\.txt/);

  const dataTools = await readFile(
    'frontend/src/components/tools/subtools/DataAndCodeTools.tsx',
    'utf8',
  );
  assert.match(dataTools, /<MarkdownWorkspace \/>/);

  const runner = await readFile('frontend/src/components/tools/ToolRunner.tsx', 'utf8');
  assert.match(runner, /<ToolWorkspace size=\{wideWorkspace \? "wide" : "default"\}>/);

  const css = await readFile('frontend/src/index.css', 'utf8');
  assert.match(css, /\.md-preview \{ overflow-wrap: anywhere;/);
});
