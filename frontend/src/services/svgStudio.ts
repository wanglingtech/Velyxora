export const SVG_NS = 'http://www.w3.org/2000/svg';
export const SVG_LIMIT_BYTES = 1024 * 1024;
export const SVG_DRAFT_KEY = 'velyxora.svg-editor.draft.v1';
export const SVG_MIN_ZOOM = 0.25;
export const SVG_MAX_ZOOM = 4;
export const SVG_ZOOM_STEP = 0.25;
export const SVG_PNG_MAX_SIDE = 4096;
export const SVG_PNG_MAX_PIXELS = 16_000_000;
export const SVG_ACTIVE_TAGS = new Set(['iframe', 'object', 'embed', 'base', 'meta', 'link']);
export const SVG_ACTIVE_URL = /^\s*(?:javascript:|vbscript:|data:(?:text\/html|image\/svg\+xml))/i;
const SVG_URL_TARGETS = /^(?:href|xlink:href|src|poster|action|formaction)$/i;

export interface SvgIssue {
  line?: number;
  column?: number;
  message: string;
}

export interface SvgValidation {
  valid: boolean;
  errors: SvgIssue[];
  root: string | null;
  elements: number;
  bytes: number;
}

export interface SvgRiskItem {
  kind: 'script' | 'event' | 'external';
  detail: string;
}

export interface SvgRisks {
  scripts: number;
  events: number;
  external: number;
  total: number;
  items: SvgRiskItem[];
}

export interface SvgPolicyOptions {
  allowScripts: boolean;
  allowExternal: boolean;
}

export interface SvgDimensions {
  width: number;
  height: number;
  viewBoxWidth?: number;
  viewBoxHeight?: number;
}

