import React, { useEffect, useRef, useState } from 'react';
import { BrandLogo } from '../components/logo/BrandLogo';
import { useTheme } from '../theme/themeContextValue';
import { THEMES, type ThemeId } from '../services/themeService';
import { Palette } from 'lucide-react';
import { settingsService } from '../services/settingsService';
import { ArrowRight, ArrowUpRight, Search, X } from 'lucide-react';
import {
  PUBLIC_TOOL_REGISTRY as tools,
  TOOLKIT_GROUPS,
  getToolsForGroup,
  normalizeSearchText,
  searchTools,
} from '../registry/tools';
import { PROCESSING_POLICY as policy } from '../config/processingPolicy';
import { Workbench } from './Workbench';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/instrument-serif/400-italic.css';
import './presentation.css';

const sections = [
  ['pulse', 'Pulso'],
  ['byte-journey', 'Recorrido'],
  ['engines', 'Motores'],
  ['matrix', 'Matriz'],
  ['catalog', 'Catálogo'],
];
const steps = [
  [
    'Captura en memoria local',
    'Al elegir una imagen en el laboratorio, el navegador lee el archivo desde tu dispositivo. Puedes probar la conversión sin crear una cuenta.',
    'FILE API · BLOB',
  ],
  [
    'Transformación',
    'Canvas convierte imágenes aquí mismo. Para transcodificar vídeo o convertir documentos de Office, el toolkit necesita los motores del servidor.',
    'CANVAS · FFMPEG · LIBREOFFICE',
  ],
  [
    'Frontera de red',
    'Una dirección escrita en el laboratorio solo se analiza como texto. Las herramientas que consultan enlaces necesitan controles adicionales antes de acceder a la red.',
    'URL · DNS · REDIRECCIONES',
  ],
  [
    'Salida y almacenamiento',
    'Descarga el resultado antes de cerrar la página. Los trabajos remotos usan archivos temporales y tienen límites de uso.',
    'DESCARGA · LIMPIEZA',
  ],
];
const engines = [
  [
    'CLIENT_SIDE',
    'En tu navegador',
    'Canvas, Web Crypto y WebAssembly',
    'Convierte imágenes o calcula un hash en el dispositivo. Algunas utilidades de red realizan consultas cuando las solicitas.',
    '/tools/png-to-webp',
  ],
  [
    'HYBRID',
    'Navegador y servidor',
    'File API y motores remotos',
    'El inspector puede leer datos básicos del vídeo en tu equipo y enviar el archivo para un análisis más detallado.',
    '/tools/video-metadata-inspector',
  ],
  [
    'SERVER_SIDE',
    'Procesamiento remoto',
    'FFmpeg, FFprobe y LibreOffice',
    'La conversión requiere una sesión, un servidor disponible y el motor adecuado para el formato elegido.',
    '/tools/word-to-pdf',
  ],
  [
    'EXTERNAL_PROVIDER',
    'Servicios externos',
    'Enlaces públicos y yt-dlp',
    'La descarga de medios depende de la disponibilidad del proveedor, sus permisos y los formatos publicados.',
    '/media-downloader',
  ],
] as const;
const suites = [
  [
    'Imágenes, SVG y stickers',
    'Convierte formatos, prepara un icono o edita vectores con vista previa.',
    'CANVAS 2D · SVG · WEBP',
    '/tools/svg-editor',
  ],
  [
    'Web & Code Studio',
    'Combina HTML, CSS y JavaScript en una vista previa aislada.',
    'HTML · CSS · JS',
    '/tools/web-studio',
  ],
  [
    'Vídeo y audio',
    'Recorta un vídeo, extrae el audio o ajusta la velocidad.',
    'FFMPEG · FFPROBE',
    '/category/multimedia',
  ],
  [
    'Documentos y PDF',
    'Combina páginas y prepara documentos para compartir.',
    'PDF-LIB · LIBREOFFICE',
    '/category/documents',
  ],
  [
    'Redes y dispositivos',
    'Mide latencia, consulta DNS y revisa la conexión.',
    'HTTP · DNS · WEBRTC',
    '/tools/network-check',
  ],
];
const reduced = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.dataset.reduceMotion === 'true';
function Field() {
  const { theme } = useTheme();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const colors = getComputedStyle(canvas);
    const accent = colors.getPropertyValue('--accent-glow').trim();
    const primary = colors.getPropertyValue('--primary').trim();
    const ctx = canvas.getContext('2d');
    if (!ctx || reduced()) return;
    let frame = 0,
      last = 0;
    const mouse = { x: -500, y: -500 };
    const nodes = Array.from({ length: 44 }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: Math.random() + 0.25,
    }));
    function resize() {
      const scale = Math.min(devicePixelRatio, 1.5);
      canvas.width = innerWidth * scale;
      canvas.height = innerHeight * scale;
      ctx?.setTransform(scale, 0, 0, scale, 0, 0);
    }
    const move = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (time - last < 48 || document.hidden) return;
      last = time;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const points = nodes.map((n) => ({
        x: ((n.x + (time * n.speed) / 140000) % 1) * innerWidth,
        y: n.y * innerHeight + Math.sin(time / 3000 + n.x * 10) * 28,
      }));
      points.forEach(({ x, y }, i) => {
        ctx.globalAlpha = 0.38;
        ctx.fillStyle = i % 6 ? accent : primary;
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
        for (const point of [...points.slice(i + 1), mouse]) {
          if (Math.hypot(point.x - x, point.y - y) > 135) continue;
          ctx.globalAlpha = point === mouse ? 0.25 : 0.065;
          ctx.strokeStyle = point === mouse ? primary : accent;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(point.x, point.y);
          ctx.stroke();
        }
      });
    };
    resize();
    frame = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
    };
  }, [theme]);
  return <canvas ref={ref} className="vx-field" aria-hidden="true" />;
}
function probe() {
  return [
    ['Canvas 2D', !!document.createElement('canvas').getContext('2d')],
    ['Web Crypto', !!crypto.subtle],
    ['File API', 'FileReader' in window && 'Blob' in window],
    ['Web Audio', 'AudioContext' in window || 'webkitAudioContext' in window],
    ['WebRTC', 'RTCPeerConnection' in window],
    ['WASM', typeof WebAssembly === 'object'],
  ] as const;
}
function Brand() {
  return (
    <a href="#pulse" className="vx-brand">
      <BrandLogo />
      <small>AGPL-3.0</small>
    </a>
  );
}
function matches(query: string) {
  const q = normalizeSearchText(query.trim());
  const found = new Set(searchTools(query));
  return tools.filter(
    (t) =>
      found.has(t) ||
      normalizeSearchText(`${t.engine} ${t.processingMode} ${policy[t.processingMode].code}`).includes(
        q,
      ),
  );
}
function Catalog() {
  const [group, setGroup] = useState('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(9);
  const allowed = new Set(getToolsForGroup(group));
  const results = matches(query).filter((t) => allowed.has(t));
  return (
    <section id="catalog">
      <small>05 / REGISTRO DE HERRAMIENTAS</small>
      <h2>
        Explora el catálogo <em>en vivo.</em>
      </h2>
      <input
        type="search"
        aria-label="Filtrar catálogo"
        placeholder="Nombre, formato o motor…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setLimit(9);
        }}
      />
      <div className="vx-actions">
        {[{ id: 'all', name: 'Todas' }, ...TOOLKIT_GROUPS].map((g) => (
          <button
            key={g.id}
            aria-pressed={group === g.id}
            onClick={() => {
              setGroup(g.id);
              setLimit(9);
            }}
          >
            {g.name}
          </button>
        ))}
      </div>
      <p role="status">
        {results.length
          ? `${results.length} herramientas`
          : 'Sin coincidencias. Prueba otro formato o categoría.'}
      </p>
      <div className="vx-cards">
        {results.slice(0, limit).map((t) => (
          <a key={t.id} href={`/tools/${t.slug}`}>
            <small>
              {policy[t.processingMode].code} / {t.category}
            </small>
            <h3>{t.name}</h3>
            <p>{t.description}</p>
            <span>
              Abrir <ArrowUpRight size={16} />
            </span>
          </a>
        ))}
      </div>
      {limit < results.length && (
        <button onClick={() => setLimit((n) => n + 12)}>Mostrar más ({results.length - limit})</button>
      )}
    </section>
  );
}

