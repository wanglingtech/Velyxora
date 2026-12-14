export interface Collection {
  prefix: string;
  name: string;
  category: string;
  author: { name: string; url: string };
  license: { title: string; url: string };
  names: string[];
}

export interface Glyph {
  body: string;
  box: string;
}

export interface IconStyle {
  size: number;
  color: string;
  background: string;
  shape: 'none' | 'square' | 'round' | 'circle';
  rotation: number;
  flip: boolean;
}

export const defaults: IconStyle = {
  size: 256, color: '#818cf8', background: '#172554', shape: 'none', rotation: 0, flip: false,
};

export function renderIcon(glyph: Glyph, style: IconStyle) {
  const { size, color, background, shape, rotation, flip } = style;
  const radius = shape === 'circle' ? 50 : shape === 'round' ? 20 : 0;
  const rect = shape === 'none' ? '' : `<rect width="100" height="100" rx="${radius}" fill="${background}"/>`;
  const margin = shape === 'none' ? 0 : shape === 'circle' ? 16 : 12;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 100 100">${rect}<g transform="translate(50 50) rotate(${rotation}) scale(${flip ? -1 : 1} 1) translate(-50 -50)"><svg x="${margin}" y="${margin}" width="${100-2*margin}" height="${100-2*margin}" color="${color}" viewBox="${glyph.box}">${glyph.body}</svg></g></svg>`;
}

export function snippets(id: string, size: number) {
  const cls = `vx-${id}`;
  return {
    CSS: `.${cls} {\n  display: inline-block;\n  width: ${size}px;\n  height: ${size}px;\n  background: url("./${id}.svg") center / contain no-repeat;\n}`,
    HTML: `<span class="${cls}" aria-hidden="true"></span>`,
    React: `export function Icon() {\n  return <span className="${cls}" aria-hidden="true" />;\n}`,
    Vue: `<template>\n  <span class="${cls}" aria-hidden="true"></span>\n</template>`,
  };
}

export function searchIcons(sets: Collection[], query: string) {
  const words = query.toLowerCase().split(/[\s_-]+/).filter(Boolean);
  return sets.map(set => ({
    set,
    matches: set.names.flatMap((name, index) =>
      words.every(word => name.includes(word)) ? [index] : []),
  })).filter(group => group.matches.length);
}

const cache = new Map<string, Promise<unknown>>();
export function asset<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    if (cache.size >= 64) cache.delete(cache.keys().next().value!);
    cache.set(path, fetch(`/art/${path}.json`).then(response => {
      if (!response.ok) throw new Error('Catálogo no disponible');
      return response.json();
    }).catch(error => {
      cache.delete(path);
      throw error;
    }));
  }
  return cache.get(path) as Promise<T>;
}

export async function exportIcon(svg: string, size: number, format: 'svg' | 'png' | 'webp') {
  if (format === 'svg') return new Blob([svg], {type: 'image/svg+xml'});
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas no disponible');
  context.drawImage(image, 0, 0, size, size);
  const type = `image/${format}`;
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob =>
    blob?.type === type ? resolve(blob) : reject(new Error('Formato no disponible')), type, 1));
}