export const SVG_EXAMPLES: { name: string; code: string }[] = [
  {
    name: 'Insignia animada',
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240" role="img" aria-label="Insignia animada">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#818cf8"/>
      <stop offset="1" stop-color="#22d3ee"/>
    </linearGradient>
    <style>
      .orb { transform-origin: 120px 120px; animation: pulse 2.8s ease-in-out infinite; }
      .ring { transform-origin: 120px 120px; animation: spin 9s linear infinite; }
      @keyframes pulse { 50% { transform: scale(1.06); } }
      @keyframes spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .orb, .ring { animation: none; } }
    </style>
  </defs>
  <circle class="ring" cx="120" cy="120" r="92" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round" stroke-dasharray="18 10"/>
  <circle class="orb" cx="120" cy="120" r="64" fill="url(#g)" opacity=".92"/>
  <path d="M120 72l14 30 33 5-24 23 6 33-29-16-29 16 6-33-24-23 33-5z" fill="#fff" opacity=".95"/>
</svg>`,
  },
  {
    name: 'Paisaje al atardecer',
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200" role="img" aria-label="Paisaje al atardecer">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1e1b4b"/>
      <stop offset=".55" stop-color="#7c3aed"/>
      <stop offset="1" stop-color="#fb923c"/>
    </linearGradient>
  </defs>
  <rect width="320" height="200" rx="18" fill="url(#sky)"/>
  <circle cx="226" cy="92" r="26" fill="#fde68a"/>
  <path d="M0 170l72-78 48 50 34-34 84 62z" fill="#312e81"/>
  <path d="M0 200v-42l88-52 70 60 54-38 108 58v14z" fill="#0f172a"/>
  <g fill="#e0e7ff" opacity=".75">
    <circle cx="52" cy="42" r="1.6"/><circle cx="96" cy="28" r="1.2"/><circle cx="148" cy="46" r="1.8"/>
    <circle cx="188" cy="26" r="1.2"/><circle cx="282" cy="42" r="1.5"/>
  </g>
</svg>`,
  },
  {
    name: 'Icono transparente',
    code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="Icono vectorial">
  <defs>
    <linearGradient id="v" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f472b6"/>
      <stop offset="1" stop-color="#8b5cf6"/>
    </linearGradient>
  </defs>
  <rect x="10" y="10" width="108" height="108" rx="30" fill="url(#v)"/>
  <path d="M36 36l20 56h16l20-56h-15l-13 38-13-38z" fill="#fff"/>
</svg>`,
  },
];

export function svgByteLength(source: string): number {
  if (typeof TextEncoder === 'undefined') return source.length;
  return new TextEncoder().encode(source).length;
}

const lineOf = (source: string, index: number) => {
  let line = 1;
  for (let cursor = 0; cursor < index && cursor < source.length; cursor += 1) {
    if (source.charCodeAt(cursor) === 10) line += 1;
  }
  return line;
};

const NAME = /^[A-Za-z_][\w:.-]*/;
const ATTR = /^[A-Za-z_:][\w:.-]*/;

/** Lightweight XML well-formedness scanner shared by the browser and tests. */
function scanXml(source: string): { errors: SvgIssue[]; root: string | null; elements: number } {
  const errors: SvgIssue[] = [];
  const stack: { name: string; index: number }[] = [];
  let root: string | null = null;
  let rootClosed = false;
  let elements = 0;
  let index = 0;
  const fail = (at: number, message: string) => {
    if (errors.length < 12) errors.push({ line: lineOf(source, at), column: at - source.lastIndexOf('\n', at - 1), message });
    return { errors, root, elements };
  };
  while (index < source.length) {
    const lt = source.indexOf('<', index);
    if (lt === -1) {
      const tail = source.slice(index);
      if (tail.trim()) {
        if (!root || stack.length === 0) return fail(index, 'Hay texto fuera del elemento raíz.');
      }
      break;
    }
    if (source.slice(index, lt).trim()) {
      if (!root || stack.length === 0) return fail(index, 'Hay texto fuera del elemento raíz.');
    }
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      if (end === -1) return fail(lt, 'Comentario XML sin cerrar (falta -->).');
      index = end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      if (stack.length === 0) return fail(lt, 'CDATA fuera del elemento raíz.');
      const end = source.indexOf(']]>', lt + 9);
      if (end === -1) return fail(lt, 'Sección CDATA sin cerrar (falta ]]>).');
      index = end + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt + 2);
      if (end === -1) return fail(lt, 'Instrucción de procesamiento sin cerrar (falta ?>).');
      index = end + 2;
      continue;
    }
    if (source.slice(lt, lt + 9).toUpperCase() === '<!DOCTYPE') {
      let cursor = lt + 9;
      let brackets = 0;
      let quote = '';
      for (; cursor < source.length; cursor += 1) {
        const char = source[cursor];
        if (quote) { if (char === quote) quote = ''; continue; }
        if (char === '"' || char === "'") quote = char;
        else if (char === '[') brackets += 1;
        else if (char === ']') brackets = Math.max(0, brackets - 1);
        else if (char === '>' && brackets === 0) break;
      }
      if (cursor >= source.length) return fail(lt, 'Declaración DOCTYPE sin cerrar.');
      index = cursor + 1;
      continue;
    }
    if (source.startsWith('<!', lt)) return fail(lt, 'Declaración XML no admitida.');
    const closing = source[lt + 1] === '/';
    let cursor = lt + (closing ? 2 : 1);
    const nameMatch = NAME.exec(source.slice(cursor));
    if (!nameMatch) return fail(lt, 'Nombre de etiqueta no válido.');
    const name = nameMatch[0];
    cursor += name.length;
    if (closing) {
      while (cursor < source.length && /\s/.test(source[cursor])) cursor += 1;
      if (source[cursor] !== '>') return fail(cursor, `La etiqueta de cierre </${name}> no es válida.`);
      const expected = stack.pop();
      if (!expected) return fail(lt, `Cierre </${name}> sin etiqueta de apertura.`);
      if (expected.name !== name) {
        return fail(lt, `Se esperaba </${expected.name}> y se encontró </${name}> (abierta en la línea ${lineOf(source, expected.index)}).`);
      }
      if (stack.length === 0) rootClosed = true;
      index = cursor + 1;
      continue;
    }
    if (rootClosed) return fail(lt, 'Solo puede haber un elemento raíz SVG.');
    let selfClosing = false;
    let closed = false;
    while (cursor < source.length) {
      while (cursor < source.length && /\s/.test(source[cursor])) cursor += 1;
      if (cursor >= source.length) return fail(lt, `La etiqueta <${name}> está sin cerrar.`);
      if (source[cursor] === '>') { cursor += 1; closed = true; break; }
      if (source[cursor] === '/' && source[cursor + 1] === '>') { selfClosing = true; cursor += 2; closed = true; break; }
      const attr = ATTR.exec(source.slice(cursor));
      if (!attr) return fail(cursor, `Atributo no válido en <${name}>.`);
      cursor += attr[0].length;
      while (cursor < source.length && /\s/.test(source[cursor])) cursor += 1;
      if (source[cursor] !== '=') return fail(cursor, `El atributo ${attr[0]} de <${name}> necesita un valor.`);
      cursor += 1;
      while (cursor < source.length && /\s/.test(source[cursor])) cursor += 1;
      const quote = source[cursor];
      if (quote !== '"' && quote !== "'") return fail(cursor, `El valor de ${attr[0]} debe ir entre comillas.`);
      const end = source.indexOf(quote, cursor + 1);
      if (end === -1) return fail(cursor, `Falta cerrar las comillas de ${attr[0]}.`);
      if (source.slice(cursor + 1, end).includes('<')) return fail(cursor, `El atributo ${attr[0]} contiene un carácter < no permitido.`);
      cursor = end + 1;
    }
    if (!closed) return fail(lt, `La etiqueta <${name}> está sin cerrar.`);
    elements += 1;
    if (stack.length === 0) root = name;
    if (!selfClosing) stack.push({ name, index: lt });
    else if (stack.length === 0) rootClosed = true;
    index = cursor;
  }
  if (stack.length) {
    const open = stack[stack.length - 1];
    return fail(open.index, `Falta cerrar </${open.name}>.`);
  }
  if (!root) return fail(0, 'El documento SVG está vacío.');
  return { errors, root, elements };
}

export function validateSvg(source: string): SvgValidation {
  const bytes = svgByteLength(source);
  const errors: SvgIssue[] = [];
  if (bytes > SVG_LIMIT_BYTES) {
    errors.push({ message: 'El SVG supera el límite de 1 MiB del editor.' });
    return { valid: false, errors, root: null, elements: 0, bytes };
  }
  if (!source.trim()) {
    errors.push({ message: 'Escribe o importa un documento SVG.' });
    return { valid: false, errors, root: null, elements: 0, bytes };
  }
  const scanned = scanXml(source);
  errors.push(...scanned.errors);
  if (scanned.root && scanned.root.toLowerCase() !== 'svg') {
    errors.push({ message: `El elemento raíz debe ser <svg> y se encontró <${scanned.root}>.` });
  }
  if (scanned.root && scanned.root.toLowerCase() === 'svg') {
    const openTag = /<svg\b[^>]*>/i.exec(source)?.[0] ?? '';
    if (!/\sxmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/.test(openTag)) {
      errors.push({ message: 'Añade xmlns="http://www.w3.org/2000/svg" al elemento <svg> para que sea un SVG independiente.' });
    }
  }
  if (errors.length === 0 && typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
      const parserError = doc.querySelector('parsererror');
      if (parserError) {
        errors.push({ message: (parserError.textContent || 'XML no válido.').replace(/\s+/g, ' ').trim().slice(0, 240) });
      } else if (doc.documentElement?.localName !== 'svg') {
        errors.push({ message: 'El elemento raíz debe ser <svg>.' });
      } else if (doc.documentElement.namespaceURI !== SVG_NS) {
        errors.push({ message: `El elemento raíz debe usar el espacio de nombres ${SVG_NS}.` });
      }
    } catch {
      errors.push({ message: 'No se pudo analizar el XML del SVG.' });
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    root: scanned.root,
    elements: scanned.elements,
    bytes,
  };
}

export function isExternalUrl(value: string): boolean {
  return /^\s*(?:https?:|\/\/|ftp:)/i.test(value);
}

export function stripExternalUrls(value: string): string {
  return value
    .replace(/@import\s+(?:url\(\s*)?(['"]?)[^;)]*\1\s*;?/gi, '')
    .replace(/url\([^)]*\)/gi, (match) => {
      const inner = match.slice(4, -1).trim().replace(/^["'\s]+/, '');
      return isExternalUrl(inner) ? 'none' : match;
    });
}

export function detectSvgRisks(source: string): SvgRisks {
  const clean = source.replace(/<!--[\s\S]*?-->/g, '');
  const items: SvgRiskItem[] = [];
  const keys = new Set<string>();
  let scripts = 0;
  let events = 0;
  let external = 0;
  const push = (kind: SvgRiskItem['kind'], detail: string) => {
    const key = `${kind}:${detail}`;
    if (items.length >= 16 || keys.has(key)) return;
    keys.add(key);
    items.push({ kind, detail: detail.replace(/\s+/g, ' ').trim().slice(0, 140) });
  };
  for (const match of clean.matchAll(/<script\b[^>]*>/gi)) {
    scripts += 1;
    push('script', match[0]);
  }
  for (const match of clean.matchAll(/\son[a-z][\w:-]*\s*=\s*(?:"[^"]*"|'[^']*')/gi)) {
    events += 1;
    push('event', match[0]);
  }
  const externalSeen = new Set<string>();
  const countExternal = (value: string, detail: string) => {
    if (!isExternalUrl(value)) return;
    if (!externalSeen.has(value.trim())) {
      externalSeen.add(value.trim());
      external += 1;
    }
    push('external', detail);
  };
  for (const match of clean.matchAll(/(?:href|xlink:href|src|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const value = match[1] ?? match[2] ?? '';
    if (SVG_ACTIVE_URL.test(value)) {
      scripts += 1;
      push('script', `URL activa: ${match[0]}`);
    } else {
      countExternal(value, match[0]);
    }
  }
  for (const match of clean.matchAll(/url\(([^)]*)\)/gi)) {
    const inner = (match[1] ?? '').trim().replace(/^["'\s]+/, '');
    countExternal(inner, match[0]);
  }
  for (const match of clean.matchAll(/@import\s+(?:url\(\s*)?(['"]?)([^;'")\s]+)\1/gi)) {
    countExternal(match[2] ?? '', match[0]);
  }
  return { scripts, events, external, total: scripts + events + external, items };
}

export function measureSvg(source: string): SvgDimensions {
  const openTag = /<svg\b[^>]*>/i.exec(source)?.[0] ?? '';
  const numberAttr = (name: string) => {
    const match = new RegExp(`\\b${name}\\s*=\\s*["']\\s*([0-9]*\\.?[0-9]+)(?:px)?\\s*["']`, 'i').exec(openTag);
    if (!match) return null;
    const value = Number(match[1]);
    return Number.isFinite(value) && value > 0 ? value : null;
  };
  const viewBoxMatch = /\bviewBox\s*=\s*["']\s*([-0-9.eE]+)[\s,]+([-0-9.eE]+)[\s,]+([0-9.eE]+)[\s,]+([0-9.eE]+)\s*["']/i.exec(openTag);
  const box = viewBoxMatch?.slice(1).map(Number);
  const viewBoxWidth = box && box.length === 4 && box[2] > 0 ? box[2] : undefined;
  const viewBoxHeight = box && box.length === 4 && box[3] > 0 ? box[3] : undefined;
  const widthAttr = numberAttr('width');
  const heightAttr = numberAttr('height');
  let width = widthAttr ?? viewBoxWidth ?? 300;
  let height = heightAttr ?? viewBoxHeight ?? 150;
  if (!widthAttr && !viewBoxWidth && heightAttr) width = heightAttr;
  if (!heightAttr && !viewBoxHeight && widthAttr) height = widthAttr;
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    width: round(Math.max(1, width)),
    height: round(Math.max(1, height)),
    viewBoxWidth,
    viewBoxHeight,
  };
}

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(SVG_MAX_ZOOM, Math.max(SVG_MIN_ZOOM, value));
  return Math.round(clamped * 100) / 100;
}

