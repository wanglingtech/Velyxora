import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  Heading2,
  Italic,
  Link2,
  List,
  Pencil,
  Quote,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ActionBar,
  SegmentedTabs,
  ToolPanel,
  type WorkspaceTab,
} from '../workspace/ToolWorkspace';
import { workspaceButton } from '../workspace/workspaceStyles';
import {
  applyMarkdownEdit,
  getMarkdownStats,
  markdownDownloadName,
  renderMarkdown,
  type MarkdownEditAction,
} from '../../../services/markdownService';
import { toast } from '../../common/toast';
import { copyText as writeClipboard } from '../../../services/clipboard';

const SAMPLE_MARKDOWN = [
  '# Bienvenido a VELYXORA',
  '',
  'Este es un conversor **Markdown** de alto rendimiento.',
  '',
  '### Características:',
  '- Procesamiento 100% *cliente-side*',
  '- Soporte para `código inline`',
  '- Compatible con [enlaces](https://velyxora.app)',
  '',
  '> La privacidad y la velocidad son la prioridad absoluta.',
].join('\n');

const MAX_MARKDOWN_BYTES = 2 * 1024 * 1024;

type MobileTab = 'editor' | 'output';
type OutputTab = 'preview' | 'html';

const mobileTabs: WorkspaceTab<MobileTab>[] = [
  { id: 'editor', label: 'Editor', icon: <Pencil className="h-3.5 w-3.5" /> },
  { id: 'output', label: 'Resultado', icon: <Eye className="h-3.5 w-3.5" /> },
];

const outputTabs: WorkspaceTab<OutputTab>[] = [
  { id: 'preview', label: 'Vista previa', icon: <Eye className="h-3.5 w-3.5" /> },
  { id: 'html', label: 'HTML', icon: <FileCode2 className="h-3.5 w-3.5" /> },
];

const FORMAT_ACTIONS: Array<{
  action: MarkdownEditAction;
  label: string;
  title: string;
  icon: React.ReactNode;
}> = [
  { action: 'heading', label: 'Encabezado', title: 'Encabezado (##)', icon: <Heading2 className="h-4 w-4" /> },
  { action: 'bold', label: 'Negrita', title: 'Negrita (Ctrl+B)', icon: <Bold className="h-4 w-4" /> },
  { action: 'italic', label: 'Cursiva', title: 'Cursiva (Ctrl+I)', icon: <Italic className="h-4 w-4" /> },
  { action: 'inline-code', label: 'Código', title: 'Código inline', icon: <Code2 className="h-4 w-4" /> },
  { action: 'link', label: 'Enlace', title: 'Insertar enlace', icon: <Link2 className="h-4 w-4" /> },
  { action: 'bullet-list', label: 'Lista', title: 'Lista con viñetas', icon: <List className="h-4 w-4" /> },
  { action: 'quote', label: 'Cita', title: 'Cita', icon: <Quote className="h-4 w-4" /> },
];

/**
 * Markdown → HTML workspace. Desktop shows a split editor/preview; mobile uses
 * two tabs so the editor and its actions never overflow at 360 px. Raw HTML is
 * escaped by the converter and the preview is sanitized before rendering.
 */
