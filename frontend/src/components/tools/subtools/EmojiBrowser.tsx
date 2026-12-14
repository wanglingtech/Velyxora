import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Heart,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEscapeToClose, useFocusTrap, useScrollLock } from '../../../hooks/useModalBehavior';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton } from '../workspace/workspaceStyles';
import { toast } from '../../common/toast';
import {
  EMOJI_FAVORITES_KEY,
  EMOJI_FALLBACK_KEY,
  EMOJI_GROUPS,
  EMOJI_RECENTS_KEY,
  EMOJI_SKIN_TONES,
  copyEmojiText,
  emojiCodepoints,
  filterEmojis,
  groupLabel,
  loadEmojiDataset,
  loadEnglishEmojiIndex,
  normalizeEmojiSearch,
  openMojiUrl,
  readEmojiBoolean,
  readEmojiList,
  readEmojiSkinTone,
  renderEmojiPng,
  resolveEmojiVariant,
  wantsEnglishIndex,
  writeEmojiBoolean,
  writeEmojiList,
  writeEmojiSkinTone,
  type EmojiEntry,
  type EmojiScope,
} from '../../../services/emojiService';

const PAGE_SIZE = 300;

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function scopeKey(scope: EmojiScope): string {
  return String(scope);
}

interface EmojiTileProps {
  entry: EmojiEntry;
  emoji: string;
  hexcode: string;
  favorite: boolean;
  fallback: boolean;
  imageFailed: boolean;
  onUse: (entry: EmojiEntry) => void;
  onFavorite: (hexcode: string) => void;
  onImageError: (hexcode: string) => void;
}

const EmojiTile: React.FC<EmojiTileProps> = ({
  entry,
  emoji,
  hexcode,
  favorite,
  fallback,
  imageFailed,
  onUse,
  onFavorite,
  onImageError,
}) => (
  <div className="emoji-cell relative min-w-0">
    <button
      type="button"
      onClick={() => onUse(entry)}
      aria-label={`Copiar ${entry.label}`}
      title={`${emoji} ${entry.label}`}
      className="grid min-h-16 w-full place-items-center overflow-hidden rounded-xl border border-white/[0.06] bg-[#0d1016] pt-5 text-2xl transition-colors hover:border-indigo-500/50 hover:bg-[#161922] focus-visible:outline-2 focus-visible:outline-indigo-400"
    >
      {fallback && !imageFailed ? (
        <img
          src={openMojiUrl(hexcode)}
          alt=""
          width={32}
          height={32}
          loading="lazy"
          draggable={false}
          className="h-8 w-8 object-contain"
          onError={() => onImageError(hexcode)}
        />
      ) : (
        <span aria-hidden="true">{emoji}</span>
      )}
    </button>
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onFavorite(entry.hexcode);
      }}
      aria-label={favorite ? `Quitar ${entry.label} de favoritos` : `Guardar ${entry.label} en favoritos`}
      aria-pressed={favorite}
      className="absolute right-0.5 top-0.5 grid h-6 w-6 place-items-center rounded-full border border-white/[0.06] bg-[#101218]/90 text-slate-500 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-indigo-400"
    >
      <Heart className={`h-3 w-3 ${favorite ? 'fill-rose-400 text-rose-400' : ''}`} />
    </button>
  </div>
);

interface DetailDialogProps {
  entry: EmojiEntry;
  tone: number;
  fallback: boolean;
  favorite: boolean;
  downloading: boolean;
  onClose: () => void;
  onToneChange: (tone: number) => void;
  onFavorite: (hexcode: string) => void;
  onDownload: () => void;
  onUsed: (entry: EmojiEntry) => void;
}

