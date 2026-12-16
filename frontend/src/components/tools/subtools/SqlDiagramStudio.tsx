import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { CodeEditor, type CodeEditorJump } from '../../common/CodeEditor';
import { diagramSvg, diagramImage, formats, type ImageFormat } from '../../../services/sqlImage';
import { useScrollLock } from '../../../hooks/useModalBehavior';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Database,
  Download,
  FileCode2,
  KeyRound,
  Link2,
  RefreshCw,
  Table2,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { copyText } from '../../../services/clipboard';
import { downloadService } from '../../../services/downloadService';
import {
  SQL_CARDINALITIES,
  SQL_DIALECTS,
  SQL_DIALECT_INFO,
  cardinalityLabel,
  parseSqlSchema,
  type SqlCardinality,
  type SqlColumn,
  type SqlDialect,
  type SqlSchemaResult,
  type SqlTable,
  type SqlWarning,
} from '../../../services/sqlSchema';
import { buildDiagramLayout } from '../../../services/sqlDiagramLayout';
import { workspaceButton as button } from '../workspace/workspaceStyles';

const DRAFT_KEY = 'velyxora_sql_diagram_v1';
const MAX_SQL_CHARS = 300_000;
const field = 'min-h-10 min-w-0 rounded-lg border border-white/10 bg-slate-900 px-2 text-xs text-white';
const panel = 'min-w-0 rounded-xl border border-white/[0.08] bg-[#0d0f18] p-3';

type TabId = 'diagram' | 'schema' | 'relations' | 'warnings';
type ViewTab = { id: TabId; label: string; count: number };

function readDraft(): { dialect: SqlDialect; source: string } {
  const fallback = { dialect: 'postgresql' as SqlDialect, source: SQL_DIALECT_INFO.postgresql.sample };
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { dialect?: string; source?: string };
    const dialect = SQL_DIALECTS.some((entry) => entry.id === parsed.dialect)
      ? parsed.dialect as SqlDialect
      : fallback.dialect;
    const source = typeof parsed.source === 'string' ? parsed.source : fallback.source;
    return { dialect, source };
  } catch {
    return fallback;
  }
}

function keyBadges(column: SqlColumn, foreign: boolean): string[] {
  const badges: string[] = [];
  if (column.primaryKey) badges.push('PK');
  if (foreign) badges.push('FK');
  if (column.unique) badges.push('UQ');
  if (column.autoIncrement) badges.push('AUTO');
  if (column.generated) badges.push('GEN');
  return badges;
}

function Badge({ children, tone }: { children: React.ReactNode; tone: 'key' | 'fk' | 'unique' | 'neutral' }) {
  const tones = {
    key: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
    fk: 'border-sky-400/30 bg-sky-400/10 text-sky-200',
    unique: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
    neutral: 'border-white/10 bg-white/[0.04] text-slate-300',
  } as const;
  return (
    <span className={`inline-flex shrink-0 items-center rounded border px-1 py-0.5 text-[9px] font-semibold leading-none ${tones[tone]}`}>
      {children}
    </span>
  );
}

function ColumnBadges({ column, foreign }: { column: SqlColumn; foreign: boolean }) {
  const badges = keyBadges(column, foreign);
  if (!badges.length) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {badges.map((badge) => (
        <Badge
          key={badge}
          tone={badge === 'PK' ? 'key' : badge === 'FK' ? 'fk' : badge === 'UQ' ? 'unique' : 'neutral'}
        >
          {badge}
        </Badge>
      ))}
    </span>
  );
}

function warningForSize(dialect: SqlDialect): SqlSchemaResult {
  return {
    dialect,
    tables: [],
    relationships: [],
    warnings: [{
      severity: 'warning',
      code: 'SQL_TOO_LARGE',
      message: `El script supera ${Math.round(MAX_SQL_CHARS / 1000)} mil caracteres; divídelo en partes para analizarlo.`,
    }],
    stats: { tables: 0, columns: 0, relationships: 0, warnings: 1 },
  };
}