export function pngDimensions(width: number, height: number, scale: number) {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 300;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 150;
  const factor = Number.isFinite(scale) && scale > 0 ? Math.min(scale, 8) : 1;
  let outputWidth = Math.max(1, Math.round(safeWidth * factor));
  let outputHeight = Math.max(1, Math.round(safeHeight * factor));
  let fit = 1;
  if (outputWidth > SVG_PNG_MAX_SIDE) fit = Math.min(fit, SVG_PNG_MAX_SIDE / outputWidth);
  if (outputHeight > SVG_PNG_MAX_SIDE) fit = Math.min(fit, SVG_PNG_MAX_SIDE / outputHeight);
  if (outputWidth * outputHeight * fit * fit > SVG_PNG_MAX_PIXELS) {
    fit = Math.min(fit, Math.sqrt(SVG_PNG_MAX_PIXELS / (outputWidth * outputHeight)));
  }
  outputWidth = Math.max(1, Math.floor(outputWidth * fit));
  outputHeight = Math.max(1, Math.floor(outputHeight * fit));
  return { width: outputWidth, height: outputHeight };
}

const URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'poster', 'action', 'formaction']);
const CSS_URL_ATTRS = new Set([
  'style', 'fill', 'stroke', 'filter', 'clip-path', 'mask',
  'marker-start', 'marker-mid', 'marker-end', 'cursor',
]);

