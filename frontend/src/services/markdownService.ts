import { markdownToHtml } from './dataConverterService';

/**
 * The Markdown converter escapes raw HTML before adding its own tags, so a
 * document cannot inject scripts. This sanitizer is defense in depth for the
 * rendered preview: it strips active elements, inline event handlers and
 * dangerous URL protocols if they ever reach the output through a future
 * converter change or a third-party renderer.
 */

const BLOCKED_PAIRED_ELEMENTS =
  /<(script|style|iframe|object|embed|form|input|button|textarea|select|option|meta|link|base|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const BLOCKED_SINGLE_ELEMENTS =
  /<(script|style|iframe|object|embed|form|input|button|textarea|select|option|meta|link|base|svg|math)\b[^>]*\/?\s*>/gi;
const EVENT_ATTRIBUTE = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URL_ATTRIBUTE =
  /(\s(?:href|src|action|formaction|xlink:href)\s*=\s*)(["'])(?:\s*(?:javascript|vbscript|data:text\/html|data:image\/svg\+xml)[^"']*)\2/gi;

const STYLE_ATTRIBUTE = /\sstyle\s*=\s*("([^"]*)"|'([^']*)')/gi;

export function sanitizeRenderedHtml(html: string): string {
  return html
    .replace(BLOCKED_PAIRED_ELEMENTS, '')
    .replace(BLOCKED_SINGLE_ELEMENTS, '')
    .replace(EVENT_ATTRIBUTE, '')
    .replace(DANGEROUS_URL_ATTRIBUTE, '$1$2#$2')
    .replace(STYLE_ATTRIBUTE, (match, _quoted: string, doubleQuoted: string, singleQuoted: string) => {
      const value = doubleQuoted ?? singleQuoted ?? '';
      return /url\s*\(|expression\s*\(|javascript:/i.test(value) ? '' : match;
    });
}

export function renderMarkdown(markdown: string): string {
  return sanitizeRenderedHtml(markdownToHtml(markdown));
}

export type MarkdownEditAction =
  | 'bold'
  | 'italic'
  | 'inline-code'
  | 'link'
  | 'heading'
  | 'bullet-list'
  | 'quote';

export interface MarkdownEditResult {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

function wrapSelection(
  value: string,
  start: number,
  end: number,
  before: string,
  after: string,
  placeholder: string,
): MarkdownEditResult {
  const selected = value.slice(start, end) || placeholder;
  const next = value.slice(0, start) + before + selected + after + value.slice(end);
  const innerStart = start + before.length;
  return {
    value: next,
    selectionStart: innerStart,
    selectionEnd: innerStart + selected.length,
  };
}

function selectedLineRange(value: string, start: number, end: number): { from: number; to: number } {
  const from = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextBreak = value.indexOf('\n', end);
  return { from, to: nextBreak === -1 ? value.length : nextBreak };
}

function prefixSelectedLines(
  value: string,
  start: number,
  end: number,
  prefix: string,
): MarkdownEditResult {
  const { from, to } = selectedLineRange(value, start, end);
  const block = value.slice(from, to);
  const nextBlock = block
    .split('\n')
    .map((line) => (line.trim().length > 0 ? `${prefix}${line}` : line))
    .join('\n');
  return {
    value: value.slice(0, from) + nextBlock + value.slice(to),
    selectionStart: from,
    selectionEnd: from + nextBlock.length,
  };
}

/**
 * Applies a formatting action to the current textarea selection. It returns the
 * next value plus the selection to restore, keeping the editor usable on both
 * pointer and keyboard interactions.
 */
export function applyMarkdownEdit(
  value: string,
  start: number,
  end: number,
  action: MarkdownEditAction,
): MarkdownEditResult {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));

  switch (action) {
    case 'bold':
      return wrapSelection(value, safeStart, safeEnd, '**', '**', 'texto en negrita');
    case 'italic':
      return wrapSelection(value, safeStart, safeEnd, '*', '*', 'texto en cursiva');
    case 'inline-code':
      return wrapSelection(value, safeStart, safeEnd, '`', '`', 'código');
    case 'link': {
      const label = value.slice(safeStart, safeEnd) || 'texto del enlace';
      const inserted = `[${label}](https://)`;
      const urlStart = safeStart + label.length + 3;
      return {
        value: value.slice(0, safeStart) + inserted + value.slice(safeEnd),
        selectionStart: urlStart,
        selectionEnd: urlStart + 'https://'.length,
      };
    }
    case 'heading': {
      const { from, to } = selectedLineRange(value, safeStart, safeEnd);
      const line = value.slice(from, to);
      if (/^#{1,6}\s/.test(line)) {
        const stripped = line.replace(/^#{1,6}\s+/, '');
        const delta = stripped.length - line.length;
        return {
          value: value.slice(0, from) + stripped + value.slice(to),
          selectionStart: Math.max(from, safeStart + delta),
          selectionEnd: Math.max(from, safeEnd + delta),
        };
      }
      return {
        value: value.slice(0, from) + '## ' + value.slice(from),
        selectionStart: safeStart + 3,
        selectionEnd: safeEnd + 3,
      };
    }
    case 'bullet-list':
      return prefixSelectedLines(value, safeStart, safeEnd, '- ');
    case 'quote':
      return prefixSelectedLines(value, safeStart, safeEnd, '> ');
  }
}

export interface MarkdownStats {
  words: number;
  characters: number;
  lines: number;
}

export function getMarkdownStats(markdown: string): MarkdownStats {
  const trimmed = markdown.trim();
  return {
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    characters: markdown.length,
    lines: markdown.length === 0 ? 0 : markdown.split(/\r\n|\r|\n/).length,
  };
}

export function markdownDownloadName(sourceName?: string): string {
  const base = (sourceName || 'documento')
    .replace(/^.*[\\/]/, '')
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'documento'}.html`;
}