function Journey() {
  const [step, change] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) change(Number((e.target as HTMLElement).dataset.step));
      },
      { rootMargin: '-35% 0px -35% 0px' },
    );
    document.querySelectorAll('.vx [data-step]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return (
    <section id="byte-journey">
      <small>02 / ARQUITECTURA DEL FLUJO</small>
      <h2>
        El recorrido del byte, <em>sin cajas negras.</em>
      </h2>
      <div className="vx-split">
        <div className="vx-stage">
          <small>
            ACTO 0{step + 1} / {steps[step][2]}
          </small>
          <svg viewBox="0 0 500 245" aria-hidden="true" key={step}>
            {Array.from({ length: 19 }, (_, i) => (
              <path
                key={i}
                d={`M0 ${40 + i * 9} C 135 ${-120 + 20 * i}, 300 ${380 - 15 * i}, 500 ${40 + i * 9}`}
                fill="none"
                stroke={i % 5 ? 'var(--mint)' : 'var(--signal)'}
                opacity={0.08 + i / 85}
                strokeDasharray="2 6"
                strokeWidth={i === step * 5 ? 5 : 1.6}
              />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <g
                key={`packet-${i}`}
                className="vx-packet"
                style={{
                  animationDelay: `-${i * 0.58}s`,
                  animationDuration: `${3.6 + step * 0.35}s`,
                  color: i % 3 ? 'var(--mint)' : 'var(--signal)',
                  offsetPath: `path("M -20 122 C 125 ${i % 2 ? -40 - step * 15 : 285 + step * 15},375 ${i % 2 ? 285 : -40},520 122")`,
                }}
              >
                <circle r="15" fill="currentColor" opacity=".13" />
                <circle r="10" stroke="currentColor" fill="none" opacity=".6" />
                <circle r="5" fill="currentColor" />
              </g>
            ))}
          </svg>
          <div className="vx-row">
            {['Entrada', 'Motor', 'Red', 'Salida'].map((t, i) => (
              <a key={t} aria-current={i === step} href={`#flow-${i}`} onClick={() => change(i)}>
                {t}
              </a>
            ))}
          </div>
        </div>
        <div>
          {steps.map(([title, body, tags], i) => (
            <article key={title} id={`flow-${i}`} data-step={i} aria-current={step === i}>
              <small>0{i + 1}</small>
              <h3>{title}</h3>
              <p>{body}</p>
              <small>{tags}</small>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Engines() {
  const [index, setIndex] = useState(0);
  const [mode, title, tech, description, href] = engines[index];
  return (
    <section id="engines">
      <small>03 / POLÍTICA DE PROCESAMIENTO</small>
      <h2>
        Cuatro modos. <em>¿Dónde se procesa?</em>
      </h2>
      <div className="vx-split">
        <div className="vx-rail">
          {engines.map(([key, name], i) => (
            <button key={key} aria-pressed={index === i} onClick={() => setIndex(i)}>
              <small>0{i + 1}</small>
              {name}
            </button>
          ))}
        </div>
        <article aria-live="polite">
          <small>{mode}</small>
          <h3>{title}</h3>
          <p>{description}</p>
          <small>{tech}</small>
          <a className="vx-go" href={href}>
            Probar herramienta <ArrowUpRight size={16} />
          </a>
        </article>
      </div>
    </section>
  );
}

export default function Presentation() {
  const [checks] = useState(probe);
  const [boot, setBoot] = useState(
    () => !location.hash && !reduced() && !settingsService.getSettings().skipIntro,
  );
  const { theme, setTheme } = useTheme();
  const [log, setLog] = useState<string[]>([]);
  const lines = [
    'Iniciando Velyxora…',
    ...checks.map(([key, ok]) => `${key} · ${ok ? 'disponible' : 'no disponible'}`),
    `Catálogo · ${tools.length} herramientas`,
    'Presentación lista',
  ];
  const [current, setCurrent] = useState('pulse');
  const [leaving, leave] = useState(false);
  const palette = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(0);
  const commands = [
    { name: 'Abrir Toolkit', href: '/toolkit' },
    { name: 'Repetir terminal de arranque', href: '#intro' },
    ...sections.map(([id, name]) => ({ name, href: `#${id}` })),
    { name: 'Descargar medios', href: '/media-downloader' },
  ]
    .filter((c) => normalizeSearchText(c.name).includes(normalizeSearchText(search)))
    .concat(matches(search).map((t) => ({ name: t.name, href: `/tools/${t.slug}` })));
  function open() {
    setBoot(false);
    setSearch('');
    setSelected(0);
    palette.current?.showModal();
    palette.current?.querySelector('input')?.focus();
  }
  useEffect(() => {
    if (!boot) return;
    const start = performance.now();
    const timers = Array.from({ length: lines.length }, (_, i) =>
      window.setTimeout(() => {
        const stamp = ((performance.now() - start) / 1000).toFixed(2);
        setLog((old) => [...old, stamp]);
      }, i * 285),
    );
    const end = window.setTimeout(() => setBoot(false), lines.length * 285 + 700);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(end);
    };
  }, [boot, lines.length]);
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.key === 'Escape') setBoot(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (palette.current?.open) palette.current.close();
        else open();
      }
    }
    const restore = () => leave(false);
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
      },
      { rootMargin: '-15% 0px -60% 0px' },
    );
    for (const [id] of sections) spy.observe(document.getElementById(id)!);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    window.addEventListener('keydown', keyboard);
    window.addEventListener('pageshow', restore);
    return () => {
      spy.disconnect();
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => location.assign('/toolkit'), 520);
    return () => clearTimeout(timer);
  }, [leaving]);
  const enter = (text: string) => (
    <a
      className="vx-hot"
      href="/toolkit"
      onClick={(e) => {
        if (reduced() || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        leave(true);
      }}
    >
      {text}
      <ArrowRight size={17} />
    </a>
  );
  const nav = sections.map(([id, name], i) => (
    <a key={id} href={`#${id}`} aria-current={current === id}>
      0{i + 1} / {name}
    </a>
  ));
  return (
    <div className="vx">
      <Field />
      {boot && (
        <div className="vx-boot">
          <div>
            <div className="vx-row">
              <BrandLogo size="lg" />
              <small>CORE / {tools.length} UTILIDADES</small>
            </div>
            <div className="vx-console">
              <small>● ● ● / VELYXORA / TERMINAL LOCAL</small>
              <div
                className="vx-log"
                role="log"
                ref={(el) => {
                  if (el) el.scrollTop = el.scrollHeight;
                }}
              >
                {log.map((time, i) => (
                  <div key={i}>
                    <span>[{time}s]</span> {lines[i]}
                  </div>
                ))}
                <b aria-hidden="true">❯ ▋</b>
              </div>
            </div>
            <progress aria-label="Progreso de la presentación" max={lines.length} value={log.length} />
            <div className="vx-row">
              <small>{Math.round((log.length * 100) / lines.length)} %</small>
              <button onClick={() => setBoot(false)}>Saltar intro [Esc]</button>
            </div>
          </div>
        </div>
      )}
      {leaving && (
        <div className="vx-curtain">
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} style={{ animationDelay: `${i * 35}ms` }} />
          ))}
          <strong>
            <BrandLogo size="lg" />
            <small>ABRIENDO TOOLKIT…</small>
          </strong>
        </div>
      )}
      <div inert={boot || leaving}>
        <header>
          <div className="vx-wrap vx-row">
            <Brand />
            <nav>{nav}</nav>
            <div className="vx-actions">
              <label className="vx-theme" title="Cambiar tema">
                <Palette size={17} />
                <select
                  aria-label="Cambiar tema"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as ThemeId)}
                >
                  {THEMES.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={open} aria-label="Buscar herramientas">
                <Search size={16} />
                <kbd>Ctrl K</kbd>
              </button>
              {enter('Abrir Toolkit')}
            </div>
          </div>
        </header>
        <main className="vx-wrap">
          <section id="pulse">
            <div className="vx-row vx-meta">
              <small>WANGLING TECH</small>
              <i />
              <small>ONE WORKSPACE FOR EVERY FILE</small>
              <i />
              <small>PROCESAMIENTO LOCAL</small>
            </div>
            <div className="vx-split">
              <div>
                <small>● SOBERANÍA DE ARCHIVOS · {tools.length} UTILIDADES</small>
                <h1>
                  Tu máquina local,
                  <br />
                  <em>amplificada.</em>
                  <span>Tú decides qué compartir.</span>
                </h1>
                <p>
                  Convierte imágenes, edita código y trabaja con documentos en un solo lugar. Elige entre{' '}
                  <strong>
                    {tools.filter((t) => t.processingMode === 'CLIENT_SIDE').length} utilidades de
                    navegador
                  </strong>{' '}
                  y herramientas que usan motores de servidor.
                </p>
                <div className="vx-actions">
                  {enter('Entrar al Workspace')}
                  <a className="vx-go" href="#byte-journey">
                    Recorrido del byte ↓
                  </a>
                </div>
                <div className="vx-probes">
                  <div className="vx-row">
                    <small>CAPACIDADES DEL NAVEGADOR</small>
                    <small>{checks.filter((c) => c[1]).length} / 6</small>
                  </div>
                  <div>
                    {checks.map(([key, ok]) => (
                      <span key={key}>
                        {key}
                        <b>{ok ? '● Sí' : '○ No'}</b>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <Workbench />
            </div>
          </section>
          <div className="vx-ticker" aria-hidden="true">
            {[1, 2].map((i) => (
              <span key={i}>
                {[
                  'IMÁGENES Y SVG',
                  'FFMPEG / FFPROBE',
                  'LIBREOFFICE → PDF',
                  'WEB STUDIO',
                  'WEBRTC / USB',
                  'SHA / JWT / QR',
                  'STICKERS',
                  'AUDIO Y VÍDEO',
                ].map((label) => (
                  <b key={label}>{label}</b>
                ))}
              </span>
            ))}
          </div>
          <Journey />
          <Engines />
          <section id="matrix">
            <small>04 / MATRIZ DE CAPACIDADES</small>
            <h2>
              Un espacio para <em>cada tarea.</em>
            </h2>
            <div className="vx-cards vx-matrix">
              {suites.map(([title, body, tech, href], i) => (
                <a key={title} href={href}>
                  <small>
                    0{i + 1} / {tech}
                  </small>
                  <h3>{title}</h3>
                  <p>{body}</p>
                  <ArrowUpRight size={22} />
                </a>
              ))}
            </div>
          </section>
          <Catalog />
          <div className="vx-final">
            <small>VELYXORA / TOOLKIT</small>
            <h2>
              ¿Qué quieres transformar <em>hoy?</em>
            </h2>
            {enter('Abrir Workspace de Velyxora')}
          </div>
          <footer>
            <Brand />
            <nav>{nav}</nav>
            <button
              onClick={() => {
                setLog([]);
                setBoot(true);
                window.scrollTo(0, 0);
              }}
            >
              ↺ Repetir intro
            </button>
            <small>© {new Date().getFullYear()} WangLing Tech · AGPL-3.0-only</small>
            <a href="/privacy">Privacidad</a>
            <a href="/terms">Condiciones</a>
          </footer>
        </main>
      </div>
      <dialog
        ref={palette}
        aria-label="Buscar en Velyxora"
        onClick={(e) => {
          if (e.target === e.currentTarget) palette.current?.close();
        }}
      >
        <div>
          <div className="vx-row">
            <input
              type="search"
              placeholder="Herramienta o sección…"
              aria-label="Buscar herramienta o sección"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSelected(0);
              }}
              onKeyDown={(e) => {
                if (!commands.length) return;
                if (e.key === 'Enter') palette.current?.querySelectorAll('a')[selected]?.click();
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  const next =
                    (selected + (e.key === 'ArrowDown' ? 1 : -1) + commands.length) % commands.length;
                  setSelected(next);
                  palette.current?.querySelectorAll('a')[next]?.scrollIntoView({ block: 'nearest' });
                }
              }}
            />
            <button onClick={() => palette.current?.close()} aria-label="Cerrar">
              <X size={18} />
            </button>
          </div>
          <div className="vx-results">
            {commands.map((c, i) => (
              <a
                key={c.href}
                href={c.href}
                aria-current={i === selected}
                onClick={(event) => {
                  palette.current?.close();
                  if (c.href === '#intro') {
                    event.preventDefault();
                    setLog([]);
                    setBoot(true);
                    window.scrollTo(0, 0);
                  }
                }}
              >
                {c.name}
                <ArrowUpRight size={16} />
              </a>
            ))}
            {!commands.length && <p>Sin resultados</p>}
          </div>
        </div>
      </dialog>
    </div>
  );
}
