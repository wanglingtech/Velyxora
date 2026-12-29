import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { addPdfLink, safeLink } from './cv';

const A4 = [595.28, 841.89] as const;
const CM = 28.3465;
const MAX_TEX = 60000;
const MAX_LINES = 1500;
const MAX_PAGES = 20;
const MAX_RESOURCES = 8;

export type CvResource = { name: string; data: string; width: number; height: number };
export type CvProject = { version: 2; tex: string; resources: CvResource[] };
export type CvIssue = { line: number; message: string };
export type CvRun = { text: string; x: number; width: number; style: Style };
export type CvBlock =
  | { kind: 'text'; y: number; size: number; line: number; runs: CvRun[] }
  | { kind: 'rule'; y: number; x: number; width: number; thickness: number; color: string }
  | { kind: 'image'; x: number; y: number; width: number; height: number; name: string };
export type CvPage = { blocks: CvBlock[] };
export type CvLayout = { pages: CvPage[]; serif: boolean; issues: CvIssue[]; save: () => Promise<Blob> };

type Style = { bold?: boolean; italic?: boolean; color?: string; size?: number; link?: string; icon?:string };
type IRun = { text: string; style: Style; hfill?: boolean; newline?: boolean; gap?:number };
// Local stroke paths, in a shared 16-unit coordinate system for SVG and PDF.
const icons:Record<string,string>={
  faMapMarker:'M8 15 Q2 9 2 6 C2 -1 14 -1 14 6 Q14 9 8 15 Z M6 6 A2 2 0 1 0 10 6 A2 2 0 1 0 6 6',
  faPhone:'M2 1 L5 1 L6 5 L4 7 Q5 10 9 12 L11 10 L15 11 L15 14 Q12 16 6 12 Q0 7 2 1 Z',
  faEnvelope:'M1 3 H15 V13 H1 Z M1 3 L8 9 L15 3',
  faGlobe:'M1 8 A7 7 0 1 0 15 8 A7 7 0 1 0 1 8 M1 8 H15 M8 1 Q2 8 8 15 Q14 8 8 1',
  faLinkedin:'M1 1 H15 V15 H1 Z M4 6 V12 M4 4 V5 M7 6 V12 M7 9 Q12 3 12 9 V12',
  faGithub:'M6 15 C-1 13 0 2 7 1 C16 0 18 12 10 15 V12 Q14 10 12 6 L12 4 L10 5 H6 L4 4 L4 6 Q2 10 6 12 Z',
};
type Settings = { top: number; bottom: number; left: number; right: number; size: number; leading: number; serif: boolean; colors: Record<string, string>; text: string };
type FontKey = 'regular' | 'bold' | 'italic' | 'boldItalic';
type Fonts = Record<'sans' | 'serif', Record<FontKey, PDFFont>>;

const cleanMap: Record<string, string> = {
  '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '→': '->', '\u00a0': ' ', '\u2003': '   ', '\u2009': ' ', '\u2011': '-',
};
export const clean = (value: string) => Array.from(value, (c) => cleanMap[c] ?? c).join('');
const supported = (value: string) => Array.from(value).every((c) => (c.codePointAt(0) ?? 0) <= 255 || c === '•' || c === '·');

const key = (style: Style): FontKey => style.bold ? (style.italic ? 'boldItalic' : 'bold') : style.italic ? 'italic' : 'regular';
const hex = (value: string) => {
  const v = /^#[0-9a-f]{6}$/i.test(value) ? value : '#1f2937';
  return rgb(parseInt(v.slice(1, 3), 16) / 255, parseInt(v.slice(3, 5), 16) / 255, parseInt(v.slice(5, 7), 16) / 255);
};
const dim = (value: string, fallback: number) => {
  const m = /([\d.]+)\s*(cm|mm|in|pt)?/.exec(value.trim());
  if (!m) return fallback;
  const n = Number(m[1]);
  return m[2] === 'cm' ? n * CM : m[2] === 'mm' ? n * CM / 10 : m[2] === 'in' ? n * 72 : n;
};

let measure: Promise<Fonts> | null = null;
function measurementFonts() {
  measure ??= (async () => {
    const doc = await PDFDocument.create();
    return {
      sans: {
        regular: await doc.embedFont(StandardFonts.Helvetica),
        bold: await doc.embedFont(StandardFonts.HelveticaBold),
        italic: await doc.embedFont(StandardFonts.HelveticaOblique),
        boldItalic: await doc.embedFont(StandardFonts.HelveticaBoldOblique),
      },
      serif: {
        regular: await doc.embedFont(StandardFonts.TimesRoman),
        bold: await doc.embedFont(StandardFonts.TimesRomanBold),
        italic: await doc.embedFont(StandardFonts.TimesRomanItalic),
        boldItalic: await doc.embedFont(StandardFonts.TimesRomanBoldItalic),
      },
    };
  })();
  return measure;
}

function readGroup(text: string, start: number) {
  if (text[start] !== '{') return null;
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === '\\') { i += 1; continue; }
    if (text[i] === '{') depth += 1;
    if (text[i] === '}' && --depth === 0) return { value: text.slice(start + 1, i), end: i + 1 };
  }
  return null;
}
function readOptional(text: string, start: number) {
  if (text[start] !== '[') return null;
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === '[') depth += 1;
    if (text[i] === ']' && --depth === 0) return { value: text.slice(start + 1, i), end: i + 1 };
  }
  return null;
}
function skipSpace(text: string, i: number) {
  while (i < text.length && /\s/.test(text[i])) i += 1;
  return i;
}

function stripComments(source: string) {
  return source.split('\n').map((line) => {
    let out = '';
    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === '%' && line[i - 1] !== '\\') break;
      out += line[i];
    }
    return out;
  }).join('\n');
}