/** Sanitizes an already parsed SVG XML document according to the preview policy. */
export function sanitizeSvgDocument(doc: Document, options: SvgPolicyOptions): Document {
  for (const element of Array.from(doc.querySelectorAll('*'))) {
    const tag = element.localName.toLowerCase();
    if (SVG_ACTIVE_TAGS.has(tag) || (!options.allowScripts && (tag === 'script' || tag === 'handler'))) {
      element.remove();
      continue;
    }
    if (/^(?:set|animate|animatemotion|animatetransform)$/.test(tag) && !options.allowScripts) {
      const target = (element.getAttribute('attributeName') || '').trim();
      const animatedValues = Array.from(element.attributes)
        .map((attribute) => attribute.value)
        .join(' ');
      if (/^on/i.test(target) || SVG_URL_TARGETS.test(target) || SVG_ACTIVE_URL.test(animatedValues)
          || /\b(?:javascript|vbscript)\s*:/i.test(animatedValues)) {
        element.remove();
        continue;
      }
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (!options.allowScripts) {
        if (name.startsWith('on')) {
          element.removeAttributeNode(attribute);
          continue;
        }
        if (URL_ATTRS.has(name) && SVG_ACTIVE_URL.test(attribute.value)) {
          element.removeAttributeNode(attribute);
          continue;
        }
        if (name === 'style' && /(?:javascript|expression)\s*[:(]/i.test(attribute.value)) {
          element.removeAttributeNode(attribute);
          continue;
        }
      }
      if (!options.allowExternal) {
        if (URL_ATTRS.has(name) && isExternalUrl(attribute.value)) {
          element.removeAttributeNode(attribute);
          continue;
        }
        if (name === 'xml:base') {
          element.removeAttributeNode(attribute);
          continue;
        }
        if (CSS_URL_ATTRS.has(name) && isExternalUrl(attribute.value)) {
          attribute.value = stripExternalUrls(attribute.value);
        }
      }
    }
    if (!options.allowExternal && tag === 'style' && element.textContent) {
      element.textContent = stripExternalUrls(element.textContent);
    }
  }
  if (!options.allowExternal) {
    for (const node of Array.from(doc.childNodes)) {
      if (node.nodeType === 7 && (node as ProcessingInstruction).target?.toLowerCase() === 'xml-stylesheet') node.remove();
    }
  }
  return doc;
}

export function prepareSvgForPreview(source: string, options: SvgPolicyOptions): string {
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') return source;
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) throw new Error('XML no válido. Corrige los errores antes de previsualizar.');
  if (!doc.documentElement || doc.documentElement.localName.toLowerCase() !== 'svg') {
    throw new Error('El elemento raíz debe ser <svg>.');
  }
  sanitizeSvgDocument(doc, options);
  return new XMLSerializer().serializeToString(doc.documentElement);
}

export async function renderSvgPng(
  source: string,
  scale: number,
  options: { allowExternal?: boolean } = {},
): Promise<Blob> {
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined'
      || typeof Image === 'undefined' || typeof document === 'undefined') {
    throw new Error('La exportación PNG requiere un navegador.');
  }
  const prepared = prepareSvgForPreview(source, {
    allowScripts: false,
    allowExternal: Boolean(options.allowExternal),
  });
  const base = measureSvg(prepared);
  const { width, height } = pngDimensions(base.width, base.height, scale);
  const url = URL.createObjectURL(new Blob([prepared], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('No se pudo rasterizar el SVG. Revisa que sea válido y no dependa de recursos externos.'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas no disponible en este navegador.');
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('No se pudo exportar el PNG.')), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
