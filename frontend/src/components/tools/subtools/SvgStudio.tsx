import { CodeEditor, type CodeEditorJump } from '../../common/CodeEditor';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileCode2, Upload, PenTool, Eye, Code2 } from 'lucide-react';
import './svgStudio.css';
import { copyText } from '../../../services/clipboard';
import { downloadService } from '../../../services/downloadService';
import { formatFileSize } from '../../../services/detectionService';
import {
  clampZoom,
  detectSvgRisks,
  measureSvg,
  pngDimensions,
  prepareSvgForPreview,
  renderSvgPng,
  SVG_DRAFT_KEY,
  SVG_EXAMPLES,
  SVG_LIMIT_BYTES,
  SVG_MAX_ZOOM,
  SVG_MIN_ZOOM,
  SVG_ZOOM_STEP,
  validateSvg,
} from '../../../services/svgStudio';
import { workspaceButton as button } from '../workspace/workspaceStyles';

const field = 'min-h-10 min-w-0 rounded-lg border border-white/10 bg-slate-900 px-2 text-xs text-white';
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Operación no disponible.';

type LogLine = { level: string; text: string };
type PreviewRun = { id: number; svg: string; allowScripts: boolean; allowExternal: boolean };
type Background = 'checker' | 'dark' | 'light';

const BACKGROUNDS: Record<Background, React.CSSProperties> = {
  checker: {
    backgroundColor: '#0b0e17',
    backgroundImage:
      'linear-gradient(45deg, rgba(255,255,255,.08) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.08) 75%), linear-gradient(45deg, rgba(255,255,255,.08) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.08) 75%)',
    backgroundSize: '20px 20px',
    backgroundPosition: '0 0, 10px 10px',
  },
  dark: { backgroundColor: '#070a12' },
  light: { backgroundColor: '#e2e8f0' },
};

function readDraft(): string {
  try {
    const stored = localStorage.getItem(SVG_DRAFT_KEY);
    if (stored && stored.length > 0) return stored;
  } catch { /* storage unavailable */ }
  return SVG_EXAMPLES[0].code;
}

function Preview({ run, zoom, append }: { run: PreviewRun; zoom: number; append: (line: LogLine) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const portRef = useRef<MessagePort | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const appendRef = useRef(append);
  appendRef.current = append;
  const [frameError, setFrameError] = useState('');
  useEffect(() => {
    const nonce = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    let port: MessagePort | undefined;
    function connect(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== 'null'
          || event.data?.svgStudio !== nonce || !event.ports[0]) return;
      window.removeEventListener('message', connect);
      port = event.ports[0];
      portRef.current = port;
      port.onmessage = ({ data }) => {
        if (data?.type === 'log' && typeof data.text === 'string' && typeof data.level === 'string') {
          appendRef.current({ level: data.level.slice(0, 8), text: data.text.slice(0, 2000) });
        } else if (data?.type === 'error' && typeof data.message === 'string') {
          setFrameError(data.message);
          appendRef.current({ level: 'error', text: data.message });
        } else if (data?.type === 'rendered') {
          setFrameError('');
        }
      };
      port.postMessage({
        type: 'render',
        svg: run.svg,
        allowScripts: run.allowScripts,
        allowExternal: run.allowExternal,
        zoom: zoomRef.current,
      });
    }
    window.addEventListener('message', connect);
    frame.current!.src = `/svg-studio/frame.html#${nonce}`;
    return () => {
      window.removeEventListener('message', connect);
      port?.close();
      portRef.current = null;
    };
  }, [run]);
  useEffect(() => {
    portRef.current?.postMessage({ type: 'zoom', zoom });
  }, [zoom]);
  return (
    <div className="relative h-full w-full">
      <iframe
        ref={frame}
        title="Vista previa SVG aislada"
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="h-full w-full border-0 bg-transparent"
      />
      {frameError && (
        <p role="alert" className="absolute inset-x-3 top-3 rounded-lg border border-rose-500/30 bg-rose-950/90 p-3 text-xs text-rose-200">
          {frameError}
        </p>
      )}
    </div>
  );
}

