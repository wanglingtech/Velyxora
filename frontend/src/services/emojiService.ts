import type { EmojiEntry, RawEmoji } from './emojiTypes';

export type { EmojiEntry, EmojiSkin, RawEmoji } from './emojiTypes';

/**
 * Full Unicode emoji browser data layer.
 *
 * The dataset lives in `emojibase-data` and is loaded lazily so the main bundle
 * stays small. Spanish labels/tags come from the `es` dataset; English labels
 * are loaded on demand only when the user searches with Latin text, because
 * loading both datasets up front would double the chunk.
 */

export const EMOJI_FAVORITES_KEY = 'velyxora:emoji-favorites';
export const EMOJI_RECENTS_KEY = 'velyxora:emoji-recents';
export const EMOJI_FALLBACK_KEY = 'velyxora:emoji-fallback';
export const EMOJI_SKIN_KEY = 'velyxora:emoji-skin';
export const EMOJI_OPENMOJI_BASE = 'https://cdn.jsdelivr.net/npm/openmoji@15.1.0/color/svg/';

export const EMOJI_GROUPS = [
  { id: 0, label: 'Caras', full: 'Caras y emoción', emoji: '😀' },
  { id: 1, label: 'Personas', full: 'Personas y cuerpo', emoji: '👋' },
  { id: 3, label: 'Animales', full: 'Animales y naturaleza', emoji: '🐻' },
  { id: 4, label: 'Comida', full: 'Comida y bebida', emoji: '🍎' },
  { id: 5, label: 'Viajes', full: 'Viajes y lugares', emoji: '✈️' },
  { id: 6, label: 'Actividades', full: 'Actividades', emoji: '⚽' },
  { id: 7, label: 'Objetos', full: 'Objetos', emoji: '💡' },
  { id: 8, label: 'Símbolos', full: 'Símbolos', emoji: '❤️' },
  { id: 9, label: 'Banderas', full: 'Banderas', emoji: '🏳️' },
] as const;

export const EMOJI_SKIN_TONES = [
  { tone: 0, label: 'Predeterminado', swatch: '👋' },
  { tone: 1, label: 'Claro', swatch: '👋🏻' },
  { tone: 2, label: 'Claro medio', swatch: '👋🏼' },
  { tone: 3, label: 'Medio', swatch: '👋🏽' },
  { tone: 4, label: 'Oscuro medio', swatch: '👋🏾' },
  { tone: 5, label: 'Oscuro', swatch: '👋🏿' },
] as const;

export type EmojiScope = 'all' | 'favorites' | 'recent' | number;

export interface EmojiFilterOptions {
  query: string;
  scope: EmojiScope;
  favorites: string[];
  recents: string[];
  englishIndex?: Record<string, string>;
}

export function groupLabel(group: number): string {
  return EMOJI_GROUPS.find((item) => item.id === group)?.full ?? 'Otros';
}

export function groupShortLabel(group: number): string {
  return EMOJI_GROUPS.find((item) => item.id === group)?.label ?? 'Otros';
}

/** Lowercase, removes accents and variation selectors so `corazon` finds ❤️. */
export function normalizeEmojiSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\uFE0E\uFE0F]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toSearchText(label: string, tags: string[] | undefined, hexcode: string): string {
  return normalizeEmojiSearch(`${label} ${(tags ?? []).join(' ')} ${hexcode.replace(/-/g, ' ')}`);
}

function mapRawEmoji(raw: RawEmoji, index: number): EmojiEntry | null {
  if (raw.group === undefined || raw.group === 2) return null;
  return {
    hexcode: raw.hexcode,
    emoji: raw.emoji,
    label: raw.label,
    tags: raw.tags ?? [],
    group: raw.group,
    order: raw.order ?? index,
    skins: (raw.skins ?? [])
      .filter((skin) => typeof skin.tone === 'number' && skin.emoji)
      .map((skin) => ({ tone: skin.tone as number, hexcode: skin.hexcode, emoji: skin.emoji })),
    searchText: toSearchText(raw.label, raw.tags, raw.hexcode) + ' ' +
      normalizeEmojiSearch([raw.emoji, ...(raw.skins ?? []).map(s => s.emoji)].join(' ')),
  };
}

/** Normalizes raw Emojibase records (exported for tests and future locales). */
export function normalizeEmojiDataset(raw: RawEmoji[]): EmojiEntry[] {
  return raw
    .flatMap(parent => {
      // A single global swatch cannot express two different skin tones.
      const mixed: RawEmoji[] = [];
      const skins = parent.skins?.filter(skin => {
        if (!Array.isArray(skin.tone)) return true;
        mixed.push({ ...skin, label: skin.label ?? parent.label, group: parent.group, tags: parent.tags });
        return false;
      });
      return [{ ...parent, skins }, ...mixed];
    })
    .map(mapRawEmoji)
    .filter((entry): entry is EmojiEntry => entry !== null)
    .sort((a, b) => a.order - b.order);
}

let emojiPromise: Promise<EmojiEntry[]> | null = null;

/** Lazily loads and normalizes the Spanish emoji dataset once per session. */
export function loadEmojiDataset(): Promise<EmojiEntry[]> {
  if (!emojiPromise) {
    emojiPromise = import('emojibase-data/es/data.json').then((module) => {
      const raw = (module.default as unknown as RawEmoji[]) ?? [];
      return normalizeEmojiDataset(raw);
    });
  }
  return emojiPromise;
}

