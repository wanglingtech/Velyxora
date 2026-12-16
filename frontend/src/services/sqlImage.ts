import { SQL_DIAGRAM, type DiagramLayout } from './sqlDiagramLayout';
import type { SqlSchemaResult, SqlCardinality } from './sqlSchema';

export const formats = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };
export type ImageFormat = keyof typeof formats;

export function diagramSvg(schema: SqlSchemaResult, layout: DiagramLayout, overrides: Record<string, SqlCardinality>) {
  const { width, height } = layout;
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const text = (x: number, y: number, value: string, space: number, color = '#eef2ff') =>
    `<text x="${x}" y="${y}" fill="${color}" ${value.length * 7.4 > space ? `textLength="${space}" lengthAdjust="spacingAndGlyphs"` : ''}>${escape(value)}</text>`;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="monospace" font-size="12">
    <rect width="100%" height="100%" fill="#080e1b"/>
    <defs><marker id="arrow" markerWidth="7" markerHeight="6" refX="7" refY="3" orient="auto"><path d="M0 0L7 3L0 6Z" fill="#a5b4fc"/></marker></defs>`];
  const relationships = new Map(schema.relationships.map(r => [r.id, r]));
  const foreign = new Set<string>();
  for (const edge of layout.edges) {
    parts.push(`<path d="${edge.path}" stroke="#a5b4fc" stroke-width="2" fill="none" marker-end="url(#arrow)"/>`);
    for (const key of relationships.get(edge.relationshipId)!.columns) foreign.add(`${edge.referencingTableId}:${key.toLowerCase()}`);
  }
  for (const table of schema.tables) {
    const p = layout.tables[table.id];
    parts.push(`<g transform="translate(${p.x} ${p.y})"><rect width="${p.width}" height="${p.height}" rx="10" fill="#141e32" stroke="#536699"/>`,
      text(10, 25, `${table.schema}.${table.name}`, p.width - 20, '#a5b4fc'));
    table.columns.forEach((c, i) => {
      const y = SQL_DIAGRAM.headerHeight + i * SQL_DIAGRAM.rowHeight;
      const flags = [c.primaryKey && 'PK', foreign.has(`${table.id}:${c.name.toLowerCase()}`) && 'FK', c.unique && 'UQ', !c.nullable && 'NN'].filter(Boolean).join(' ');
      parts.push(`<path d="M0 ${y}h${p.width}" stroke="#283552"/>`, text(9, y+16, c.name, 103),
        text(119, y+16, c.type, 151 - flags.length * 7.5, '#b6c9de'), text(278 - flags.length * 7.5, y+16, flags, 85, '#fcd34d'));
    });
    parts.push('</g>');
  }
  for (const {relationshipId, label: {x,y}} of layout.edges) {
    parts.push(`<rect x="${x-20}" y="${y-11}" width="40" height="22" rx="10" fill="#373980"/>`,
      text(x-11, y+4, overrides[relationshipId] ?? relationships.get(relationshipId)!.cardinality, 25));
  }
  return parts.join('') + '</svg>';
}

export async function diagramImage(svg: string, {width,height}: Pick<DiagramLayout,'width'|'height'>, format: ImageFormat) {
  const vector = new Blob([svg], {type: formats.svg});
  if (format === 'svg') return vector;
  const scale = Math.min(2, 8192 / Math.max(width,height), Math.sqrt(16_000_000 / (width*height)));
  if (scale < 0.5) throw Error('Diagrama demasiado grande. Elige SVG para conservar el detalle.');
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const image = new Image();
  image.src = URL.createObjectURL(vector);
  try {
    await image.decode();
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('No hay memoria suficiente. Prueba con SVG.');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const mime = formats[format];
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, mime, .95));
    if (blob?.type !== mime) throw Error('Formato no disponible en este navegador. Prueba con PNG o SVG.');
    return blob;
  } finally {
    URL.revokeObjectURL(image.src);
    canvas.width = 0;
  }
}