function buildSummary(result: SqlSchemaResult, cardinalities: Record<string, SqlCardinality>): string {
  const info = SQL_DIALECT_INFO[result.dialect];
  const lines: string[] = [
    `# Diagrama relacional (${info.label})`,
    '',
    `Tablas: ${result.stats.tables} · Columnas: ${result.stats.columns} · Relaciones: ${result.stats.relationships}`,
    '',
  ];
  for (const schema of [...new Set(result.tables.map((table) => table.schema))].sort((a, b) => a.localeCompare(b))) {
    lines.push(`## Esquema ${schema}`);
    for (const table of result.tables.filter((entry) => entry.schema === schema)) {
      lines.push(`### ${table.schema}.${table.name}${table.comment ? ` — ${table.comment}` : ''}`);
      for (const column of table.columns) {
        const flags: string[] = [];
        if (column.primaryKey) flags.push('PK');
        if (column.unique) flags.push('UNIQUE');
        if (column.autoIncrement) flags.push('AUTO');
        if (!column.nullable) flags.push('NOT NULL');
        if (column.defaultValue) flags.push(`DEFAULT ${column.defaultValue}`);
        lines.push(`- ${column.name} ${column.type}${flags.length ? ` (${flags.join(', ')})` : ''}${column.comment ? ` — ${column.comment}` : ''}`);
      }
      if (table.primaryKey.length > 1) lines.push(`- PK compuesta: ${table.primaryKey.join(', ')}`);
      for (const unique of table.uniqueConstraints) {
        lines.push(`- UNIQUE${unique.name ? ` ${unique.name}` : ''}: ${unique.columns.join(', ')}`);
      }
      lines.push('');
    }
  }
  if (result.relationships.length) {
    lines.push('## Relaciones', '');
    for (const relationship of result.relationships) {
      const cardinality = cardinalities[relationship.id] ?? relationship.cardinality;
      lines.push(`- ${relationship.referencedSchema}.${relationship.referencedTable} (${relationship.referencedColumns.join(', ')}) → ${relationship.schema}.${relationship.table} (${relationship.columns.join(', ')}) [${cardinalityLabel(cardinality)}]${relationship.name ? ` · ${relationship.name}` : ''}`);
    }
    lines.push('');
  }
  if (result.warnings.length) {
    lines.push('## Avisos', '');
    for (const warning of result.warnings) {
      lines.push(`- ${warning.line ? `Línea ${warning.line}: ` : ''}${warning.message}`);
    }
  }
  return lines.join('\n').trimEnd();
}