function settingsOf(source: string): Settings {
  const cls = /\\documentclass(?:\[([^\]]*)\])?/.exec(source)?.[1] ?? '';
  const base = Number(/([\d.]+)pt/.exec(cls)?.[1] ?? 10);
  const geo = /\\geometry\s*\{([^}]*)\}/.exec(source)?.[1] ?? /\\usepackage\s*\[([^\]]*)\]\s*\{geometry\}/.exec(source)?.[1] ?? '';
  const margin = (name: string, fallback: number) => {
    const option=(key:string)=>new RegExp(`\\b${key}\\s*=\\s*([\\d.]+\\s*(?:cm|mm|in|pt))`).exec(geo);
    const m = option(name) ?? option(name==='left'||name==='right'?'hmargin':'vmargin') ?? option('margin');
    return m ? dim(m[1], fallback) : fallback;
  };
  const colors: Record<string, string> = Object.create(null);
  Object.assign(colors,{black:'#000000',gray:'#808080',red:'#ff0000',blue:'#0000ff',white:'#ffffff',teal:'#008080'});
  for (const m of source.matchAll(/\\definecolor\{([\w@]+)\}\{(?:HTML|html)\}\{([0-9a-fA-F]{6})\}/g)) colors[m[1]] = `#${m[2].toLowerCase()}`;
  for(const m of source.matchAll(/\\definecolor\{([\w@]+)\}\{(RGB|rgb)\}\{([\d.,\s]+)\}/g)){
    const values=m[3].split(',').map(v=>Math.round(Number(v)*(m[2]==='rgb'?255:1)));
    if(values.length===3&&values.every(n=>n>=0&&n<=255))colors[m[1]]='#'+values.map(n=>n.toString(16).padStart(2,'0')).join('');
  }
  const fs = /\\fontsize\{([\d.]+)\}\{([\d.]+)\}/.exec(source);
  const size = fs ? Number(fs[1]) : base;
  return {
    top: margin('top', 72), bottom: margin('bottom', 72), left: margin('left', 72), right: margin('right', 72),
    size, leading: fs ? Number(fs[2]) : size * 1.25,
    serif: /\\usepackage(?:\[[^\]]*\])?\{(?:mathptmx|times|newtxtext|libertine|mathpazo|ebgaramond|fourier)\}/.test(source),
    colors, text: colors.textgray ?? '#1f2937',
  };
}