export const MarkdownWorkspace: React.FC = () => {
  const [markdown, setMarkdown] = useState(SAMPLE_MARKDOWN);
  const [mobileTab, setMobileTab] = useState<MobileTab>('editor');
  const [outputTab, setOutputTab] = useState<OutputTab>('preview');
  const [sourceName, setSourceName] = useState<string | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);

  const html = useMemo(() => renderMarkdown(markdown), [markdown]);
  const stats = useMemo(() => getMarkdownStats(markdown), [markdown]);

  useEffect(() => {
    if (!pendingSelection.current) return;
    const selection = pendingSelection.current;
    pendingSelection.current = null;
    const element = textareaRef.current;
    if (!element) return;
    element.focus();
    element.setSelectionRange(selection.start, selection.end);
  }, [markdown]);

  const applyAction = useCallback(
    (action: MarkdownEditAction) => {
      const element = textareaRef.current;
      const start = element?.selectionStart ?? markdown.length;
      const end = element?.selectionEnd ?? markdown.length;
      const result = applyMarkdownEdit(markdown, start, end, action);
      pendingSelection.current = {
        start: result.selectionStart,
        end: result.selectionEnd,
      };
      setMarkdown(result.value);
      setMobileTab('editor');
    },
    [markdown],
  );

  const loadFile = useCallback(async (file: File) => {
    const name = file.name.toLowerCase();
    const looksLikeText =
      /\.(md|markdown|txt)$/.test(name) || file.type === 'text/markdown' || file.type === 'text/plain';

    if (!looksLikeText) {
      toast.error('Formato no compatible', 'Selecciona un archivo .md, .markdown o .txt.');
      return;
    }
    if (file.size > MAX_MARKDOWN_BYTES) {
      toast.error('Archivo demasiado grande', 'El límite para importar Markdown es de 2 MB.');
      return;
    }

    try {
      const text = await file.text();
      setMarkdown(text.replace(/^\uFEFF/, ''));
      setSourceName(file.name);
      setOutputTab('preview');
      setMobileTab('editor');
      toast.success('Markdown importado', file.name);
    } catch {
      toast.error('No se pudo leer el archivo', 'El navegador no pudo acceder a su contenido.');
    }
  }, []);

  const copyHtml = async () => {
    try {
      await writeClipboard(html);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.success('HTML copiado al portapapeles');
    } catch {
      toast.error('No se pudo copiar el HTML');
    }
  };

  const downloadHtml = () => {
    const filename = markdownDownloadName(sourceName);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success('HTML descargado', filename);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    setIsDragging(false);
  };

  return (
    <div
      className="relative min-w-0"
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center rounded-2xl border-2 border-dashed border-indigo-400 bg-[#08090D]/90 p-4 text-center">
          <div>
            <Upload className="mx-auto h-8 w-8 text-indigo-300" />
            <p className="mt-2 text-sm font-semibold text-white">Suelta tu archivo .md aquí</p>
            <p className="mt-1 text-xs text-slate-400">Se abre en el editor y nunca sale de tu navegador.</p>
          </div>
        </div>
      )}

      <SegmentedTabs<MobileTab>
        className="mb-3 lg:hidden"
        tabs={mobileTabs}
        active={mobileTab}
        onChange={setMobileTab}
        ariaLabel="Editor o resultado"
      />

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <ToolPanel
          title="Editor Markdown"
          description={sourceName ? `Archivo: ${sourceName}` : 'Escribe, pega o arrastra un archivo .md'}
          className={mobileTab === 'editor' ? '' : 'hidden lg:block'}
          actions={
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={workspaceButton.secondary}
              >
                <Upload className="h-4 w-4" />
                Importar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarkdown(SAMPLE_MARKDOWN);
                  setSourceName(undefined);
                }}
                className={workspaceButton.ghost}
                title="Cargar ejemplo"
                aria-label="Cargar ejemplo"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarkdown('');
                  setSourceName(undefined);
                  setMobileTab('editor');
                }}
                className={workspaceButton.ghost}
                title="Limpiar editor"
                aria-label="Limpiar editor"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          }
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void loadFile(file);
              event.target.value = '';
            }}
          />

          <div className="sticky top-16 z-10 -mx-1 rounded-xl border border-white/[0.06] bg-[#0d1016]/95 p-1.5 backdrop-blur">
            <ActionBar>
              {FORMAT_ACTIONS.map((item) => (
                <button
                  key={item.action}
                  type="button"
                  onClick={() => applyAction(item.action)}
                  className={`${workspaceButton.ghost} min-w-10`}
                  title={item.title}
                  aria-label={item.label}
                >
                  {item.icon}
                </button>
              ))}
            </ActionBar>
          </div>

          <textarea
            ref={textareaRef}
            value={markdown}
            onChange={(event) => setMarkdown(event.target.value)}
            onKeyDown={(event) => {
              const modifier = event.ctrlKey || event.metaKey;
              if (!modifier || event.altKey) return;
              const key = event.key.toLowerCase();
              const action =
                key === 'b' ? 'bold' : key === 'i' ? 'italic' : key === 'k' ? 'link' : null;
              if (!action) return;
              event.preventDefault();
              applyAction(action);
            }}
            aria-label="Editor Markdown"
            placeholder="# Escribe Markdown aquí…"
            spellCheck
            className="mt-3 min-h-[320px] w-full resize-y rounded-xl border border-white/[0.08] bg-[#08090D] p-3.5 font-mono text-xs leading-relaxed text-slate-200 focus:border-indigo-500 focus:outline-none lg:min-h-[420px]"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {stats.words} palabras · {stats.characters} caracteres · {stats.lines} líneas
            </span>
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3 w-3" />
              Procesamiento local
            </span>
          </div>
        </ToolPanel>

        <ToolPanel
          title="Resultado"
          description="El HTML conserva el texto original y escapa cualquier etiqueta escrita por el usuario."
          className={mobileTab === 'output' ? '' : 'hidden lg:block'}
          actions={
            <>
              <button type="button" onClick={copyHtml} className={workspaceButton.secondary}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copiado' : 'Copiar HTML'}
              </button>
              <button type="button" onClick={downloadHtml} className={workspaceButton.primary}>
                <Download className="h-4 w-4" />
                Descargar .html
              </button>
            </>
          }
        >
          <SegmentedTabs<OutputTab>
            tabs={outputTabs}
            active={outputTab}
            onChange={setOutputTab}
            ariaLabel="Vista previa o código HTML"
          />

          {outputTab === 'preview' ? (
            <div
              className="md-preview mt-3 min-h-[320px] max-h-[560px] w-full overflow-auto rounded-xl border border-white/[0.08] bg-[#08090D] p-4 text-sm lg:min-h-[420px]"
              // markdownToHtml escapes raw HTML and renderMarkdown sanitizes the result.
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <pre className="mt-3 min-h-[320px] max-h-[560px] w-full overflow-auto rounded-xl border border-white/[0.08] bg-[#08090D] p-4 font-mono text-xs leading-relaxed text-indigo-200 lg:min-h-[420px]">
              <code>{html}</code>
            </pre>
          )}

          <p className="mt-2 text-[11px] text-slate-500">
            {html.length.toLocaleString('es')} caracteres HTML · enlaces externos con{' '}
            <code className="text-slate-400">rel=&quot;noopener noreferrer&quot;</code>
          </p>
        </ToolPanel>
      </div>
    </div>
  );
};
