import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

// Resolve from the standalone frontend first, then the root installation.
const require = createRequire(new URL('../frontend/package.json', import.meta.url));
const collections = require('@iconify/json/collections.json');
const readSet = prefix => JSON.parse(readFileSync(require.resolve(`@iconify/json/json/${prefix}.json`), 'utf8'));
const key = value => value.toLowerCase().replace(/-fe0f/g, '').replace(/^00/, '');
const box = (set, icon) => [icon.left ?? set.left ?? 0, icon.top ?? set.top ?? 0,
  icon.width ?? set.width ?? 16, icon.height ?? set.height ?? 16].join(' ');

export function emojiAssets() {
  const images = new Map();
  for (const prefix of ['twemoji', 'noto']) {
    const set = readSet(prefix);
    for (const [code, name] of Object.entries(set.chars)) {
      const icon = set.icons[name];
      if (icon && !images.has(key(code))) {
        images.set(key(code), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="512" height="512" viewBox="${box(set, icon)}">${icon.body}</svg>`);
      }
    }
  }
  const files = new Map();
  for (const entry of require('emojibase-data/es/data.json')) {
    if (entry.group == null || entry.group === 2) continue;
    for (const {hexcode} of [entry, ...entry.skins ?? []]) {
      const svg = images.get(key(hexcode));
      if (!svg) throw new Error(`Falta ilustración para ${hexcode}`);
      files.set(`emoji/${hexcode}.svg`, svg);
    }
  }
  return files;
}

const featured = 'lucide tabler mdi bi heroicons ph ri feather octicon ion radix-icons majesticons solar typcn bx bxs akar-icons gg clarity carbon cil fa6-solid simple-icons'.split(' ');
const prefixes = [...new Set([...featured, ...Object.keys(collections)])].filter(prefix => {
  const info = collections[prefix];
  return info?.license.url && info.author.url && !info.palette && info.total <= 16000 && (!info.hidden || featured.includes(prefix));
});

export function* iconAssets() {
  const catalog = [];
  for (const prefix of prefixes) {
    const { name, category, author, license } = collections[prefix];
    const set = readSet(prefix);
    const names = Object.keys(set.icons).filter(id => !set.icons[id].hidden);
    catalog.push({ prefix, name, category: category ?? 'Otros', author, license, names });
    for (let start = 0; start < names.length; start += 128) {
      const page = names.slice(start, start + 128).map(id => {
        const icon = set.icons[id];
        return { body: icon.body, box: box(set, icon) };
      });
      yield [`${prefix}/${start / 128}.json`, JSON.stringify(page)];
    }
  }
  yield ['catalog.json', JSON.stringify(catalog)];
}

export function artPlugin() {
  return {
    name: 'velyxora-art',
    configureServer(server) {
      let emojis, icons;
      server.middlewares.use('/art', (req, res, next) => {
        const path = req.url.slice(1).split('?')[0];
        const emoji = path.startsWith('emoji/');
        const files = emoji ? (emojis ??= emojiAssets()) : (icons ??= new Map(iconAssets()));
        if (!files.has(path)) return next();
        res.setHeader('Content-Type', emoji ? 'image/svg+xml' : 'application/json');
        res.end(files.get(path));
      });
    },
    generateBundle() {
      for (const files of [emojiAssets(), iconAssets()]) {
        for (const [path, source] of files) {
          this.emitFile({ type: 'asset', fileName: `art/${path}`, source });
        }
      }
    },
  };
}