let englishPromise: Promise<Record<string, string>> | null = null;

/**
 * Loads English labels/tags on demand and returns a hexcode → searchable text
 * index. It is only fetched when the user actually searches in Latin script.
 */
export function loadEnglishEmojiIndex(): Promise<Record<string, string>> {
  if (!englishPromise) {
    englishPromise = import('emojibase-data/en/compact.json').then((module) => {
      const raw = module.default;
      const index: Record<string, string> = {};
      for (const emoji of raw) {
        index[emoji.hexcode] = toSearchText(emoji.label, emoji.tags, emoji.hexcode);
        for (const skin of emoji.skins ?? []) {
          index[skin.hexcode] = index[emoji.hexcode];
        }
      }
      return index;
    });
  }
  return englishPromise;
}

/** English fallback only makes sense for queries without Spanish accents/ñ. */
export function wantsEnglishIndex(query: string): boolean {
  return /^[a-zA-Z0-9\s'-]+$/.test(query.trim()) && query.trim().length >= 2;
}

export function resolveEmojiVariant(
  entry: EmojiEntry,
  tone: number,
): { emoji: string; hexcode: string } {
  if (tone > 0) {
    const skin = entry.skins.find((item) => item.tone === tone);
    if (skin) return { emoji: skin.emoji, hexcode: skin.hexcode };
  }
  return { emoji: entry.emoji, hexcode: entry.hexcode };
}

export function emojiCodepoints(hexcode: string): string {
  return hexcode
    .split('-')
    .map((part) => `U+${part}`)
    .join(' ');
}

export function openMojiUrl(hexcode: string): string {
  return `${EMOJI_OPENMOJI_BASE}${hexcode.toUpperCase()}.svg`;
}

/** Clipboard with an `execCommand` fallback for browsers without the async API. */
export async function copyEmojiText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  if (!copied) throw new Error('No se pudo copiar');
}

/** Filters by category/favorites/recents and by every whitespace-separated token. */
export function filterEmojis(entries: EmojiEntry[], options: EmojiFilterOptions): EmojiEntry[] {
  const favoriteSet = new Set(options.favorites);
  const byHexcode = new Map(entries.map((entry) => [entry.hexcode, entry]));
  let base: EmojiEntry[];

  if (options.scope === 'favorites') {
    base = entries.filter((entry) => favoriteSet.has(entry.hexcode));
  } else if (options.scope === 'recent') {
    const seen = new Set<string>();
    base = [];
    for (const hexcode of options.recents) {
      const entry = byHexcode.get(hexcode);
      if (!entry || seen.has(hexcode)) continue;
      seen.add(hexcode);
      base.push(entry);
    }
  } else if (typeof options.scope === 'number') {
    base = entries.filter((entry) => entry.group === options.scope);
  } else {
    base = entries;
  }

  const tokens = normalizeEmojiSearch(options.query).split(' ').filter(Boolean);
  if (tokens.length === 0) return base;

  return base.filter((entry) => {
    const haystack = `${entry.searchText} ${options.englishIndex?.[entry.hexcode] ?? ''}`;
    return tokens.every((token) => haystack.includes(token));
  });
}

export function readEmojiList(key: string, max = 48): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((item): item is string => typeof item === 'string'))).slice(0, max);
  } catch {
    return [];
  }
}

export function writeEmojiList(key: string, values: string[], max = 48): string[] {
  const next = Array.from(new Set(values.filter(Boolean))).slice(0, max);
  if (typeof localStorage === 'undefined') return next;
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* storage unavailable: keep the in-memory state */
  }
  return next;
}

export function readEmojiBoolean(key: string, fallback = false): boolean {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const stored = localStorage.getItem(key);
    return stored === null ? fallback : stored === 'true';
  } catch {
    return fallback;
  }
}

export function writeEmojiBoolean(key: string, value: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* ignore */
  }
}

export function readEmojiSkinTone(): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const tone = Number(localStorage.getItem(EMOJI_SKIN_KEY));
    return EMOJI_SKIN_TONES.some((item) => item.tone === tone) ? tone : 0;
  } catch {
    return 0;
  }
}

export function writeEmojiSkinTone(tone: number): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(EMOJI_SKIN_KEY, String(tone));
  } catch {
    /* ignore */
  }
}

/**
 * Rasterizes the emoji into a PNG. Native color emoji are used by default; the
 * OpenMoji fallback is fetched when the user enables the visual fallback (for
 * systems whose emoji font is missing glyphs).
 */
export async function renderEmojiPng(
  hexcode: string,
  emoji: string,
  fallback: boolean,
  size = 512,
): Promise<Blob> {
  if (typeof document === 'undefined') throw new Error('Canvas no disponible');
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas no disponible');

  if (fallback) {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = openMojiUrl(hexcode);
    await image.decode();
    context.drawImage(image, 0, 0, size, size);
  } else {
    context.clearRect(0, 0, size, size);
    context.font = `${Math.round(size * 0.78)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(emoji, size / 2, size / 2 + size * 0.04);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo exportar el PNG'))),
      'image/png',
    );
  });
}