export default function SqlDiagramStudio() {
  const [initial] = useState(readDraft);
  const [dialect, setDialect] = useState<SqlDialect>(initial.dialect);
  const [source, setSource] = useState(initial.source);
  const [tab, setTab] = useState<TabId>('diagram');
  const [overrides, setOverrides] = useState<Record<string, SqlCardinality>>({});
  const [zoom, setZoom] = useState(1);
  const [editorOpen, setEditorOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('');
  const [jump, setJump] = useState<CodeEditorJump | null>(null);
  const [format, setFormat] = useState<ImageFormat>('png');
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const workspace = useRef<HTMLElement>(null);
  useScrollLock(full);
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === workspace.current);
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) setFull(false);
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  async function toggleFull() {
    if (document.fullscreenElement === workspace.current) return document.exitFullscreen();
    if (full) return setFull(false);
    try { await workspace.current!.requestFullscreen(); }
    catch { setFull(true); }
  }
  useEffect(() => {
    const node = workspace.current;
    if (!full || !node || document.fullscreenElement || !node.showPopover) return;
    node.popover = 'manual';
    node.showPopover();
    return () => {
      node.hidePopover();
      node.removeAttribute('popover');
    };
  }, [full]);

  const oversized = source.length > MAX_SQL_CHARS;
  const result = useMemo(
    () => (oversized ? warningForSize(dialect) : parseSqlSchema(source, dialect)),
    [dialect, oversized, source],
  );
  const layout = useMemo(() => buildDiagramLayout(result), [result]);
  async function downloadImage() {
    setBusy(true);
    try {
      const blob = await diagramImage(diagramSvg(result, layout, overrides), layout, format);
      downloadService.downloadBlob(blob, `diagrama-relacional.${format}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'No se pudo generar la imagen.');
    } finally { setBusy(false); }
  }
  const editorLines = useMemo(() => source.split(/\r?\n/).length, [source]);

  const diagramLayout = layout;
  const foreignColumns = useMemo(() => {
    const keys = new Set<string>();
    for (const relationship of result.relationships) {
      const table = result.tables.find((entry) => entry.schema === relationship.schema && entry.name === relationship.table);
      if (!table) continue;
      for (const column of relationship.columns) keys.add(`${table.id}:${column.toLowerCase()}`);
    }
    return keys;
  }, [result.relationships, result.tables]);

  const schemaGroups = useMemo(() => {
    const groups = new Map<string, SqlTable[]>();
    for (const table of result.tables) {
      const list = groups.get(table.schema) ?? [];
      list.push(table);
      groups.set(table.schema, list);
    }
    return [...groups.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([schema, tables]) => [
        schema,
        [...tables].sort((left, right) => left.name.localeCompare(right.name)),
      ] as const);
  }, [result.tables]);

  const warnings: SqlWarning[] = result.warnings;
  const tablesById = useMemo(() => new Map(result.tables.map((table) => [table.id, table])), [result.tables]);
  const cardinalityOf = useCallback(
    (relationshipId: string, fallback: SqlCardinality) => overrides[relationshipId] ?? fallback,
    [overrides],
  );
  const cycleCardinality = useCallback((relationshipId: string, current: SqlCardinality) => {
    const index = SQL_CARDINALITIES.indexOf(current);
    const next = SQL_CARDINALITIES[(index + 1) % SQL_CARDINALITIES.length];
    setOverrides((old) => ({ ...old, [relationshipId]: next }));
  }, []);

  useEffect(() => {
    if (oversized) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ dialect, source }));
      } catch {
        // Storage can be disabled; the editor still works in memory.
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [dialect, oversized, source]);

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(''), 3500);
    return () => window.clearTimeout(timer);
  }, [status]);

  function loadSample() {
    const sample = SQL_DIALECT_INFO[dialect].sample;
    if (source.trim() && source !== sample) {
      const confirmed = window.confirm(`¿Sustituir el SQL actual por el ejemplo de ${SQL_DIALECT_INFO[dialect].label}?`);
      if (!confirmed) return;
    }
    setSource(sample);
    setOverrides({});
    setTab('diagram');
    setStatus(`Ejemplo de ${SQL_DIALECT_INFO[dialect].label} cargado.`);
  }

  async function importSql(file: File) {
    try {
      if (file.size > MAX_SQL_CHARS * 4) throw new Error('El archivo es demasiado grande para analizarlo en el navegador.');
      const text = await file.text();
      if (text.length > MAX_SQL_CHARS) throw new Error(`El script supera ${Math.round(MAX_SQL_CHARS / 1000)} mil caracteres.`);
      setSource(text);
      setOverrides({});
      setStatus(`«${file.name}» importado; el DDL se analiza solo en este navegador.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'No se pudo importar el archivo.');
    }
  }

  async function copySummary() {
    const ok = await copyText(buildSummary(result, overrides));
    if (!ok) {
      setStatus('No se pudo copiar automáticamente. Selecciona el SQL o los datos y cópialos manualmente.');
      return;
    }
    setCopied(true);
    setStatus('Resumen del diagrama copiado al portapapeles.');
    window.setTimeout(() => setCopied(false), 2000);
  }

  function exportJson() {
    const payload = {
      dialect: result.dialect,
      stats: result.stats,
      tables: result.tables,
      relationships: result.relationships.map((relationship) => ({
        ...relationship,
        cardinality: cardinalityOf(relationship.id, relationship.cardinality),
      })),
      warnings: result.warnings,
    };
    downloadService.downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      'diagrama-relacional.json',
    );
    setStatus('Diagrama exportado como JSON.');
  }

  const tabs: ViewTab[] = [
    { id: 'diagram', label: 'Diagrama', count: result.tables.length },
    { id: 'schema', label: 'Tablas y columnas', count: result.tables.length },
    { id: 'relations', label: 'Relaciones', count: result.relationships.length },
    { id: 'warnings', label: 'Avisos', count: warnings.length },
  ];

  const hasOverrides = Object.keys(overrides).length > 0;
  const zoomPercent = Math.round(zoom * 100);
  const changeZoom = (delta: number) => setZoom((value) => Math.min(1.6, Math.max(0.5, Math.round((value + delta) * 10) / 10)));

  return (
    <section ref={workspace} className={`min-w-0 space-y-3 text-sm text-slate-200 ${full ? 'fixed inset-0 z-[110] m-0 h-dvh w-full overflow-auto bg-[#090e19] p-3' : ''}`}>
      <div className="flex flex-wrap items-end gap-2">
        <button type="button" className={button.secondary} onClick={toggleFull}>{full ? 'Salir de pantalla completa' : 'Pantalla completa'}</button>
        <select aria-label="Formato de imagen" className={field} value={format} onChange={e => setFormat(e.target.value as ImageFormat)}>
          {Object.keys(formats).map(f => <option key={f} value={f}>{f.toUpperCase()}</option>)}
        </select>
        <button type="button" disabled={busy || !result.tables.length} className={button.primary} onClick={downloadImage}>
          <Download className="h-4 w-4" /> {busy ? 'Generando…' : 'Descargar imagen'}
        </button>
        <label className="text-[11px] text-slate-400">
          Dialecto SQL
          <select
            className={`${field} mt-1 block`}
            value={dialect}
            onChange={(event) => {
              setDialect(event.target.value as SqlDialect);
              setOverrides({});
            }}
            aria-label="Dialecto SQL"
          >
            {SQL_DIALECTS.map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </select>
        </label>
        <button type="button" className={button.primary} onClick={loadSample}>
          <RefreshCw className="h-4 w-4" /> Cargar ejemplo
        </button>
        <label className={`${button.secondary} relative cursor-pointer overflow-hidden focus-within:ring-2`}>
          <Upload className="h-4 w-4" /> Importar .sql
          <input
            type="file"
            accept=".sql,.ddl,text/plain,application/sql"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Importar archivo SQL"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void importSql(file);
            }}
          />
        </label>
        <button type="button" className={button.secondary} onClick={() => void copySummary()}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copiado' : 'Copiar resumen'}
        </button>
        <button type="button" className={button.secondary} onClick={exportJson} disabled={!result.tables.length}>
          <Download className="h-4 w-4" /> Exportar JSON
        </button>
        <button
          type="button"
          className={button.ghost}
          onClick={() => {
            if (source.trim() && !window.confirm('¿Vaciar el editor SQL y el diagrama actual?')) return;
            setSource('');
            setOverrides({});
            setEditorOpen(true);
            setStatus('Editor vacío.');
          }}
        >
          <Trash2 className="h-4 w-4" /> Limpiar
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5 text-slate-300">
          <Database className="h-3.5 w-3.5 text-indigo-300" /> Análisis local de DDL: tu SQL no se ejecuta ni se envía al servidor.
        </span>
        <span>{result.stats.tables} tablas</span>
        <span>{result.stats.columns} columnas</span>
        <span>{result.stats.relationships} relaciones</span>
        <span className={warnings.length ? 'text-amber-200' : 'text-emerald-300'}>{warnings.length} avisos</span>
        <span className="text-slate-500">Esquema por defecto: {SQL_DIALECT_INFO[dialect].defaultSchema}</span>
      </div>

      <details className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs text-slate-400">
        <summary className="cursor-pointer text-slate-300">Cobertura progresiva de {SQL_DIALECT_INFO[dialect].label}</summary>
        <p className="mt-2 leading-relaxed">{SQL_DIALECT_INFO[dialect].coverage}</p>
        <p className="mt-1 leading-relaxed text-slate-500">
          No es un motor SQL: solo interpreta DDL relacional habitual. Las construcciones no admitidas se señalan en la pestaña Avisos.
        </p>
      </details>

      {status && <p role="status" className="break-words rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-100">{status}</p>}

      <div className={`grid min-w-0 grid-cols-1 gap-3 ${editorOpen ? 'xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)]' : ''}`}>
        {editorOpen && (
          <div className="min-w-0 self-start overflow-hidden rounded-xl border border-white/10 bg-slate-950">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2 text-xs">
              <strong className="inline-flex items-center gap-1.5 text-slate-200"><FileCode2 className="h-3.5 w-3.5 text-indigo-300" /> DDL SQL</strong>
              <button type="button" className={button.ghost} onClick={() => setEditorOpen(false)}>Ocultar editor</button>
            </div>
            <div className={`min-h-56 resize-y overflow-hidden ${full ? 'h-[65dvh]' : 'h-[48vh]'}`}>
              <CodeEditor value={source} onChange={setSource} ariaLabel="Código SQL DDL" issues={warnings} jump={jump}/>
            </div>
            {warnings.length > 0 && <button className="w-full break-words p-2 text-left text-xs text-amber-200" onClick={() => setTab('warnings')}>
              {warnings.length} avisos · {warnings[0].message} Ver detalles
            </button>}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-1.5 text-[11px] text-slate-500">
              <span>{editorLines} líneas · {source.length.toLocaleString('es-ES')} / {MAX_SQL_CHARS.toLocaleString('es-ES')} caracteres</span>
              <span>Se analiza automáticamente</span>
            </div>
          </div>
        )}

        <div className="min-w-0 space-y-3">
          {!editorOpen && (
            <button type="button" className={button.secondary} onClick={() => setEditorOpen(true)}>
              <FileCode2 className="h-4 w-4" /> Mostrar editor SQL
            </button>
          )}

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Vistas del diagrama relacional" className="flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-white/[0.02] p-1">
              {tabs.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === entry.id}
                  aria-controls={`sql-panel-${entry.id}`}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${tab === entry.id ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'}`}
                  onClick={() => setTab(entry.id)}
                >
                  {entry.label}
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${entry.id === 'warnings' && entry.count > 0 ? 'bg-amber-400/15 text-amber-200' : 'bg-white/[0.07] text-slate-400'}`}>
                    {entry.count}
                  </span>
                </button>
              ))}
            </div>
            {hasOverrides && (
              <button type="button" className={button.ghost} onClick={() => setOverrides({})}>
                <RefreshCw className="h-3.5 w-3.5" /> Restablecer cardinalidades
              </button>
            )}
          </div>

          {tab === 'diagram' && (
            <div id="sql-panel-diagram" role="tabpanel" aria-label="Diagrama relacional" className="min-w-0 space-y-2">
              {!result.tables.length ? (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#0b0d15]/70 p-6 text-center text-xs leading-relaxed text-slate-400">
                  <Database className="mx-auto mb-2 h-6 w-6 text-slate-500" />
                  <p className="text-sm font-medium text-slate-200">Aún no hay tablas para dibujar</p>
                  <p className="mt-1">Añade sentencias <code>CREATE TABLE</code> con columnas y claves, o pulsa «Cargar ejemplo» para explorar el dialecto seleccionado.</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="mr-auto">Desplázate por el lienzo. Pulsa una etiqueta de cardinalidad para cambiarla.</span>
                    <div className="flex items-center gap-1" role="group" aria-label="Zoom del diagrama">
                      <button type="button" className={button.ghost} onClick={() => changeZoom(-0.1)} disabled={zoom <= 0.5} aria-label="Reducir zoom"><ZoomOut className="h-3.5 w-3.5" /></button>
                      <span className="min-w-12 text-center tabular-nums" aria-live="polite">{zoomPercent} %</span>
                      <button type="button" className={button.ghost} onClick={() => changeZoom(0.1)} disabled={zoom >= 1.6} aria-label="Aumentar zoom"><ZoomIn className="h-3.5 w-3.5" /></button>
                      <button type="button" className={button.ghost} onClick={() => setZoom(1)} title="Restablecer zoom al 100 %">100 %</button>
                    </div>
                  </div>
                  <div className="overflow-auto overscroll-contain rounded-xl border border-white/[0.08] bg-[#070911]" style={{ maxHeight: 'min(72vh, 760px)' }}>
                    <div className="relative overflow-hidden" style={{ width: diagramLayout.width * zoom, height: diagramLayout.height * zoom }}>
                      <div
                        className="absolute left-0 top-0 origin-top-left"
                        style={{ width: diagramLayout.width, height: diagramLayout.height, transform: `scale(${zoom})` }}
                      >
                        <svg
                          className="pointer-events-none absolute inset-0"
                          width={diagramLayout.width}
                          height={diagramLayout.height}
                          viewBox={`0 0 ${diagramLayout.width} ${diagramLayout.height}`}
                          aria-hidden="true"
                        >
                          <defs>
                            <marker id="sql-diagram-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth">
                              <path d="M0,0 L8,4 L0,8 Z" fill="rgba(129,140,248,.8)" />
                            </marker>
                          </defs>
                          {diagramLayout.edges.map((edge) => (
                            <path
                              key={edge.relationshipId}
                              d={edge.path}
                              fill="none"
                              stroke="rgba(129,140,248,.55)"
                              strokeWidth={1.75}
                              markerEnd="url(#sql-diagram-arrow)"
                            />
                          ))}
                        </svg>

                        {result.tables.map((table) => {
                          const position = diagramLayout.tables[table.id];
                          if (!position) return null;
                          return (
                            <article
                              key={table.id}
                              className="absolute overflow-hidden rounded-xl border border-indigo-400/25 bg-[#0d111d] text-slate-200 shadow-lg shadow-black/30"
                              style={{ left: position.x, top: position.y, width: position.width, height: position.height }}
                              title={`${table.schema}.${table.name}`}
                            >
                              <header className="flex h-[42px] items-center gap-2 border-b border-white/[0.07] bg-white/[0.04] px-2.5">
                                <Table2 className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                                <div className="min-w-0">
                                  <p className="truncate text-[9px] uppercase tracking-wide text-slate-500">{table.schema}</p>
                                  <p className="truncate text-xs font-semibold text-slate-100">{table.name}</p>
                                </div>
                              </header>
                              <div>
                                {table.columns.map((column) => {
                                  const foreign = foreignColumns.has(`${table.id}:${column.name.toLowerCase()}`);
                                  const badges = keyBadges(column, foreign);
                                  return (
                                    <div
                                      key={column.name}
                                      className="flex h-6 items-center gap-1.5 border-b border-white/[0.04] px-2 text-[10px] last:border-b-0"
                                      title={`${column.name}: ${column.type} · ${column.nullable ? 'NULL' : 'NOT NULL'}${badges.length ? ` · ${badges.join(' · ')}` : ''}${column.comment ? ` · ${column.comment}` : ''}`}
                                    >
                                      <span className="max-w-[48%] truncate font-mono text-slate-100">
                                        {column.primaryKey && <KeyRound className="mr-0.5 inline h-3 w-3 text-amber-300" />}
                                        {foreign && !column.primaryKey && <Link2 className="mr-0.5 inline h-3 w-3 text-sky-300" />}
                                        {column.name}
                                      </span>
                                      <span className="min-w-0 flex-1 truncate text-right font-mono text-[9px] text-slate-400">{column.type}</span>
                                      {badges.length > 0 && (
                                        <span className="flex shrink-0 gap-0.5">
                                          {badges.slice(0, 3).map((badge) => (
                                            <span
                                              key={badge}
                                              className={`rounded px-1 text-[8px] font-semibold leading-4 ${badge === 'PK' ? 'bg-amber-400/15 text-amber-200' : badge === 'FK' ? 'bg-sky-400/15 text-sky-200' : badge === 'UQ' ? 'bg-emerald-400/15 text-emerald-200' : 'bg-white/[0.07] text-slate-300'}`}
                                            >
                                              {badge}
                                            </span>
                                          ))}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </article>
                          );
                        })}

                        {diagramLayout.edges.map((edge) => {
                          const relationship = result.relationships.find((entry) => entry.id === edge.relationshipId);
                          if (!relationship) return null;
                          const current = cardinalityOf(relationship.id, relationship.cardinality);
                          const referenced = tablesById.get(edge.referencedTableId);
                          const referencing = tablesById.get(edge.referencingTableId);
                          return (
                            <button
                              key={edge.relationshipId}
                              type="button"
                              onClick={() => cycleCardinality(relationship.id, current)}
                              className="absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-indigo-300/40 bg-[#11152a] px-2 py-0.5 text-[10px] font-semibold text-indigo-100 shadow transition-colors hover:bg-indigo-500/30 focus-visible:outline-2 focus-visible:outline-indigo-300"
                              style={{ left: edge.label.x, top: edge.label.y }}
                              title={`${referenced ? `${referenced.schema}.${referenced.name}` : ''} → ${referencing ? `${referencing.schema}.${referencing.name}` : ''}. Pulsa para cambiar la cardinalidad (${cardinalityLabel(current)}).`}
                              aria-label={`Cardinalidad ${cardinalityLabel(current)} de ${referencing?.name ?? 'relación'} hacia ${referenced?.name ?? 'tabla'}; pulsa para cambiar`}
                            >
                              {cardinalityLabel(current)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'schema' && (
            <div id="sql-panel-schema" role="tabpanel" aria-label="Tablas y columnas" className="min-w-0 space-y-3">
              {!result.tables.length ? (
                <div className={panel}>
                  <p className="text-xs text-slate-400">No hay tablas analizadas todavía. Define columnas con <code>CREATE TABLE</code>.</p>
                </div>
              ) : schemaGroups.map(([schema, tables]) => (
                <section key={schema} className="min-w-0 space-y-2" aria-label={`Esquema ${schema}`}>
                  <div className="flex items-center gap-2 px-1">
                    <Database className="h-4 w-4 text-indigo-300" />
                    <h3 className="text-sm font-semibold text-slate-100">Esquema {schema}</h3>
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-400">{tables.length} {tables.length === 1 ? 'tabla' : 'tablas'}</span>
                  </div>
                  <div className="grid min-w-0 grid-cols-1 gap-3">
                    {tables.map((table) => (
                      <article key={table.id} className="min-w-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d0f18]">
                        <header className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-white/[0.06] bg-white/[0.03] px-3 py-2">
                          <h4 className="break-all font-mono text-xs font-semibold text-slate-100">{table.schema}.{table.name}</h4>
                          <span className="text-[10px] text-slate-500">{table.columns.length} columnas</span>
                          {table.comment && <p className="w-full text-[11px] text-slate-400">{table.comment}</p>}
                        </header>

                        <div className="overflow-x-auto">
                          <table className="hidden min-w-[700px] w-full border-collapse text-left text-[11px] md:table">
                            <thead>
                              <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wide text-slate-500">
                                <th scope="col" className="px-3 py-2 font-medium">Columna</th>
                                <th scope="col" className="px-3 py-2 font-medium">Tipo</th>
                                <th scope="col" className="px-3 py-2 font-medium">Nulabilidad</th>
                                <th scope="col" className="px-3 py-2 font-medium">Claves</th>
                                <th scope="col" className="px-3 py-2 font-medium">Por defecto</th>
                                <th scope="col" className="px-3 py-2 font-medium">Comentario</th>
                              </tr>
                            </thead>
                            <tbody>
                              {table.columns.map((column) => {
                                const foreign = foreignColumns.has(`${table.id}:${column.name.toLowerCase()}`);
                                return (
                                  <tr key={column.name} className="border-b border-white/[0.04] last:border-b-0">
                                    <th scope="row" className="whitespace-nowrap px-3 py-2 font-mono font-medium text-slate-100">{column.name}</th>
                                    <td className="px-3 py-2 font-mono text-slate-300">{column.type}</td>
                                    <td className="whitespace-nowrap px-3 py-2 text-slate-400">{column.nullable ? 'NULL' : 'NOT NULL'}</td>
                                    <td className="px-3 py-2"><ColumnBadges column={column} foreign={foreign} /></td>
                                    <td className="px-3 py-2 font-mono text-slate-400">{column.defaultValue ?? '—'}</td>
                                    <td className="px-3 py-2 text-slate-400">{column.comment ?? '—'}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <ul className="divide-y divide-white/[0.05] md:hidden">
                          {table.columns.map((column) => {
                            const foreign = foreignColumns.has(`${table.id}:${column.name.toLowerCase()}`);
                            return (
                              <li key={column.name} className="min-w-0 space-y-1 px-3 py-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="break-all font-mono font-semibold text-slate-100">{column.name}</span>
                                  <ColumnBadges column={column} foreign={foreign} />
                                  <span className={`ml-auto rounded px-1.5 py-0.5 text-[10px] ${column.nullable ? 'bg-white/[0.05] text-slate-400' : 'bg-amber-400/10 text-amber-200'}`}>
                                    {column.nullable ? 'NULL' : 'NOT NULL'}
                                  </span>
                                </div>
                                <p className="break-all font-mono text-slate-300">{column.type}</p>
                                {column.defaultValue && <p className="break-all text-slate-400">Por defecto: <code>{column.defaultValue}</code></p>}
                                {column.comment && <p className="break-words text-slate-400">{column.comment}</p>}
                              </li>
                            );
                          })}
                        </ul>

                        <footer className="space-y-1 border-t border-white/[0.06] px-3 py-2 text-[11px] text-slate-400">
                          <p>
                            <span className="text-slate-500">Clave primaria:</span>{' '}
                            {table.primaryKey.length ? <code>{table.primaryKey.join(', ')}</code> : 'sin PK declarada'}
                            {table.primaryKey.length > 1 && <span className="ml-1 rounded bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-200">PK compuesta</span>}
                          </p>
                          {table.uniqueConstraints.length > 0 && (
                            <p>
                              <span className="text-slate-500">Restricciones únicas:</span>{' '}
                              {table.uniqueConstraints.map((unique) => `${unique.name ? `${unique.name} ` : ''}(${unique.columns.join(', ')})`).join(' · ')}
                            </p>
                          )}
                          {table.indexes.length > 0 && (
                            <p>
                              <span className="text-slate-500">Índices:</span>{' '}
                              {table.indexes.map((index) => `${index.unique ? 'UNIQUE ' : ''}${index.name ? `${index.name} ` : ''}(${index.columns.join(', ')})`).join(' · ')}
                            </p>
                          )}
                        </footer>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {tab === 'relations' && (
            <div id="sql-panel-relations" role="tabpanel" aria-label="Relaciones" className="min-w-0 space-y-3">
              <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] leading-relaxed text-slate-400">
                Cada <code>FOREIGN KEY</code> se muestra del lado referenciado (clave única/PK) al lado que referencia (FK). Por defecto se propone <strong>1:N</strong>; puedes ajustar la cardinalidad aquí o pulsando la etiqueta en el diagrama.
              </p>
              {!result.relationships.length ? (
                <div className={panel}>
                  <p className="text-xs text-slate-400">No se encontraron relaciones. Añade <code>FOREIGN KEY … REFERENCES</code> o una referencia en línea en alguna columna.</p>
                </div>
              ) : result.relationships.map((relationship) => {
                const current = cardinalityOf(relationship.id, relationship.cardinality);
                const edited = relationship.id in overrides;
                return (
                  <article key={relationship.id} className={`${panel} space-y-2`}>
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="break-all rounded-lg border border-indigo-300/20 bg-indigo-500/10 px-2 py-1 font-mono text-[11px] text-indigo-100">
                        {relationship.referencedSchema}.{relationship.referencedTable} ({relationship.referencedColumns.join(', ')})
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
                      <span className="break-all rounded-lg border border-sky-300/20 bg-sky-500/10 px-2 py-1 font-mono text-[11px] text-sky-100">
                        {relationship.schema}.{relationship.table} ({relationship.columns.join(', ')})
                      </span>
                      <span className="ml-auto rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-slate-200" aria-label="Cardinalidad actual">
                        {cardinalityLabel(current)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      {relationship.name && <span>Restricción: <code className="text-slate-300">{relationship.name}</code></span>}
                      <label className="ml-auto flex items-center gap-1.5">
                        Cardinalidad
                        <select
                          className={`${field} min-h-9`}
                          value={current}
                          onChange={(event) => {
                            const next = event.target.value as SqlCardinality;
                            setOverrides((old) => ({ ...old, [relationship.id]: next }));
                          }}
                          aria-label={`Cardinalidad de ${relationship.table} hacia ${relationship.referencedTable}`}
                        >
                          {SQL_CARDINALITIES.map((cardinality) => (
                            <option key={cardinality} value={cardinality}>{cardinalityLabel(cardinality)}</option>
                          ))}
                        </select>
                      </label>
                      {edited && (
                        <button
                          type="button"
                          className={button.ghost}
                          onClick={() => setOverrides((old) => {
                            const next = { ...old };
                            delete next[relationship.id];
                            return next;
                          })}
                        >
                          Restablecer
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'warnings' && (
            <div id="sql-panel-warnings" role="tabpanel" aria-label="Avisos del análisis" className="min-w-0 space-y-2">
              {!warnings.length ? (
                <div className={`${panel} text-xs text-slate-400`}>
                  Sin avisos para este script con el dialecto seleccionado. La cobertura es progresiva: si añades sintaxis avanzada, aquí se indicará qué se ignoró.
                </div>
              ) : warnings.map((warning, index) => (
                <article
                  key={`${warning.code}-${warning.line ?? 0}-${index}`}
                  className={`rounded-xl border px-3 py-2 text-xs ${warning.severity === 'warning' ? 'border-amber-400/25 bg-amber-400/[0.06] text-amber-100' : 'border-sky-400/20 bg-sky-400/[0.05] text-sky-100'}`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-wide opacity-80">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>{warning.severity === 'error' ? 'Error' : warning.severity === 'warning' ? 'Aviso' : 'Información'}</span>
                    {warning.line !== undefined && <button type="button" className="p-2 underline" onClick={() => {
                      setEditorOpen(true);
                      setJump({line: warning.line!, column: warning.column, nonce: Date.now()});
                    }}>Ir a línea {warning.line}{warning.column ? `, columna ${warning.column}` : ''}</button>}
                    <code className="rounded bg-black/25 px-1.5 py-0.5">{warning.code}</code>
                  </div>
                  <p className="mt-1.5 break-words leading-relaxed">{warning.message}</p>
                </article>
              ))}
              <p className="px-1 text-[11px] leading-relaxed text-slate-500">
                El análisis es local y no modifica tu base de datos. Revisa los avisos antes de usar el diagrama como documentación definitiva.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
