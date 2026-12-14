import test from 'node:test';
import assert from 'node:assert/strict';
import { emojiAssets, iconAssets } from '../../.scripts/art.mjs';
import { defaults, renderIcon, searchIcons, snippets, type Collection } from '../src/services/iconLibrary';
import { emojiUrl, normalizeEmojiDataset } from '../src/services/emojiService';
import raw from 'emojibase-data/es/data.json';

test('cada emoji, bandera y tono tiene un SVG local sin depender de fuentes', () => {
  const files = emojiAssets();
  const entries = normalizeEmojiDataset(raw);
  for (const {hexcode} of entries.flatMap(entry => [entry,...entry.skins])) {
    const svg = files.get(emojiUrl(hexcode).slice('/art/'.length));
    assert.ok(svg?.startsWith('<svg') && svg.endsWith('</svg>'), hexcode);
    assert.doesNotMatch(svg, /<text\b|<image\b/);
  }
  const flags = entries.filter(e => e.group === 9);
  assert.ok(flags.length >= 270);
  assert.match(files.get('emoji/1F1EA-1F1F8.svg'), /#c60a1d/i);
  assert.match(files.get('emoji/1FAEB.svg'), /<path/);
});

test('el índice de búsqueda corresponde a bloques completos con autor y licencia', () => {
  const counts = new Map<string, number>();
  let catalog: Collection[] = [];
  for (const [key, json] of iconAssets()) {
    if (key === 'catalog.json') catalog = JSON.parse(json);
    else {
      const [prefix] = key.split('/');
      const page = JSON.parse(json);
      assert.equal(key, `${prefix}/${(counts.get(prefix) ?? 0)/128}.json`);
      assert.ok(page.every(icon => icon.body && !icon.box.includes('undefined')));
      counts.set(prefix, (counts.get(prefix) ?? 0) + page.length);
    }
  }
  assert.ok(catalog.length >= 150);
  for (const set of catalog) {
    assert.ok(set.license.url && set.author.url);
    assert.equal(counts.get(set.prefix), set.names.length);
  }
  const hits = searchIcons(catalog, 'ARROW left');
  assert.ok(hits.length > 20);
  assert.ok(hits.some(({set,matches}) => set.prefix === 'lucide' && matches.some(i => set.names[i] === 'arrow-left')));
});

test('exportación y código de uso conservan dimensión, forma y transformaciones', () => {
  const svg = renderIcon({box:'0 0 32 16', body:'<path fill="currentColor"/>'},
    {...defaults, shape:'circle', size:512, rotation:90, flip:true});
  assert.match(svg, /width="512" height="512"/);
  assert.match(svg, /rx="50"/);
  assert.match(svg, /rotate\(90\) scale\(-1 1\)/);
  assert.match(svg, /viewBox="0 0 32 16"/);
  const code = snippets('lucide-star', 512);
  for (const text of Object.values(code)) assert.match(text, /vx-lucide-star/);
  assert.match(code.CSS, /lucide-star\.svg/);
});