export default function SvgStudio() {
  const [source, setSource] = useState<string>(readDraft);
  const [zoom, setZoom] = useState(1);
  const [background, setBackground] = useState<Background>('checker');
  const [allowScripts, setAllowScripts] = useState(false);
  const [allowExternal, setAllowExternal] = useState(false);
  const [layout, setLayout] = useState<'split' | 'code' | 'preview'>('split');
  const [mobilePreview, setMobilePreview] = useState(false);
  const [auto, setAuto] = useState(true);
  const [run, setRun] = useState<PreviewRun | null>(null);
  const [lines, setLines] = useState<LogLine[]>([]);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pngScale, setPngScale] = useState(2);
  const sequence = useRef(0);

  const validation = useMemo(() => validateSvg(source), [source]);
  const [jump, setJump] = useState<CodeEditorJump | null>(null);
  const issues = useMemo(() => validation.errors.map(e => ({...e, severity: 'error' as const})), [validation]);
  const risks = useMemo(() => detectSvgRisks(source), [source]);
  const dimensions = useMemo(() => measureSvg(source), [source]);
  const size = validation.bytes;
  const append = useCallback((line: LogLine) => setLines((old) => [...old.slice(-79), line]), []);

  useEffect(() => {
    const persist = () => {
      try {
        if (size > SVG_LIMIT_BYTES) {
          setSaved('Sin guardar: el SVG supera 1 MiB.');
          return;
        }
        localStorage.setItem(SVG_DRAFT_KEY, source);
        setSaved('Borrador guardado en este navegador');
      } catch {
        setSaved('No se pudo guardar el borrador local.');
      }
    };
    const timer = window.setTimeout(persist, 450);
    window.addEventListener('pagehide', persist);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', persist);
    };
  }, [size, source]);

  const execute = useCallback(() => {
    if (!validation.valid) {
      setMessage('Corrige los errores XML antes de actualizar la vista previa.');
      return;
    }
    if (size > SVG_LIMIT_BYTES) {
      setMessage('Reduce el SVG a 1 MiB para previsualizar.');
      return;
    }
    try {
      const prepared = prepareSvgForPreview(source, { allowScripts, allowExternal });
      setLines([]);
      setMessage('');
      setRun({ id: ++sequence.current, svg: prepared, allowScripts, allowExternal });
    } catch (error) {
      setMessage(errorText(error));
    }
  }, [allowExternal, allowScripts, size, source, validation.valid]);

  useEffect(() => {
    if (!auto) return;
    if (!validation.valid) {
      setRun(null);
      return;
    }
    const timer = window.setTimeout(execute, 450);
    return () => window.clearTimeout(timer);
  }, [auto, execute, validation.valid]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!event.ctrlKey && !event.metaKey) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        execute();
        if (layout === 'code') setLayout('split');
      }
    }
    window.addEventListener('keydown', shortcut, true);
    return () => window.removeEventListener('keydown', shortcut, true);
  }, [execute, layout]);

  const changeZoom = (delta: number) => setZoom((value) => clampZoom(value + delta));

  async function copySvg() {
    const ok = await copyText(source);
    if (!ok) {
      setMessage('No se pudo copiar automáticamente. Selecciona el código y cópialo manualmente.');
      return;
    }
    setCopied(true);
    setMessage('SVG copiado al portapapeles.');
    window.setTimeout(() => setCopied(false), 2000);
  }

  function downloadSvg() {
    if (!validation.valid) {
      setMessage('Corrige los errores XML antes de exportar.');
      return;
    }
    downloadService.downloadBlob(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }), 'diseno.svg');
    setMessage('SVG descargado.');
  }

  async function downloadPng() {
    if (!validation.valid || busy) return;
    setBusy(true);
    setMessage('Rasterizando PNG…');
    try {
      const dims = measureSvg(source);
      const output = pngDimensions(dims.width, dims.height, pngScale);
      const blob = await renderSvgPng(source, pngScale, { allowExternal });
      downloadService.downloadBlob(blob, 'diseno.png');
      setMessage(`PNG descargado (${formatFileSize(blob.size)}, ${output.width} × ${output.height} px).`);
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function importFile(file: File) {
    try {
      if (file.size > SVG_LIMIT_BYTES) throw new Error('El archivo supera el límite de 1 MiB.');
      const text = await file.text();
      setSource(text);
      setRun(null);
      setLines([]);
      setMobilePreview(false);
      setMessage(`«${file.name}» importado. Revisa la validación y la vista previa.`);
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  const height = 'clamp(220px, 62dvh, 840px)';
  const onlyPreview = layout === 'preview';
  const onlyCode = layout === 'code';
  return (
    <section className="svg-workbench min-w-0 space-y-3 text-sm text-slate-200">
      <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-indigo-300/20 bg-gradient-to-r from-indigo-500/20 to-cyan-500/5 p-3 sm:p-5">
        <PenTool className="size-10 rounded-xl bg-indigo-400/15 p-2 text-indigo-200" aria-hidden/>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-white">Estudio vectorial</h3>
          <p className="text-xs text-slate-300">{source.split('\n').length} líneas · {formatFileSize(size)}</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs ${validation.valid ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200' : 'border-amber-400/20 text-amber-200'}`}>
          {validation.valid ? 'SVG válido' : 'Revisar XML'}
        </span>
      </header>
      <div className="svg-actions rounded-2xl border border-white/10 bg-slate-950/50 p-2">
        <button type="button" className={button.primary} onClick={() => { execute(); if (validation.valid) { if (layout === 'code') setLayout('split'); setMobilePreview(true); } }}>
          <FileCode2 className="h-4 w-4" /> Actualizar vista
        </button>
        <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs">
          <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} className="accent-indigo-500" />
          Automático
        </label>
        <button type="button" className={button.ghost} onClick={() => void copySvg()} aria-label="Copiar código SVG">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copiado' : 'Copiar SVG'}
        </button>
        <button type="button" className={button.secondary} onClick={downloadSvg} disabled={!validation.valid}>
          <Download className="h-4 w-4" /> Exportar SVG
        </button>
        <label className={`${button.ghost} cursor-pointer`}>
          PNG ×
          <select value={pngScale} onChange={(event) => setPngScale(Number(event.target.value))} className={field} aria-label="Escala de exportación PNG">
            {[1, 2, 4].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <button type="button" className={button.secondary} onClick={() => void downloadPng()} disabled={!validation.valid || busy}>
          <Download className="h-4 w-4" /> {busy ? 'Generando…' : 'Exportar PNG'}
        </button>
        <label className={`${button.secondary} relative cursor-pointer overflow-hidden focus-within:ring-2`}>
          <Upload className="h-4 w-4" /> Importar SVG
          <input
            type="file"
            accept=".svg,image/svg+xml"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Importar archivo SVG"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void importFile(file);
            }}
          />
        </label>
        <select
          className={field}
          value=""
          aria-label="Cargar ejemplo de SVG"
          onChange={(event) => {
            const example = SVG_EXAMPLES[Number(event.target.value)];
            if (!example) return;
            if (!SVG_EXAMPLES.some((item) => item.code === source)
                && !confirm('¿Sustituir el SVG actual por el ejemplo seleccionado?')) return;
            setSource(example.code);
            setRun(null);
            setLines([]);
            setMessage(`Ejemplo «${example.name}» cargado.`);
          }}
        >
          <option value="" disabled>Ejemplos…</option>
          {SVG_EXAMPLES.map((example, index) => <option key={example.name} value={index}>{example.name}</option>)}
        </select>
        <select
          className={field}
          aria-label="Distribución del editor"
          value={layout}
          onChange={(event) => setLayout(event.target.value as typeof layout)}
        >
          <option value="split">Editor + vista</option>
          <option value="code">Solo código</option>
          <option value="preview">Solo vista previa</option>
        </select>
      </div>

      {!validation.valid ? (
        <div role="alert" className="rounded-xl border border-rose-500/25 bg-rose-500/[0.07] p-3 text-xs text-rose-200">
          <p className="font-semibold text-rose-100">Errores de validación XML</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {validation.errors.map((error, index) => (
              <li key={index}><button className="break-all text-left underline" onClick={() => {
                setLayout('split');
                setMobilePreview(false);
                setJump({line: error.line ?? 1, column: error.column, nonce: Date.now()});
              }}>{error.line ? `Línea ${error.line}, columna ${error.column ?? 1}: ` : ''}{error.message}</button></li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs text-slate-400">
          <span className="text-emerald-300">XML válido</span>
          <span>{dimensions.width} × {dimensions.height} unidades</span>
          <span>{validation.elements} elementos</span>
          <span>{formatFileSize(size)}</span>
        </div>
      )}

      {(risks.total > 0 || allowScripts || allowExternal) && (
        <div className="space-y-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-3 text-xs text-amber-100/90">
          <p>
            {risks.total > 0
              ? `El SVG contiene ${risks.scripts} script(s), ${risks.events} evento(s) en línea y ${risks.external} recurso(s) externo(s).`
              : 'Controles de seguridad de la vista previa.'}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3">
              <input type="checkbox" checked={allowScripts} onChange={(event) => setAllowScripts(event.target.checked)} className="accent-amber-400" />
              Permitir scripts en la vista previa aislada
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3">
              <input type="checkbox" checked={allowExternal} onChange={(event) => setAllowExternal(event.target.checked)} className="accent-amber-400" />
              Permitir recursos externos (HTTPS)
            </label>
          </div>
          <p className="leading-relaxed text-slate-300">
            Desactivados por defecto: se eliminan scripts, atributos <code>on*</code>, URLs <code>javascript:</code> y referencias externas antes de renderizar.
            La vista se ejecuta en un iframe sandbox de origen opaco; la exportación PNG nunca ejecuta scripts.
          </p>
        </div>
      )}

      {layout === 'split' && (
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/30 p-1 lg:hidden">
          <button type="button" aria-pressed={!mobilePreview} className={mobilePreview ? button.ghost : button.primary} onClick={() => setMobilePreview(false)}><Code2 size={16}/>Código SVG</button>
          <button type="button" aria-pressed={mobilePreview} className={mobilePreview ? button.primary : button.ghost} onClick={() => setMobilePreview(true)}><Eye size={16}/>Vista previa</button>
        </div>
      )}

      <div className={`grid min-w-0 grid-cols-1 gap-2 ${layout === 'split' ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}`}>
        <div className={`min-w-0 overflow-hidden rounded-xl border border-white/10 bg-slate-950 ${onlyPreview ? 'hidden' : layout === 'split' && mobilePreview ? 'hidden lg:block' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2 text-xs">
            <strong className="text-slate-200">Código SVG</strong>
            <kbd className="hidden rounded border border-white/10 px-2 py-1 text-slate-400 sm:inline">Ctrl / ⌘ + Enter</kbd>
          </div>
          <div style={{ height }}><CodeEditor language="html" ariaLabel="Código SVG" value={source} onChange={setSource} issues={issues} jump={jump}/></div>
        </div>
        <div className={`min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-950 ${onlyCode ? 'hidden' : layout === 'split' && !mobilePreview ? 'hidden lg:flex' : 'flex'}`}>
          <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] px-3 py-1.5 text-xs">
            <strong className="mr-auto text-slate-200">Vista previa aislada</strong>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black/30" role="group" aria-label="Zoom de la vista previa">
              <button type="button" className={button.ghost} onClick={() => changeZoom(-SVG_ZOOM_STEP)} disabled={zoom <= SVG_MIN_ZOOM} aria-label="Reducir zoom">−</button>
              <span className="min-w-12 text-center tabular-nums" aria-live="polite">{Math.round(zoom * 100)} %</span>
              <button type="button" className={button.ghost} onClick={() => changeZoom(SVG_ZOOM_STEP)} disabled={zoom >= SVG_MAX_ZOOM} aria-label="Aumentar zoom">+</button>
              <button type="button" className={button.ghost} onClick={() => setZoom(1)} title="Restablecer zoom al 100 %">100 %</button>
            </div>
            <label className="flex items-center gap-1 text-slate-400">
              Fondo
              <select className={field} value={background} onChange={(event) => setBackground(event.target.value as Background)} aria-label="Fondo de la vista previa">
                <option value="checker">Cuadrícula</option>
                <option value="dark">Oscuro</option>
                <option value="light">Claro</option>
              </select>
            </label>
          </div>
          <div style={{ height }} className="flex min-h-0 min-w-0 flex-col">
            <div className="min-h-0 min-w-0 flex-1" style={BACKGROUNDS[background]}>
              {run ? (
                <Preview key={run.id} run={run} zoom={zoom} append={append} />
              ) : (
                <p className="p-5 text-xs leading-relaxed text-slate-400">
                  Corrige el XML para ver la vista previa. La vista usa un iframe aislado sin acceso al origen de VELYXORA.
                </p>
              )}
            </div>
            {lines.length > 0 && (
              <div className="max-h-28 shrink-0 overflow-auto border-t border-white/10 px-3 py-2 font-mono text-[11px]">
                <div className="mb-1 flex items-center justify-between text-slate-400">
                  <span>Mensajes de la vista previa ({lines.length})</span>
                  <button type="button" className={button.ghost} onClick={() => setLines([])}>Limpiar</button>
                </div>
                {lines.map((line, index) => (
                  <p key={index} className={line.level === 'error' ? 'text-rose-300' : line.level === 'warn' ? 'text-amber-300' : 'text-teal-200'}>
                    {line.level} › {line.text}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-400">
        <span role="status">{saved}</span>
        <span className={size >= SVG_LIMIT_BYTES * 0.8 ? 'text-amber-300' : ''}>
          Código: {Math.ceil(size / 1024)} / 1024 KiB
        </span>
      </div>
      {message && <p className="break-words text-xs text-amber-200" role="status">{message}</p>}
      <p className="text-xs leading-relaxed text-slate-400">
        El borrador se guarda solo en este navegador. La vista previa aislada se sanea según los controles superiores;
        la exportación SVG descarga el código actual y la exportación PNG rasteriza con transparencia sin ejecutar scripts.
        El SVG no se sube a ningún servidor.
      </p>
    </section>
  );
}
