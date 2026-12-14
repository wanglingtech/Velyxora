import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import esRaw from 'emojibase-data/es/data.json';
import {
  EMOJI_GROUPS,
  EMOJI_SKIN_TONES,
  emojiCodepoints,
  filterEmojis,
  groupLabel,
  normalizeEmojiDataset,
  normalizeEmojiSearch,
  openMojiUrl,
  resolveEmojiVariant,
  wantsEnglishIndex,
} from '../src/services/emojiService';
import type { RawEmoji } from '../src/services/emojiTypes';

const entries = normalizeEmojiDataset(esRaw as unknown as RawEmoji[]);
const find = (hexcode: string) => entries.find((entry) => entry.hexcode === hexcode);

test('todas las variantes del catálogo son accesibles, incluso los tonos mixtos', () => {
  const ids = entries.flatMap(e => [e.hexcode, ...e.skins.map(s => s.hexcode)]);
  const expected = esRaw.filter(e => e.group !== undefined && e.group !== 2)
    .flatMap(e => [e.hexcode, ...(e.skins ?? []).map(s => s.hexcode)]);
  assert.deepEqual(ids.sort(), expected.sort());
  const matches = filterEmojis(entries, {query: '🫱🏻‍🫲🏼', scope: 'all', favorites: [], recents: []});
  assert.deepEqual(matches.map(e => e.emoji), ['🫱🏻‍🫲🏼']);
});

test('el catálogo Unicode está completo y sin componentes internos', () => {
  assert.ok(entries.length >= 1900, `se esperaban 1900+ emojis, hay ${entries.length}`);
  assert.equal(new Set(entries.map((entry) => entry.hexcode)).size, entries.length);
  assert.ok(!entries.some((entry) => entry.group === 2), 'los componentes de tono no son emojis públicos');
  assert.ok(!entries.some((entry) => entry.group === undefined), 'los indicadores regionales no se listan sueltos');
  for (const group of EMOJI_GROUPS) {
    assert.ok(entries.some((entry) => entry.group === group.id), `falta el grupo ${group.label}`);
  }
  for (const entry of entries.slice(0, 200)) {
    assert.ok(entry.emoji.length > 0);
    assert.ok(entry.label.trim().length > 0);
  }
});

test('los tonos de piel se resuelven por variante y se conservan los básicos', () => {
  const wave = find('1F44B');
  assert.ok(wave);
  assert.ok(wave.skins.length >= 5);
  assert.equal(resolveEmojiVariant(wave, 0).emoji, '👋');
  assert.equal(resolveEmojiVariant(wave, 3).emoji, '👋🏽');
  const rainbow = find('1F308');
  assert.ok(rainbow);
  assert.equal(resolveEmojiVariant(rainbow, 5).emoji, '🌈');
  assert.ok(EMOJI_SKIN_TONES.some((tone) => tone.tone === 0));
  assert.ok(EMOJI_SKIN_TONES.some((tone) => tone.swatch === '👋🏿'));
});

test('la búsqueda en español ignora acentos y mayúsculas', () => {
  assert.equal(normalizeEmojiSearch('  CORAZÓN  '), 'corazon');
  assert.ok(filterEmojis(entries, { query: 'corazon', scope: 'all', favorites: [], recents: [] }).some((entry) => entry.hexcode === '2764'));
  assert.ok(filterEmojis(entries, { query: 'FUEGO', scope: 'all', favorites: [], recents: [] }).some((entry) => entry.hexcode === '1F525'));
  assert.ok(
    filterEmojis(entries, { query: 'bandera', scope: 'all', favorites: [], recents: [] }).length > 50,
  );
});

test('la búsqueda en inglés solo se activa cuando hace falta', () => {
  const english = { '2764': 'heart love emotion' };
  assert.ok(
    filterEmojis(entries, { query: 'heart', scope: 'all', favorites: [], recents: [], englishIndex: english }).some(
      (entry) => entry.hexcode === '2764',
    ),
  );
  assert.equal(wantsEnglishIndex('heart'), true);
  assert.equal(wantsEnglishIndex('corazón'), false);
  assert.equal(wantsEnglishIndex('h'), false);
});

test('categorías, favoritos y recientes filtran sin duplicados', () => {
  const faces = filterEmojis(entries, { query: '', scope: 0, favorites: [], recents: [] });
  assert.ok(faces.length > 50);
  assert.ok(faces.every((entry) => entry.group === 0));

  const favorites = filterEmojis(entries, {
    query: '',
    scope: 'favorites',
    favorites: ['1F600', '1F525'],
    recents: [],
  });
  assert.deepEqual(
    favorites.map((entry) => entry.hexcode),
    ['1F600', '1F525'],
  );

  const recents = filterEmojis(entries, {
    query: '',
    scope: 'recent',
    favorites: [],
    recents: ['1F525', '1F600', '1F525'],
  });
  assert.deepEqual(
    recents.map((entry) => entry.hexcode),
    ['1F525', '1F600'],
  );

  assert.equal(groupLabel(0), 'Caras y emoción');
  assert.equal(groupLabel(99), 'Otros');
});

test('códigos y respaldo visual usan nombres estables', () => {
  assert.equal(emojiCodepoints('1F3F3-FE0F-200D-1F308'), 'U+1F3F3 U+FE0F U+200D U+1F308');
  assert.equal(openMojiUrl('2764'), 'https://cdn.jsdelivr.net/npm/openmoji@15.1.0/color/svg/2764.svg');
  assert.equal(
    openMojiUrl('0030-FE0F-20E3'),
    'https://cdn.jsdelivr.net/npm/openmoji@15.1.0/color/svg/0030-FE0F-20E3.svg',
  );
});

test('el workspace integra el navegador de emojis con carga diferida y respaldo', async () => {
  const browser = await readFile('frontend/src/components/tools/subtools/EmojiBrowser.tsx', 'utf8');
  assert.match(browser, /loadEmojiDataset/);
  assert.match(browser, /loadEnglishEmojiIndex/);
  assert.match(browser, /useScrollLock\(true\)/);
  assert.match(browser, /useEscapeToClose/);
  assert.match(browser, /repeat\(auto-fill, minmax\(44px, 1fr\)\)/);
  assert.match(browser, /EMOJI_FAVORITES_KEY/);
  assert.match(browser, /renderEmojiPng/);

  const service = await readFile('frontend/src/services/emojiService.ts', 'utf8');
  assert.match(service, /import\('emojibase-data\/es\/data\.json'\)/);
  assert.match(service, /import\('emojibase-data\/en\/compact\.json'\)/);
  assert.match(service, /openmoji@15\.1\.0/);

  const creative = await readFile('frontend/src/components/tools/subtools/CreativeTools.tsx', 'utf8');
  assert.match(creative, /<EmojiBrowser\/>/);
  assert.doesNotMatch(creative, /const EMOJIS=/);

  const css = await readFile('frontend/src/index.css', 'utf8');
  assert.match(css, /\.emoji-cell \{ content-visibility: auto;/);

  const packageJson = await readFile('package.json', 'utf8');
  assert.match(packageJson, /"emojibase-data"/);
});