const EmojiDetailDialog: React.FC<DetailDialogProps> = ({
  entry,
  tone,
  fallback,
  favorite,
  downloading,
  onClose,
  onToneChange,
  onFavorite,
  onDownload,
  onUsed,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const variant = resolveEmojiVariant(entry, tone);

  useScrollLock(true);
  useEscapeToClose(true, onClose);
  useFocusTrap(dialogRef, true, closeRef);

  const copy = async () => {
    try {
      await copyEmojiText(variant.emoji);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      onUsed(entry);
      toast.success(`${variant.emoji} copiado al portapapeles`);
    } catch {
      toast.error('No se pudo copiar el emoji');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="emoji-detail-title"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-[#101218] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 id="emoji-detail-title" className="text-sm font-semibold text-white">
            Detalle del emoji
          </h3>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-4">
          <div className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl border border-white/[0.08] bg-[#08090D] text-6xl">
            {fallback && !imageFailed ? (
              <img
                src={openMojiUrl(variant.hexcode)}
                alt={entry.label}
                width={72}
                height={72}
                className="h-16 w-16 object-contain"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <span aria-hidden="true">{variant.emoji}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">{entry.label}</p>
            <p className="mt-1 break-all font-mono text-[11px] text-slate-400">
              {emojiCodepoints(variant.hexcode)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {groupLabel(entry.group)}
              {entry.skins.length > 0 ? ` · ${entry.skins.length} tonos de piel` : ' · sin tonos de piel'}
            </p>
          </div>
        </div>

        {entry.skins.length > 0 && (
          <div className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tono de piel
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {EMOJI_SKIN_TONES.map((item) => (
                <button
                  key={item.tone}
                  type="button"
                  onClick={() => onToneChange(item.tone)}
                  aria-pressed={tone === item.tone}
                  aria-label={`Tono ${item.label}`}
                  title={item.label}
                  className={`grid min-h-10 min-w-10 place-items-center rounded-lg border text-xl transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                    tone === item.tone
                      ? 'border-indigo-500 bg-indigo-600/20'
                      : 'border-white/[0.06] bg-[#08090D] hover:border-white/20'
                  }`}
                >
                  {item.swatch}
                </button>
              ))}
            </div>
          </div>
        )}

        {entry.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {entry.tags.slice(0, 8).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/[0.06] bg-[#08090D] px-2 py-0.5 text-[11px] text-slate-400"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => void copy()} className={workspaceButton.primary}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copiado' : 'Copiar emoji'}
          </button>
          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            className={`${workspaceButton.secondary} disabled:opacity-50`}
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {downloading ? 'Generando…' : 'Descargar PNG'}
          </button>
          <button
            type="button"
            onClick={() => onFavorite(entry.hexcode)}
            aria-pressed={favorite}
            className={workspaceButton.secondary}
          >
            <Heart className={`h-4 w-4 ${favorite ? 'fill-rose-400 text-rose-400' : ''}`} />
            {favorite ? 'En favoritos' : 'Favorito'}
          </button>
        </div>

        <p className="mt-4 text-[11px] text-slate-500">
          El PNG se genera en tu dispositivo.
          {fallback ? ' La imagen de OpenMoji se solicita a jsDelivr.' : ''}
        </p>
      </div>
    </div>
  );
};

/**
 * Full Unicode emoji browser. The dataset is lazy-loaded, search includes
 * Spanish and English labels/tags. Preferences persist locally.
 */
export const EmojiBrowser: React.FC = () => {
  const [entries, setEntries] = useState<EmojiEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<EmojiScope>('all');
  const [favorites, setFavorites] = useState<string[]>(() => readEmojiList(EMOJI_FAVORITES_KEY, 120));
  const [recents, setRecents] = useState<string[]>(() => readEmojiList(EMOJI_RECENTS_KEY, 24));
  const [skinTone, setSkinTone] = useState<number>(() => readEmojiSkinTone());
  const [fallback, setFallback] = useState<boolean>(() => readEmojiBoolean(EMOJI_FALLBACK_KEY));
  const [englishIndex, setEnglishIndex] = useState<Record<string, string> | undefined>();
  const [englishLoading, setEnglishLoading] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selectedHex, setSelectedHex] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [failedFallbacks, setFailedFallbacks] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let active = true;
    loadEmojiDataset()
      .then((data) => {
        if (!active) return;
        setEntries(data);
        const ids = new Map(data.map(item => [item.emoji, item.hexcode]));
        setFavorites(current => [...new Set(current.map(value => ids.get(value) ?? value))]);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const groupCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const entry of entries) counts.set(entry.group, (counts.get(entry.group) ?? 0) + 1);
    return counts;
  }, [entries]);

  const searchEnglish = wantsEnglishIndex(query);
  useEffect(() => {
    if (englishIndex || !searchEnglish) return;
    let active = true;
    setEnglishLoading(true);
    loadEnglishEmojiIndex()
      .then((index) => {
        if (active) setEnglishIndex(index);
      })
      .catch(() => {
        /* keep the Spanish-only index if the extra chunk fails */
      })
      .finally(() => {
        if (active) setEnglishLoading(false);
      });
    return () => {
      active = false;
    };
  }, [englishIndex, searchEnglish]);

  const filtered = useMemo(
    () => filterEmojis(entries, { query, scope, favorites, recents, englishIndex }),
    [entries, query, scope, favorites, recents, englishIndex],
  );

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [query, scope]);

  const shown = filtered.slice(0, limit);
  const selected = useMemo(
    () => (selectedHex ? entries.find((entry) => entry.hexcode === selectedHex) ?? null : null),
    [entries, selectedHex],
  );

  const remember = useCallback((entry: EmojiEntry) => {
    setRecents((current) => writeEmojiList(EMOJI_RECENTS_KEY, [entry.hexcode, ...current], 24));
  }, []);

  const useEmoji = useCallback(
    (entry: EmojiEntry) => {
      setSelectedHex(entry.hexcode);
      remember(entry);
      const variant = resolveEmojiVariant(entry, skinTone);
      void copyEmojiText(variant.emoji)
        .then(() => toast.success(`${variant.emoji} copiado al portapapeles`))
        .catch(() => toast.error('No se pudo copiar el emoji'));
    },
    [remember, skinTone],
  );

  const toggleFavorite = useCallback((hexcode: string) => {
    setFavorites((current) =>
      writeEmojiList(
        EMOJI_FAVORITES_KEY,
        current.includes(hexcode) ? current.filter((item) => item !== hexcode) : [hexcode, ...current],
        120,
      ),
    );
  }, []);

  const changeTone = useCallback((tone: number) => {
    setSkinTone(tone);
    writeEmojiSkinTone(tone);
  }, []);

  const toggleFallback = useCallback(() => {
    setFallback((current) => {
      const next = !current;
      writeEmojiBoolean(EMOJI_FALLBACK_KEY, next);
      return next;
    });
  }, []);

  const closeDetail = useCallback(() => setSelectedHex(null), []);

  const downloadSelected = useCallback(async () => {
    if (!selected) return;
    const variant = resolveEmojiVariant(selected, skinTone);
    setDownloading(true);
    try {
      const blob = await renderEmojiPng(variant.hexcode, variant.emoji, fallback);
      saveBlob(blob, `velyxora-emoji-${variant.hexcode.toLowerCase()}.png`);
      toast.success('PNG descargado', `${variant.hexcode} · 512×512`);
    } catch {
      toast.error('No se pudo generar el PNG', 'Prueba con el respaldo visual activado.');
    } finally {
      setDownloading(false);
    }
  }, [fallback, selected, skinTone]);

  const scopes = useMemo(
    () => [
      { id: 'all' as EmojiScope, label: 'Todos', count: entries.length },
      { id: 'favorites' as EmojiScope, label: 'Favoritos', count: favorites.length },
      { id: 'recent' as EmojiScope, label: 'Recientes', count: recents.length },
      ...EMOJI_GROUPS.map((group) => ({
        id: group.id as EmojiScope,
        label: group.label,
        count: groupCounts.get(group.id) ?? 0,
      })),
    ],
    [entries.length, favorites.length, recents.length, groupCounts],
  );

  return (
    <>
      <ToolPanel
        title="Emoji Browser"
        description={
          status === 'ready'
            ? `${entries.length.toLocaleString('es')} emojis Unicode con nombres y etiquetas en español, tonos de piel y descarga PNG.`
            : 'Cargando el catálogo completo de emojis Unicode…'
        }
        actions={
          <button
            type="button"
            onClick={toggleFallback}
            aria-pressed={fallback}
            title="Muestra los emojis con imágenes OpenMoji cuando tu sistema no tiene el glifo"
            className={`${workspaceButton.secondary} ${
              fallback ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-200' : ''
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Respaldo visual
          </button>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-0 flex-1 basis-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar: corazón, fuego, bandera, heart…"
                aria-label="Buscar emojis"
                className="min-h-11 w-full rounded-xl border border-white/[0.08] bg-[#08090D] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            {fallback && (
              <span className="text-[11px] text-amber-200/90">
                Imágenes de OpenMoji vía jsDelivr. Si faltan, se usa la fuente del sistema.
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categorías de emojis">
            {scopes.map((item) => {
              const active = scopeKey(scope) === scopeKey(item.id);
              return (
                <button
                  key={scopeKey(item.id)}
                  type="button"
                  onClick={() => setScope(item.id)}
                  aria-pressed={active}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                    active
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-white/[0.06] bg-[#101218] text-slate-300 hover:bg-[#161922]'
                  }`}
                >
                  {item.label}
                  <span className={`font-mono text-[10px] ${active ? 'text-indigo-100' : 'text-slate-500'}`}>
                    {item.count.toLocaleString('es')}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0d1016] p-2">
            <span className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tono
            </span>
            {EMOJI_SKIN_TONES.map((item) => (
              <button
                key={item.tone}
                type="button"
                onClick={() => changeTone(item.tone)}
                aria-pressed={skinTone === item.tone}
                aria-label={`Tono ${item.label}`}
                title={item.label}
                className={`grid min-h-10 min-w-10 place-items-center rounded-lg border text-xl transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                  skinTone === item.tone
                    ? 'border-indigo-500 bg-indigo-600/20'
                    : 'border-white/[0.06] bg-[#08090D] hover:border-white/20'
                }`}
              >
                {item.swatch}
              </button>
            ))}
            <span className="min-w-0 text-[11px] text-slate-500">
              {skinTone === 0 ? 'Predeterminado del sistema' : 'Aplicado a los emojis compatibles'}
            </span>
          </div>

          {status === 'loading' && (
            <div className="space-y-3" role="status" aria-live="polite">
              <p className="flex items-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Cargando catálogo completo…
              </p>
              <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-12" aria-hidden="true">
                {Array.from({ length: 48 }).map((_, index) => (
                  <div key={index} className="h-11 animate-pulse rounded-xl bg-white/[0.04]" />
                ))}
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 text-sm text-rose-200">
              <p>No se pudo cargar el catálogo de emojis.</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className={`${workspaceButton.secondary} mt-3`}
              >
                <RefreshCw className="h-4 w-4" />
                Reintentar
              </button>
            </div>
          )}

          {status === 'ready' && (
            <>
              <p className="text-xs text-slate-400" aria-live="polite">
                {filtered.length.toLocaleString('es')} resultado{filtered.length === 1 ? '' : 's'} · mostrando{' '}
                {shown.length.toLocaleString('es')}
                {searchEnglish && englishLoading ? ' · buscando también en inglés…' : ''}
              </p>

              {shown.length === 0 ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#08090D] p-6 text-center">
                  <p className="text-sm font-semibold text-white">Sin resultados</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {scope === 'favorites'
                      ? 'Marca emojis con el corazón para verlos aquí.'
                      : scope === 'recent'
                        ? 'Los emojis que copies aparecerán aquí.'
                        : `No encontramos “${normalizeEmojiSearch(query) || 'tu búsqueda'}”. Prueba con otra palabra.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setScope('all');
                    }}
                    className={`${workspaceButton.secondary} mt-3`}
                  >
                    Ver todos los emojis
                  </button>
                </div>
              ) : (
                <div
                  className="grid gap-1.5"
                  style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))' }}
                >
                  {shown.map((entry) => {
                    const variant = resolveEmojiVariant(entry, skinTone);
                    return (
                      <EmojiTile
                        key={entry.hexcode}
                        entry={entry}
                        emoji={variant.emoji}
                        hexcode={variant.hexcode}
                        favorite={favoriteSet.has(entry.hexcode)}
                        fallback={fallback}
                        imageFailed={failedFallbacks.has(variant.hexcode)}
                        onUse={useEmoji}
                        onFavorite={toggleFavorite}
                        onImageError={(hexcode) =>
                          setFailedFallbacks((current) => new Set(current).add(hexcode))
                        }
                      />
                    );
                  })}
                </div>
              )}

              {shown.length < filtered.length && (
                <button
                  type="button"
                  onClick={() => setLimit((current) => current + PAGE_SIZE)}
                  className={`${workspaceButton.secondary} w-full sm:w-auto`}
                >
                  Mostrar más ({(filtered.length - shown.length).toLocaleString('es')} restantes)
                </button>
              )}

              <p className="text-[11px] leading-relaxed text-slate-500">
                Datos de Emojibase (MIT) con etiquetas CLDR. Respaldo visual de OpenMoji (CC BY-SA
                4.0). Los glifos nativos dependen de la fuente de emojis de tu sistema.
              </p>
            </>
          )}
        </div>
      </ToolPanel>

      {selected && (
        <EmojiDetailDialog
          entry={selected}
          tone={skinTone}
          fallback={fallback}
          favorite={favoriteSet.has(selected.hexcode)}
          downloading={downloading}
          onClose={closeDetail}
          onToneChange={changeTone}
          onFavorite={toggleFavorite}
          onDownload={() => void downloadSelected()}
          onUsed={remember}
        />
      )}
    </>
  );
};
