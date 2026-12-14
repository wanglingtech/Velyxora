import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Music2,
  Palette,
  Search,
  Snowflake,
  Sparkles,
  VolumeX,
  X,
} from 'lucide-react';
import {
  LOGO_INTERVALS,
  THEMES,
  getThemeDefinition,
  type ThemeDefinition,
} from '../../services/themeService';
import { christmasMusic } from '../../services/christmasMusicService';
import { useTheme } from '../../theme/themeContextValue';
import { toast } from '../common/toast';
import { BrandLogo } from '../logo/BrandLogo';
import { useEscapeToClose, useFocusTrap, useScrollLock } from '../../hooks/useModalBehavior';

const panel = 'rounded-2xl border border-white/[0.08] bg-[#101218]';

export const ThemeManager: React.FC = () => {
  const { theme, preferences, setTheme, updatePreferences } = useTheme();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ThemeDefinition | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(() => christmasMusic.isPlaying());

  useEffect(
    () => christmasMusic.subscribe(() => setMusicPlaying(christmasMusic.isPlaying())),
    [],
  );

  const filteredThemes = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return THEMES;
    return THEMES.filter((item) =>
      `${item.name} ${item.description} ${item.tags.join(' ')}`.toLowerCase().includes(needle),
    );
  }, [query]);

  const toggleMusic = () => {
    if (theme !== 'christmas') {
      toast.info('Aplica el tema Navidad para escuchar los villancicos.');
      return;
    }
    christmasMusic.toggle();
    updatePreferences({ music: christmasMusic.isPlaying() });
  };

  return (
    <section className="mt-9" aria-labelledby="admin-theme-title">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="admin-theme-title" className="flex items-center gap-2 font-semibold">
            <Palette className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            Tema de la aplicación
          </h2>
          <p className="text-xs text-slate-500">
            Cambia la piel de toda la plataforma, incluida la pantalla de carga y los modales.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-white/10 px-2.5 py-1">
            Activo: <strong className="text-white">{getThemeDefinition(theme).name}</strong>
          </span>
          {theme === 'christmas' && (
            <button
              type="button"
              onClick={toggleMusic}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-300/30 px-2.5 text-amber-200"
              aria-pressed={musicPlaying}
            >
              {musicPlaying ? <Music2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {musicPlaying ? 'Pausar villancicos' : 'Reproducir villancicos'}
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className={`${panel} p-4`}>
          <label className="relative block">
            <span className="sr-only">Buscar tema</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar tema, color o estilo…"
              className="w-full rounded-xl border border-white/10 bg-[#08090D] py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500"
            />
          </label>

          <div className="mt-3 grid gap-3 sm:grid-cols-2" aria-label="Temas disponibles">
            {filteredThemes.map((item) => {
              const active = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  aria-label={`Configurar ${item.name}`}
                  className={`group flex h-full flex-col rounded-2xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-indigo-500/60 bg-indigo-500/10'
                      : 'border-white/10 bg-black/20 hover:border-indigo-500/40'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex gap-1" aria-hidden="true">
                      {item.swatches.map((color) => (
                        <span
                          key={color}
                          className="h-5 w-5 rounded-md border border-white/15"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </span>
                    {active && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <Check className="h-3 w-3" aria-hidden="true" /> Activo
                      </span>
                    )}
                  </span>
                  <span className="mt-2 text-sm font-semibold text-white">{item.name}</span>
                  <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400">
                    {item.description}
                  </span>
                  <span className="mt-3 text-[11px] font-medium text-indigo-300 opacity-80 group-hover:opacity-100">
                    Abrir ajustes →
                  </span>
                </button>
              );
            })}
          </div>

          {!filteredThemes.length && (
            <p className="mt-4 rounded-xl bg-black/20 p-4 text-sm text-slate-400">
              No hay temas que coincidan con “{query}”.
            </p>
          )}
        </div>

        <aside className={`${panel} p-4`} aria-label="Ajustes de marca y sonido">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ImageIcon className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            Logotipo rotativo
          </div>
          <div className="mt-3 rounded-xl bg-[#08090D] p-3">
            <BrandLogo />
            <p className="mt-3 text-[11px] leading-snug text-slate-400">
              Alterna entre los dos logos de la carpeta logo 3. En móvil se muestra la marca compacta
              para que el icono y el nombre siempre sean legibles.
            </p>
          </div>
          <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-black/20 p-3">
            <span className="text-xs font-semibold text-white">Alternar logotipo</span>
            <input
              type="checkbox"
              checked={preferences.logoRotation}
              onChange={(event) => updatePreferences({ logoRotation: event.target.checked })}
              className="h-5 w-5 accent-indigo-500"
            />
          </label>
          <label className="mt-2 block text-[11px] font-medium text-slate-400">
            Cambiar cada
            <select
              value={preferences.logoIntervalMs}
              disabled={!preferences.logoRotation}
              onChange={(event) => updatePreferences({ logoIntervalMs: Number(event.target.value) })}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 py-2 text-sm text-white disabled:opacity-50"
            >
              {LOGO_INTERVALS.map((interval) => (
                <option key={interval} value={interval}>
                  {interval / 1000} segundos
                </option>
              ))}
            </select>
          </label>

          <div className="mt-4 border-t border-white/[0.06] pt-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Music2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Villancicos
            </div>
            <p className="mt-1 text-[11px] leading-snug text-slate-400">
              Melodías de dominio público sintetizadas en tu navegador. Sin archivos externos.
            </p>
            <button
              type="button"
              onClick={toggleMusic}
              disabled={theme !== 'christmas'}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-200 disabled:cursor-not-allowed disabled:opacity-45"
              aria-pressed={musicPlaying}
            >
              {musicPlaying ? <Music2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {musicPlaying ? 'Pausar villancicos' : 'Reproducir villancicos'}
            </button>
            {theme !== 'christmas' && (
              <p className="mt-2 text-[10px] text-slate-500">Disponible al aplicar el tema Navidad.</p>
            )}
          </div>
        </aside>
      </div>

      {selected && (
        <ThemePreviewModal
          theme={selected}
          active={selected.id === theme}
          musicPlaying={musicPlaying}
          musicAvailable={theme === 'christmas'}
          onToggleMusic={toggleMusic}
          onClose={() => setSelected(null)}
          onApply={() => {
            setTheme(selected.id);
            toast.success(`Tema aplicado: ${selected.name}`);
            setSelected(null);
          }}
          preferences={preferences}
          updatePreferences={updatePreferences}
        />
      )}
    </section>
  );
};

interface ThemePreviewModalProps {
  theme: ThemeDefinition;
  active: boolean;
  musicPlaying: boolean;
  musicAvailable: boolean;
  onToggleMusic: () => void;
  onClose: () => void;
  onApply: () => void;
  preferences: ReturnType<typeof useTheme>['preferences'];
  updatePreferences: ReturnType<typeof useTheme>['updatePreferences'];
}

const ThemePreviewModal: React.FC<ThemePreviewModalProps> = ({
  theme,
  active,
  musicPlaying,
  musicAvailable,
  onToggleMusic,
  onClose,
  onApply,
  preferences,
  updatePreferences,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  useScrollLock(true);
  useEscapeToClose(true, onClose);
  useFocusTrap(dialogRef, true);

  const [background, surface, accent] = theme.swatches;

  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-modal-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-[#101218] p-5 shadow-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex gap-1" aria-hidden="true">
              {theme.swatches.map((color) => (
                <span
                  key={color}
                  className="h-6 w-6 rounded-lg border border-white/15"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <h3 id="theme-modal-title" className="mt-3 text-lg font-bold text-white">
              {theme.name}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">{theme.description}</p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Cerrar ajustes del tema"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="mt-4 overflow-hidden rounded-2xl border border-white/10"
          style={{ backgroundColor: background }}
          aria-label="Vista previa del tema"
          role="img"
        >
          <div className="flex items-center gap-2 px-3 py-2" style={{ backgroundColor: surface }}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent }} />
            <span className="h-1.5 w-16 rounded-full bg-white/20" />
            <span className="ml-auto h-1.5 w-8 rounded-full bg-white/15" />
          </div>
          <div className="grid gap-2 p-3 sm:grid-cols-2">
            <div className="rounded-xl p-3" style={{ backgroundColor: surface }}>
              <span className="block h-1.5 w-14 rounded-full" style={{ backgroundColor: accent }} />
              <span className="mt-2 block h-1.5 w-20 rounded-full bg-white/20" />
              <span className="mt-1.5 block h-1.5 w-12 rounded-full bg-white/10" />
            </div>
            <div className="rounded-xl p-3" style={{ backgroundColor: surface }}>
              <span className="block h-1.5 w-10 rounded-full bg-white/25" />
              <div className="mt-3 flex gap-1.5">
                <span className="h-5 w-5 rounded-md" style={{ backgroundColor: accent }} />
                <span className="h-5 w-5 rounded-md bg-white/15" />
                <span className="h-5 w-5 rounded-md bg-white/10" />
              </div>
            </div>
          </div>
        </div>

        {theme.id === 'christmas' && (
          <div className="mt-4 space-y-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-200">
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" /> Escena navideña
            </p>
            <ThemeToggle
              label="Decoración"
              help="Árbol, regalos, chimenea y Papá Noel con su reno."
              checked={preferences.decorations}
              onChange={(value) => updatePreferences({ decorations: value })}
            />
            <ThemeToggle
              label="Nieve"
              help="Copos animados sobre el fondo."
              checked={preferences.snow}
              onChange={(value) => updatePreferences({ snow: value })}
            />
            <ThemeToggle
              label="Luces"
              help="Guirnalda de colores que alterna su encendido."
              checked={preferences.lights}
              onChange={(value) => updatePreferences({ lights: value })}
            />
            <button
              type="button"
              onClick={onToggleMusic}
              disabled={!musicAvailable && !active}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-200 disabled:cursor-not-allowed disabled:opacity-45"
              aria-pressed={musicPlaying}
            >
              {musicPlaying ? <Music2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {musicPlaying ? 'Pausar villancicos' : 'Probar villancicos'}
            </button>
            {!musicAvailable && !active && (
              <p className="text-[10px] text-slate-500">
                Aplica el tema Navidad para activar la música.
              </p>
            )}
          </div>
        )}

        {theme.id !== 'christmas' && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-black/20 p-3 text-[11px] text-slate-400">
            <Sparkles className="h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
            La paleta, las superficies, la pantalla de carga y los modales cambian al instante.
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-white/10 px-4 text-sm text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onApply}
            disabled={active}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {active ? <Check className="h-4 w-4" /> : <Palette className="h-4 w-4" />}
            {active ? 'Tema activo' : 'Aplicar tema'}
          </button>
        </div>
      </div>
    </div>
  );
};

const ThemeToggle = ({
  label,
  help,
  checked,
  onChange,
}: {
  label: string;
  help: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-3">
    <span>
      <span className="block text-xs font-semibold text-white">{label}</span>
      <span className="block text-[11px] text-slate-400">{help}</span>
    </span>
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="h-5 w-5 accent-indigo-500"
    />
  </label>
);