function parseInline(source: string, base: Style, ctx: { colors: Record<string, string>; size: number }, issues: CvIssue[], line: number, depth = 0): IRun[] {
  if (depth > 24) return [{ text: source, style: base }];
  const out: IRun[] = [];
  let style = { ...base };
  let buffer = '';
  const flush = () => { if (buffer) { out.push({ text: buffer.replace(/\p{Cc}/gu, ' '), style }); buffer = ''; } };
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (char === '\\') {
      const rest = source.slice(i + 1);
      const word = /^[a-zA-Z@]+\*?/.exec(rest)?.[0];
      if (!word) {
        const next = rest[0];
        if (next === '\\') {
          flush(); i += 2;
          const gap=readOptional(source,i);
          out.push({text:'',style,newline:true,gap:gap?dim(gap.value,0):0});
          i=gap?.end??i;
          continue;
        }
        if (next === '[') { flush(); out.push({ text: '', style, newline: true }); const close = source.indexOf(']', i); i = close < 0 ? i + 2 : close + 1; continue; }
        if (next === ' ' || next === ',' || next === ';' || next === ':') { buffer += ' '; i += 2; continue; }
        if (next && '&%_#${}'.includes(next)) { buffer += next; i += 2; continue; }
        i += 2; continue;
      }
      const name = word.replace('*', '');
      i += word.length + 1;
      flush();
      if (name === 'textbar') { buffer += '|'; continue; }
      if (name === 'cdot') { buffer += '·'; continue; }
      if (name === 'hfill') { flush(); out.push({ text: '', style, hfill: true }); continue; }
      if (name === 'quad' || name === 'qquad') { buffer += name === 'quad' ? '\u2003' : '\u2003\u2003'; continue; }
      if (name === 'newline' || name === 'linebreak') { flush(); out.push({ text: '', style, newline: true }); continue; }
      if (/^fa[A-Z]/.test(name)) {
        if(icons[name])out.push({text:'X',style:{...style,icon:icons[name]}});
        if (source[i] === '*') i += 1;
        const opt = readOptional(source, i); if (opt) i = opt.end;
        continue;
      }
      if (name === 'MakeUppercase') {
        const g = readGroup(source, i);
        if (g) { out.push(...parseInline(g.value.toLocaleUpperCase('es'), style, ctx, issues, line, depth + 1)); i = g.end; }
        continue;
      }
      if (['textbf', 'textit', 'emph', 'underline', 'textsc', 'texttt', 'textrm', 'textsf', 'textnormal', 'mbox', 'text'].includes(name)) {
        const g = readGroup(source, i);
        if (!g) { issues.push({ line, message: `Falta el texto de \\${name}.` }); continue; }
        i = g.end;
        const next = { ...style };
        if (name === 'textbf') next.bold = true;
        if (name === 'textit' || name === 'emph') next.italic = !style.italic;
        if (name === 'textsc') next.bold = true;
        out.push(...parseInline(g.value, next, ctx, issues, line, depth + 1));
        continue;
      }
      if(name==='textcolor'){
        const key=readGroup(source,i);
        const text=key&&readGroup(source,skipSpace(source,key.end));
        if(key&&text){
          const color=ctx.colors[key.value.trim()];
          if(!color)issues.push({line,message:`Color no definido: ${key.value}.`});
          out.push(...parseInline(text.value,{...style,color:color??style.color},ctx,issues,line,depth+1));
          i=text.end;
        }
        continue;
      }
      if (name === 'href') {
        const a = readGroup(source, i); const b = a && readGroup(source, a.end);
        if (a && b) {
          const link = safeLink(a.value.replace(/\\([%&#_])/g,'$1'));
          if (!link) issues.push({line,message:'Destino de enlace no válido.'});
          out.push(...parseInline(b.value, { ...style, link }, ctx, issues, line, depth + 1)); i = b.end;
        }
        continue;
      }
      if (name === 'url') {
        const g = readGroup(source, i);
        if (g) { out.push({ text: g.value, style: { ...style, link: safeLink(g.value) } }); i = g.end; }
        continue;
      }
      if (name === 'color') {
        const g = readGroup(source, i);
        if (g) {
          i = g.end;
          const color = ctx.colors[g.value.trim()] ?? (/^#[0-9a-f]{6}$/i.test(g.value.trim()) ? g.value.trim() : undefined);
          if (!color) issues.push({ line, message: `Color no definido: ${g.value.trim()}.` });
          else style = { ...style, color };
        }
        continue;
      }
      if (name === 'fontsize') {
        const a = readGroup(source, i); const b = a && readGroup(source, a.end);
        if (a && b) { i = b.end; style = { ...style, size: Number(a.value) || style.size }; }
        continue;
      }
      if (['LARGE', 'Large', 'large', 'small', 'footnotesize', 'scriptsize', 'normalsize', 'huge', 'Huge'].includes(name)) {
        const size = { LARGE: ctx.size + 6, Large: ctx.size + 4, large: ctx.size + 3, small: ctx.size - 1.5, footnotesize: ctx.size - 2.5, scriptsize: ctx.size - 3.5, normalsize: ctx.size, huge: ctx.size + 8, Huge: ctx.size + 10 }[name] ?? ctx.size;
        style = { ...style, size };
        continue;
      }
      if (name === 'bfseries') { style = { ...style, bold: true }; continue; }
      if (name === 'itshape' || name === 'slshape') { style = { ...style, italic: true }; continue; }
      if (name === 'centering' || name === 'selectfont' || name === 'noindent' || name === 'par') continue;
      if (name === 'vspace' || name === 'hspace') { const g = readGroup(source, i); if (g) i = g.end; continue; }
      const g = readGroup(source, i);
      if (g) { out.push(...parseInline(g.value, style, ctx, issues, line, depth + 1)); i = g.end; }
      continue;
    }
    if (char === '{') {
      flush();
      const g = readGroup(source, i);
      if (g) { out.push(...parseInline(g.value, style, ctx, issues, line, depth + 1)); i = g.end; continue; }
    }
    if (char === '}' || char === '$') { i += 1; continue; }
    if (char === '~') { buffer += '\u00a0'; i += 1; continue; }
    if (char === '\n') { buffer += ' '; i += 1; continue; }
    buffer += char; i += 1;
  }
  flush();
  return out;
}

type Token = { text: string; style: Style; width: number };
type Wrapped = { tokens: Token[]; width: number };

class Layout {
  pages: CvPage[] = [{ blocks: [] }];
  y: number;
  x: number;
  width: number;
  constructor(readonly s: Settings, private fonts: Fonts, readonly resources: Map<string, CvResource>, readonly issues: CvIssue[]) {
    this.y = s.top;
    this.x = s.left;
    this.width = A4[0] - s.left - s.right;
  }
  get page() { return this.pages[this.pages.length - 1]; }
  get bottom() { return A4[1] - this.s.bottom; }
  get color() { return this.s.colors.primary ?? this.s.colors.PRIMARY ?? '#1e3a8a'; }
  font(style: Style) { return this.fonts[this.s.serif ? 'serif' : 'sans'][key(style)]; }
  measureText(text: string, style: Style, size: number) {
    const safe = clean(text);
    return this.font(style).widthOfTextAtSize(safe, style.size ?? size);
  }
  ensure(height: number) {
    if (this.y + height <= this.bottom) return;
    if (this.pages.length >= MAX_PAGES) throw Error('El documento supera 20 páginas.');
    this.pages.push({ blocks: [] });
    this.y = this.s.top;
  }
  newPage() {
    if (this.pages.length >= MAX_PAGES) throw Error('El documento supera 20 páginas.');
    this.pages.push({ blocks: [] });
    this.y = this.s.top;
  }
  tokens(runs: IRun[], size: number): Token[] {
    const out: Token[] = [];
    let pendingSpace = false;
    for (const run of runs) {
      if (run.newline || run.hfill) continue;
      const parts = run.text.split(/( +)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^ +$/.test(part)) { pendingSpace = true; continue; }
        if (pendingSpace && out.length) {
          const previous=out[out.length-1].style;
          const spaceStyle=previous.icon || previous.link!==run.style.link ? {} : previous;
          out.push({ text:' ',style:spaceStyle,width:this.measureText(' ',spaceStyle,size) });
        }
        out.push({ text: part, style: run.style, width: run.style.icon ? (run.style.size??size):this.measureText(part, run.style, size) });
        pendingSpace = false;
      }
    }
    return out;
  }
  wrap(tokens: Token[], max: number): Wrapped[] {
    const lines: Wrapped[] = [];
    let current: Wrapped = { tokens: [], width: 0 };
    for (const token of tokens) {
      if(token.width>max && Array.from(token.text).length>1){
        if(current.tokens.length)lines.push(current);
        const charWidth=token.width/token.text.length;
        const pieces=Array.from(token.text,text=>({...token,text,width:charWidth}));
        const wrapped=this.wrap(pieces,max);
        current=wrapped.pop()!;
        lines.push(...wrapped);
        continue;
      }
      if (token.text === ' ' && !current.tokens.length) continue;
      if (current.width + token.width > max && current.tokens.length) {
        lines.push(current);
        current = { tokens: [], width: 0 };
        if (token.text === ' ') continue;
      }
      current.tokens.push(token);
      current.width += token.width;
    }
    if (current.tokens.length) lines.push(current);
    return lines.length ? lines : [{ tokens: [], width: 0 }];
  }
  pushText(wrapped: Wrapped[], size: number, leading: number, line: number, align: 'left' | 'center' | 'right' = 'left', offsetX = 0, max = this.width) {
    for (const entry of wrapped) {
      const advance = entry.tokens.reduce((h,t)=>Math.max(h,(t.style.size??size)*1.1),leading);
      this.ensure(advance);
      const top = this.y;
      this.y += advance;
      let cursor = this.x + offsetX + (align === 'center' ? Math.max(0, (max - entry.width) / 2) : align === 'right' ? Math.max(0, max - entry.width) : 0);
      const runs: CvRun[] = [];
      for (const token of entry.tokens) {
        const previous = runs[runs.length - 1];
        if (previous && previous.style === token.style) {
          previous.text += token.text;
          previous.width += token.width;
        } else {
          runs.push({ text: token.text, x: cursor, width: token.width, style: token.style });
        }
        cursor += token.width;
      }
      this.page.blocks.push({ kind: 'text', y: top, size, line, runs });
    }
  }
  paragraph(source: string, line: number, opts: { size?: number; leading?: number; indent?: number; align?: 'left' | 'center' | 'right'; max?: number } = {}) {
    const size = opts.size ?? this.s.size;
    const leading = opts.leading ?? this.s.leading;
    const runs = parseInline(source, { color: this.s.text }, { colors: this.s.colors, size }, this.issues, line);
    const segments: IRun[][] = [[]];
    for (const run of runs) {
      if (run.newline) segments.push([]);
      else segments[segments.length - 1].push(run);
    }
    for (const segment of segments) {
      if (!segment.length) continue;
      const fill = segment.findIndex((run) => run.hfill);
      if (fill >= 0) {
        const left = segment.slice(0, fill);
        const right = segment.slice(fill + 1);
        const rightTokens = this.tokens(right, size);
        const rightWidth = rightTokens.reduce((sum, t) => sum + t.width, 0);
        const max = opts.max ?? this.width;
        const leftWrapped = this.wrap(this.tokens(left, size), Math.max(20, max - rightWidth - 8));
        this.pushText(leftWrapped, size, leading, line, opts.align ?? 'left', opts.indent ?? 0, max);
        if (rightTokens.length) {
          const top = this.page.blocks.length ? (this.page.blocks[this.page.blocks.length - 1] as { y?: number }).y : this.y;
          const runsOut: CvRun[] = [];
          let cursor = this.x + (opts.indent ?? 0) + max - rightWidth;
          for (const token of rightTokens) {
            const previous = runsOut[runsOut.length - 1];
            if (previous && previous.style === token.style) { previous.text += token.text; previous.width += token.width; }
            else runsOut.push({ text: token.text, x: cursor, width: token.width, style: token.style });
            cursor += token.width;
          }
          this.page.blocks.push({ kind: 'text', y: typeof top === 'number' ? top : this.y - leading, size, line, runs: runsOut });
        }
      } else {
        this.pushText(this.wrap(this.tokens(segment, size), opts.max ?? this.width), size, leading, line, opts.align ?? 'left', opts.indent ?? 0, opts.max ?? this.width);
      }
    }
    this.y += 1.5;
  }
  section(title: string, line: number) {
    const size = this.s.size + .8;
    const leading = size * 1.32;
    if (this.y + leading + 16 > this.bottom) this.newPage();
    this.y += 5;
    const text = title.toLocaleUpperCase('es');
    const style: Style = { bold: true, color: this.color, size };
    const width = this.measureText(text, style, size);
    this.ensure(leading);
    const top = this.y;
    this.y += leading;
    this.page.blocks.push({ kind: 'text', y: top, size, line, runs: [{ text, x: this.x, width, style }] });
    this.page.blocks.push({ kind: 'rule', y: this.y - 2, x: this.x, width: this.width, thickness: 0.6, color: this.color });
    this.y += 3.2;
  }
  items(source: string, line: number, ordered = false) {
    const chunks = source.split(/\\item\b/).map((chunk) => chunk.trim()).filter(Boolean);
    if (!chunks.length) return;
    chunks.forEach((chunk, index) => {
      const size = this.s.size;
      const leading = this.s.leading;
      const bullet = ordered ? `${index + 1}.` : '•';
      const bulletStyle: Style = { bold: ordered, color: this.s.text };
      const bulletWidth = this.measureText(bullet, bulletStyle, size) + 5;
      if (chunk.includes('\\hfill')) {
        this.ensure(leading);
        this.page.blocks.push({kind:'text',y:this.y,size,line,runs:[{text:bullet,x:this.x+2,width:bulletWidth,style:bulletStyle}]});
        this.paragraph(chunk,line,{indent:bulletWidth+2,max:this.width-bulletWidth-2});
        return;
      }
      const runs = parseInline(chunk, { color: this.s.text }, { colors: this.s.colors, size }, this.issues, line);
      const segments: IRun[][] = [[]];
      for (const run of runs) {
        if (run.newline) segments.push([]);
        else segments[segments.length - 1].push(run);
      }
      segments.forEach((segment, segmentIndex) => {
        this.ensure(leading);
        if (segmentIndex === 0) {
          const top = this.y;
          this.page.blocks.push({ kind: 'text', y: top, size, line, runs: [{ text: bullet, x: this.x + 2, width: bulletWidth, style: bulletStyle }] });
        }
        this.pushText(this.wrap(this.tokens(segment, size), this.width - bulletWidth - 2), size, leading, line, 'left', bulletWidth + 2);
      });
      this.y += 1.5;
    });
    this.y += 2;
  }
  columns(spec: string, width: number) {
    const cols: { width: number; align: 'l' | 'c' | 'r' }[] = [];
    let rest = width;
    const cleanSpec = spec.replace(/@\{[^}]*\}/g, '').replace(/\|/g, '');
    for (let i = 0; i < cleanSpec.length;) {
      const char = cleanSpec[i];
      if (char === 'p' || char === 'm' || char === 'b') {
        const g = readGroup(cleanSpec, i + 1);
        if (g) { const w = dim(g.value, width / 2); rest -= w; cols.push({ width: w, align: 'l' }); i = g.end; continue; }
      }
      if (char === 'X') { cols.push({ width: -1, align: 'l' }); i += 1; continue; }
      if ('lcr'.includes(char)) { cols.push({ width: -2, align: char as 'l' | 'c' | 'r' }); i += 1; continue; }
      i += 1;
    }
    if (!cols.length) cols.push({ width: -2, align: 'l' }, { width: -2, align: 'l' });
    const flexible = cols.filter((col) => col.width < 0).length;
    for (const col of cols) if (col.width < 0) col.width = Math.max(24, rest / Math.max(1, flexible));
    return cols;
  }
  table(spec: string, body: string, line: number) {
    const cols = this.columns(spec, this.width);
    const rows = body.split(/\\\\/).map((row) => row.replace(/\\hline/g, '').trim()).filter(Boolean);
    for (const row of rows) {
      const cells = row.split(/(?<!\\)&/).map((cell) => cell.replace(/\\&/g, '&').trim());
      const size = this.s.size;
      const leading = this.s.leading * 1.18;
      const wrapped = cells.slice(0, cols.length).map((cell, index) => {
        const runs = parseInline(cell, { color: this.s.text }, { colors: this.s.colors, size }, this.issues, line);
        return this.wrap(this.tokens(runs, size), cols[index].width - 4);
      });
      const height = Math.max(...wrapped.map((lines) => lines.length)) * leading + 2;
      if (this.y + height > this.bottom) this.newPage();
      let x = this.x;
      const top = this.y;
      wrapped.forEach((lines, index) => {
        this.y = top;
        this.pushText(lines, size, leading, line, cols[index].align === 'c' ? 'center' : cols[index].align === 'r' ? 'right' : 'left', x - this.x, cols[index].width - 4);
        x += cols[index].width;
      });
      this.y = top + height;
    }
    this.y += 2;
  }
  image(name: string, options: string, line: number, width = this.width, offset = 0, align: 'left' | 'center' = 'left') {
    const resource = this.resources.get(name);
    if (!resource) {
      this.issues.push({ line, message: `Imagen no encontrada: ${name}. Súbela en Recursos.` });
      return;
    }
    const opts = Object.fromEntries(Array.from(options.matchAll(/(\w+)\s*=\s*([\d.]+\s*(?:cm|mm|in|pt))/g), (m) => [m[1], dim(m[2], 0)]));
    let w = opts.width ?? resource.width;
    let h = opts.height ?? (w / resource.width) * resource.height;
    if (opts.width && opts.height) {
      const k = Math.min(opts.width / resource.width, opts.height / resource.height);
      w = resource.width * k; h = resource.height * k;
    }
    if (w > width) { h *= width / w; w = width; }
    this.ensure(h + 4);
    const x = this.x + offset + (align === 'center' ? Math.max(0, (width - w) / 2) : 0);
    this.page.blocks.push({ kind: 'image', x, y: this.y, width: w, height: h, name });
    this.y += h + 5;
  }
}

function renderColumn(layout: Layout, content: string, x: number, width: number, startY: number, line: number) {
  layout.y = startY;
  let i = 0;
  let centering = false;
  const savedX = layout.x;
  layout.x = x;
  const savedWidth = layout.width;
  layout.width = width;
  try {
    while (i < content.length) {
      i = skipSpace(content, i);
      if (i >= content.length) break;
      if (content.startsWith('\\centering', i)) { centering = true; i += 10; continue; }
      if (content.startsWith('\\vspace', i)) {
        const g = readGroup(content, skipSpace(content, i + 7));
        if (g) { layout.y += dim(g.value, 0); i = g.end; } else i += 7;
        continue;
      }
      if (content.startsWith('\\includegraphics', i)) {
        let j = skipSpace(content, i + '\\includegraphics'.length);
        const opt = readOptional(content, j);
        if (opt) j = opt.end;
        const g = readGroup(content, skipSpace(content, j));
        if (g) {
          layout.image(g.value.trim(), opt?.value ?? '', line, width, 0, centering ? 'center' : 'left');
          i = g.end;
        } else i += 15;
        continue;
      }
      if (content.startsWith('\\par', i)) { layout.y += 3; i += 4; continue; }
      let end = i;
      while (end < content.length) {
        if (content.startsWith('\n\n', end) || content.startsWith('\r\n\r\n', end)) break;
        if (content[end] === '\\') {
          const name = /^\\([a-zA-Z@]+)/.exec(content.slice(end))?.[1];
          if (name && ['includegraphics', 'vspace', 'centering', 'end'].includes(name)) break;
        }
        end += 1;
      }
      const segment = content.slice(i, end);
      if (segment.trim()) {
        const runs = parseInline(segment, { color: layout.s.text }, { colors: layout.s.colors, size: layout.s.size }, layout.issues, line);
        const parts: IRun[][] = [[]];
        const gaps:number[]=[];
        for (const run of runs) {
          if (run.newline) {gaps.push(run.gap??0);parts.push([]);}
          else parts[parts.length - 1].push(run);
        }
        for (const [index,part] of parts.entries()) {
          if(!part.some(run=>run.text.trim()))continue;
          layout.pushText(layout.wrap(layout.tokens(part, layout.s.size), width), layout.s.size, layout.s.leading, line, centering ? 'center' : 'left');
          layout.y+=gaps[index]??0;
        }
      }
      i = Math.max(i+1,end);
    }
  } finally {
    layout.x = savedX;
    layout.width = savedWidth;
  }
  return layout.y;
}

const BLOCK = new Set(['section', 'begin', 'end', 'includegraphics', 'vspace', 'newpage', 'clearpage', 'fontsize', 'renewcommand', 'setlength', 'definecolor', 'pagestyle', 'titleformat', 'titlespacing', 'setlist', 'urlstyle', 'par']);

function lineIndex(source: string) {
  const starts = [0];
  for (let i = 0; i < source.length; i += 1) if (source[i] === '\n') starts.push(i + 1);
  return (index: number) => {
    let lo = 0; let hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= index) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
}

function envAt(source: string, start: number) {
  const head = /^\\begin\{([a-zA-Z*]+)\}/.exec(source.slice(start));
  if (!head) return null;
  const name = head[1];
  let i = start + head[0].length;
  i = skipSpace(source, i);
  const opt = readOptional(source, i); if (opt) i = opt.end;
  i = skipSpace(source, i);
  const arg = ['minipage','tabular','tabularx','tabular*'].includes(name) ? readGroup(source, i) : null;
  if (arg) i = arg.end;
  if (name === 'tabularx' || name === 'tabular*') i = readGroup(source,skipSpace(source,i))?.end ?? i;
  const close = source.indexOf(`\\end{${name}}`, i);
  if (close < 0) return { name, arg: arg?.value ?? '', opt: opt?.value ?? '', content: source.slice(i), end: source.length, missing: true };
  return { name, arg: arg?.value ?? '', opt: opt?.value ?? '', content: source.slice(i, close), end: close + `\\end{${name}}`.length, missing: false as const };
}

export function parseProject(raw: string): CvProject {
  const p = JSON.parse(raw);
  if (raw.length > 9000000 || p?.version !== 2 || typeof p.tex !== 'string' || p.tex.length > MAX_TEX || !Array.isArray(p.resources) || p.resources.length > MAX_RESOURCES) {
    throw Error('Proyecto no válido o demasiado grande.');
  }
  const resources: CvResource[] = [];
  for (const item of p.resources) {
    if (!item || typeof item.name !== 'string' || !/^[\w .()-]{1,80}$/.test(item.name) || typeof item.data !== 'string' || !item.data.startsWith('data:image/jpeg;base64,') || /[^A-Za-z0-9+/=]/.test(item.data.slice(23))) {
      throw Error('Recurso de imagen no válido.');
    }
    const width = Number(item.width); const height = Number(item.height);
    if (!(width > 0 && height > 0 && width <= 6000 && height <= 6000)) throw Error('Dimensiones de imagen no válidas.');
    resources.push({ name: item.name, data: item.data, width, height });
  }
  return { version: 2, tex: p.tex, resources };
}

export async function compile(project: CvProject): Promise<CvLayout> {
  const source = stripComments(project.tex.replaceAll('\r', ''));
  if (project.tex.length > MAX_TEX) throw Error('Máximo 60 000 caracteres de LaTeX.');
  if (source.split('\n').length > MAX_LINES) throw Error('Máximo 1500 líneas de LaTeX.');
  const settings = settingsOf(source);
  const start = source.indexOf('\\begin{document}');
  const end = source.lastIndexOf('\\end{document}');
  if (start < 0) throw Error('Falta \\begin{document}.');
  const body = source.slice(start + '\\begin{document}'.length, end > start ? end : source.length);
  const offset = start + '\\begin{document}'.length;
  const lineAt = lineIndex(source);
  const fonts = await measurementFonts();
  const resources = new Map(project.resources.map((r) => [r.name, r]));
  const layout = new Layout(settings, fonts, resources, []);
  const issues = layout.issues;
  if(end<start)issues.push({line:lineAt(start),message:'Falta \\end{document}.'});
  const unsupported = new Set<string>();

  let i = 0;
  while (i < body.length) {
    i = skipSpace(body, i);
    if (i >= body.length) break;
    const line = lineAt(offset + i);
    if (body.startsWith('\\section', i)) {
      let j = i + '\\section'.length;
      if (body[j] === '*') j += 1;
      j = skipSpace(body, j);
      const g = readGroup(body, j);
      if (!g) { issues.push({ line, message: 'La sección necesita un título entre llaves.' }); i += 8; continue; }
      layout.section(g.value.replace(/\\&/g,'&').replace(/\\[a-zA-Z@]+/g, ''), line);
      i = g.end;
      continue;
    }
    if (body.startsWith('\\begin{', i)) {
      const env = envAt(body, i);
      if (!env) { i += 6; continue; }
      if (env.missing) issues.push({ line, message: `Falta \\end{${env.name}}.` });
      if (env.name === 'minipage') {
        const blocks = [env];
        let j = skipSpace(body, env.end);
        if (body.startsWith('\\hfill', j)) j = skipSpace(body, j + 6);
        if (body.startsWith('\\begin{minipage}', j)) {
          const second = envAt(body, j);
          if (second) { blocks.push(second); j = second.end; }
        }
        const fractions = blocks.map((block) => {
          const m = /([\d.]+)\s*\\(?:textwidth|linewidth|columnwidth)/.exec(block.arg);
          return m ? Number(m[1]) : 1 / blocks.length;
        });
        layout.ensure(110);
        const startY = layout.y;
        let x = layout.x;
        let maxY = startY;
        blocks.forEach((block, index) => {
          const width = layout.width * fractions[index];
          const right = index === blocks.length - 1 && blocks.length > 1;
          const columnX = right ? layout.x + layout.width - width : x;
          maxY = Math.max(maxY, renderColumn(layout, block.content, columnX, width, startY, line));
          x += width;
        });
        layout.y = maxY + 3;
        i = j;
        continue;
      }
      if (env.name === 'itemize' || env.name === 'enumerate') {
        layout.items(env.content, line, env.name === 'enumerate');
        i = env.end;
        continue;
      }
      if (env.name === 'tabularx' || env.name === 'tabular' || env.name === 'tabular*') {
        let spec = env.arg;
        if (env.name === 'tabularx') {
          const widthArg = readGroup(body, skipSpace(body, i + '\\begin{tabularx}'.length));
          const after = widthArg ? readGroup(body, skipSpace(body,widthArg.end)) : null;
          if (after) spec = after.value;
        }
        layout.table(spec, env.content, line);
        i = env.end;
        continue;
      }
      if (env.name === 'center' || env.name === 'flushleft' || env.name === 'flushright') {
        const align = env.name === 'center' ? 'center' : env.name === 'flushright' ? 'right' : 'left';
        layout.paragraph(env.content.replaceAll('\n\n', '\n'), line, { align });
        i = env.end;
        continue;
      }
      issues.push({ line, message: `Entorno no compatible: ${env.name}. Se omite su contenido.` });
      i = env.end;
      continue;
    }
    if (body.startsWith('\\includegraphics', i)) {
      let j = skipSpace(body, i + '\\includegraphics'.length);
      const opt = readOptional(body, j); if (opt) j = opt.end;
      const g = readGroup(body, skipSpace(body, j));
      if (g) { layout.image(g.value.trim(), opt?.value ?? '', line); i = g.end; }
      else { issues.push({ line, message: 'La imagen necesita un nombre entre llaves.' }); i += 15; }
      continue;
    }
    if (body.startsWith('\\vspace', i)) {
      let j = i + 7;
      if (body[j] === '*') j += 1;
      const g = readGroup(body, skipSpace(body, j));
      if (g) { layout.y += dim(g.value, 0); i = g.end; } else i = j;
      continue;
    }
    if (body.startsWith('\\newpage', i) || body.startsWith('\\clearpage', i)) {
      layout.newPage();
      i += body.startsWith('\\newpage', i) ? 8 : 10;
      continue;
    }
    if (body.startsWith('\\color', i)) {
      const g = readGroup(body, skipSpace(body, i + 6));
      if (g) {
        const color = settings.colors[g.value.trim()];
        if (color) settings.text = color;
        else issues.push({line,message:`Color no definido: ${g.value}.`});
        i = g.end; continue;
      }
    }
    if (body.startsWith('\\selectfont', i)) { i += '\\selectfont'.length; continue; }
    if (body.startsWith('\\fontsize', i)) {
      const a = readGroup(body, skipSpace(body, i + 9));
      const b = a && readGroup(body, skipSpace(body, a.end));
      if (a && b) { settings.size = Number(a.value) || settings.size; settings.leading = Number(b.value) || settings.leading; i = b.end; continue; }
    }
    if (body.startsWith('\\renewcommand', i) || body.startsWith('\\setlength', i) || body.startsWith('\\titleformat', i) || body.startsWith('\\titlespacing', i) || body.startsWith('\\setlist', i) || body.startsWith('\\urlstyle', i) || body.startsWith('\\definecolor', i) || body.startsWith('\\pagestyle', i) || body.startsWith('\\setcounter', i) || body.startsWith('\\addtolength', i)) {
      let j = i + 1;
      while (j < body.length && /[a-zA-Z@]/.test(body[j])) j += 1;
      if (body[j] === '*') j += 1;
      for (let k = 0; k < 2; k += 1) {
        j = skipSpace(body, j);
        const opt = readOptional(body, j); if (opt) j = opt.end;
        const g = readGroup(body, j); if (g) j = g.end;
      }
      i = j;
      continue;
    }
    if (body.startsWith('\\hfill', i)) { i += 6; continue; }
    if (body.startsWith('\\par', i)) { layout.y += 2; i += 4; continue; }
    let endBlock = i;
    while (endBlock < body.length) {
      if (body.startsWith('\n\n', endBlock) || body.startsWith('\r\n\r\n', endBlock)) break;
      if (body[endBlock] === '\\') {
        const name = /^\\([a-zA-Z@]+)/.exec(body.slice(endBlock))?.[1];
        if (name && BLOCK.has(name)) break;
        endBlock += name ? name.length + 1 : 2;
        continue;
      }
      endBlock += 1;
    }
    const chunk = body.slice(i, endBlock).trim();
    if (chunk) {
      for (const char of clean(chunk)) if (!supported(char)) unsupported.add(char);
      layout.paragraph(chunk, line);
    }
    i = Math.max(endBlock, i + 1);
  }

  if (unsupported.size) issues.push({ line: 1, message: `Caracteres no compatibles con la fuente PDF: ${[...unsupported].slice(0, 8).join(' ')}` });
  if (!layout.pages.some((page) => page.blocks.length)) issues.push({ line: 1, message: 'El documento está vacío.' });

  const pages = layout.pages.filter((page, index) => page.blocks.length || index === 0);
  const urlColor=/\burlcolor\s*=\s*([\w@]+)/.exec(source)?.[1];
  for (const page of pages) for (const block of page.blocks) {
    if (block.kind !== 'text') continue;
    for (const run of block.runs) {
      run.text = clean(run.text);
      if (run.style.link) run.style.color = settings.colors[urlColor??'primary'] ?? '#055cb8';
    }
  }
  return {
    pages,
    serif: settings.serif,
    issues: issues.slice(0, 40),
    save: async () => {
      const doc = await PDFDocument.create();
      const fonts: Fonts = {
        sans: {
          regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold),
          italic: await doc.embedFont(StandardFonts.HelveticaOblique), boldItalic: await doc.embedFont(StandardFonts.HelveticaBoldOblique),
        },
        serif: {
          regular: await doc.embedFont(StandardFonts.TimesRoman), bold: await doc.embedFont(StandardFonts.TimesRomanBold),
          italic: await doc.embedFont(StandardFonts.TimesRomanItalic), boldItalic: await doc.embedFont(StandardFonts.TimesRomanBoldItalic),
        },
      };
      const chosen = fonts[settings.serif ? 'serif' : 'sans'];
      const images = new Map<string, Awaited<ReturnType<typeof doc.embedJpg>>>();
      for (const page of pages) {
        const sheet = doc.addPage([A4[0], A4[1]]);
        for (const block of page.blocks) {
          if (block.kind === 'text') {
            for (const run of block.runs) {
              const font = chosen[key(run.style)];
              const size = run.style.size ?? block.size;
              if(run.style.icon){
                sheet.drawSvgPath(run.style.icon,{x:run.x,y:A4[1]-block.y,scale:size/16,borderWidth:1.35,borderColor:hex(run.style.color??settings.text)});
              }else sheet.drawText(run.text, { x: run.x, y: A4[1] - (block.y + size * 0.8), size, font, color: hex(run.style.color ?? settings.text) });
              if (run.style.link) addPdfLink(sheet,run.style.link,run.x,A4[1]-block.y-size*.8,run.width,size,hex(run.style.color!));
            }
          } else if (block.kind === 'rule') {
            sheet.drawRectangle({ x: block.x, y: A4[1] - block.y, width: block.width, height: block.thickness, color: hex(block.color) });
          } else {
            const resource = resources.get(block.name);
            if (!resource) continue;
            let image = images.get(block.name);
            if (!image) {
              const bytes = Uint8Array.from(atob(resource.data.slice(23)), (c) => c.charCodeAt(0));
              image = await doc.embedJpg(bytes);
              images.set(block.name, image);
            }
            sheet.drawImage(image, { x: block.x, y: A4[1] - block.y - block.height, width: block.width, height: block.height });
          }
        }
      }
      return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
    },
  };
}

const header = String.raw`{\LARGE\bfseries\color{primary} Sofía Torres} \\[3pt]
{\large\bfseries Diseñadora de producto} \\[4pt]
{\small Lima, Perú \quad|\quad sofia@example.com \quad|\quad +51 900 000 000} \\[2pt]
{\small \textbf{Disponibilidad:} inmediata \quad|\quad Portafolio: portfolio.example.com}`;

const base = (accent: string, body: string) => String.raw`\documentclass[9.5pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish]{babel}
\usepackage[top=0.75cm,bottom=0.75cm,left=1.25cm,right=1.25cm]{geometry}
\usepackage{enumitem,xcolor,hyperref,tabularx,graphicx}
\definecolor{primary}{HTML}{` + accent + String.raw`}
\definecolor{textgray}{HTML}{2D3748}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\begin{document}
\fontsize{9.2}{11.2}\selectfont\color{textgray}
` + body + String.raw`
\end{document}`;

export const templates = [
  {
    name: 'Moderno',
    tex: base('1E3A8A', String.raw`${header}

\section*{Perfil profesional}
Diseñadora de producto con experiencia en investigación, prototipado y sistemas de diseño. Combino datos y empatía para simplificar servicios digitales y mejorar la accesibilidad.

\section*{Competencias}
\renewcommand{\arraystretch}{1.22}
\begin{tabularx}{\textwidth}{@{}p{4.4cm} X@{}}
\textbf{Investigación y datos:} & Entrevistas, pruebas de usabilidad y análisis de métricas de producto. \\
\textbf{Diseño de interacción:} & Flujos, arquitectura de información y prototipos de alta fidelidad. \\
\textbf{Sistemas de diseño:} & Componentes reutilizables, documentación y accesibilidad WCAG. \\
\end{tabularx}

\section*{Experiencia}
\textbf{\color{primary}Diseñadora sénior} \hfill \textbf{2022 -- Actualidad} \\
\textit{Estudio Norte -- Lima}
\begin{itemize}
\item Rediseñé el registro de usuarios y reduje el abandono un 24\,\%.
\item Coordiné un sistema de diseño compartido por tres equipos.
\end{itemize}

\textbf{\color{primary}Diseñadora UX} \hfill \textbf{2019 -- 2022} \\
\textit{Taller Sur -- Lima}
\begin{itemize}
\item Diseñé servicios educativos con pruebas en campo y prototipos iterativos.
\end{itemize}

\section*{Formación}
\textbf{\color{primary}Diseño de comunicación} \hfill \textbf{2015 -- 2019} \\
\textit{Universidad de ejemplo -- Lima}

\section*{Idiomas}
Español nativo \quad|\quad Inglés avanzado`),
  },
  {
    name: 'Editorial',
    tex: base('7C2D4B', String.raw`${header}

\section*{Resumen}
Comunicadora visual y diseñadora editorial con más de seis años creando publicaciones, identidades y experiencias impresas y digitales.

\section*{Experiencia}
\textbf{\color{primary}Dirección de arte} \hfill \textbf{2021 -- Actualidad} \\
\textit{Revista Horizonte}
\begin{itemize}
\item Dirigí el rediseño integral de la revista y su edición digital.
\item Coordiné fotografía, ilustración y producción de imprenta.
\end{itemize}

\section*{Educación}
\textbf{\color{primary}Artes visuales} \hfill \textbf{2012 -- 2016} \\
\textit{Universidad de ejemplo}

\section*{Herramientas}
Suite Adobe \quad|\quad Figma \quad|\quad Tipografía editorial`),
  },
  {
    name: 'Compacto',
    tex: base('0F766E', String.raw`${header}

\section*{Perfil}
Técnico de mantenimiento con experiencia en planta industrial, seguridad y trabajo por turnos. Disponibilidad inmediata.

\section*{Experiencia}
\textbf{\color{primary}Operario de producción} \hfill \textbf{2022 -- 2024} \\
\textit{Industrias Ejemplo S.A.C.}
\begin{itemize}
\item Rutinas de limpieza, orden y desinfección de estaciones y pasillos.
\item Uso de EPP y cumplimiento de protocolos de seguridad.
\end{itemize}

\section*{Formación}
\textbf{\color{primary}Estudios técnicos en curso} \hfill \textbf{2023 -- Actualidad} \\
\textit{Instituto de ejemplo}

\section*{Competencias}
Limpieza industrial \quad|\quad SST \quad|\quad Puntualidad`),
  },
];

export const initial: CvProject = { version: 2, tex: templates[0].tex, resources: [] };
