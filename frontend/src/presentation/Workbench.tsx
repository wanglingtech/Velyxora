import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Copy, UploadCloud } from 'lucide-react';
import { copyText } from '../services/clipboard';

const tabs = ['Imagen → WebP', 'SHA-256', 'Filtro URL'];
const sizes = (n: number) =>
  n < 1024 ? `${n} B` : `${(n / 1024).toLocaleString('es', { maximumFractionDigits: 1 })} KiB`;
const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob?.type === type
          ? resolve(blob)
          : reject(new Error(`Este navegador no permite exportar ${type}.`)),
      type,
      0.82,
    );
  });

async function convert(file?: File) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas no disponible.');
  if (file) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024)
      throw new Error('Selecciona un PNG, JPG o WebP de hasta 20 MiB.');
    const image = new Image();
    image.src = URL.createObjectURL(file);
    try {
      await image.decode();
      if (
        image.naturalWidth * image.naturalHeight > 16000000 ||
        Math.max(image.naturalWidth, image.naturalHeight) > 8192
      )
        throw new Error('La imagen supera 16 megapíxeles u 8192 px por lado.');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      ctx.drawImage(image, 0, 0);
    } finally {
      URL.revokeObjectURL(image.src);
    }
  } else {
    canvas.width = 1600;
    canvas.height = 1000;
    const gradient = ctx.createLinearGradient(0, 0, 1600, 1000);
    gradient.addColorStop(0, '#041912');
    gradient.addColorStop(0.58, '#105641');
    gradient.addColorStop(1, '#dc1643');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1600, 1000);
    for (let i = 0; i < 110; i++) {
      ctx.beginPath();
      ctx.arc(
        800 + Math.sin(i * 0.055) * 430,
        450 + Math.cos(i * 0.1) * 270,
        80 + i * 2,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = i % 4 ? '#59ffc488' : '#ff315f';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  const original = file?.size ?? (await encode(canvas, 'image/png')).size;
  const blob = await encode(canvas, 'image/webp');
  return { original, blob, width: canvas.width, height: canvas.height };
}

function classify(value: string) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
      return 'Bloqueado: protocolo o credenciales no admitidos.';
    const host = url.hostname.replace(/\.$/, '');
    if (
      !host.includes('.') ||
      host.includes(':') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
      ['.localhost', '.internal', '.local', '.home', '.lan'].some((s) => host.endsWith(s))
    ) {
      return 'Bloqueado por el filtro local: dirección IP literal o nombre local.';
    }
    return `Formato web admitido: ${host}. Falta validar DNS y redirecciones en el servidor.`;
  } catch {
    return 'Dirección inválida. Incluye el protocolo.';
  }
}

export function Workbench() {
  const [tab, select] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof convert>>>();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [time, setTime] = useState('');
  const [text, setText] = useState('VELYXORA');
  const [hash, setHash] = useState('');
  const [copied, setCopied] = useState(false);
  const [address, setAddress] = useState('http://localhost/');
  const [verdict, setVerdict] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (!result) return;
    const src = URL.createObjectURL(result.blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [result]);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setTime('');
    setCopied(false);
    const start = performance.now();
    try {
      await task();
      setTime(`${(performance.now() - start).toFixed(1)} ms`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la operación.');
    } finally {
      setBusy(false);
    }
  }
  const image = (file?: File) => run(async () => setResult(await convert(file)));
  const digest = (file?: File) =>
    run(async () => {
      if (!crypto.subtle) throw new Error('WebCrypto requiere un contexto seguro.');
      if (file && file.size > 32 * 1024 * 1024) throw new Error('El límite para SHA-256 es de 32 MiB.');
      const bytes = file ? await file.arrayBuffer() : new TextEncoder().encode(text);
      const value = await crypto.subtle.digest('SHA-256', bytes);
      setHash(Array.from(new Uint8Array(value), (v) => v.toString(16).padStart(2, '0')).join(''));
    });
  return (
    <div className="vx-bench">
      <div className="vx-row">
        <small>● LABORATORIO LOCAL</small>
        <small>0{tab + 1} / 03</small>
      </div>
      <div className="vx-tabs">
        {tabs.map((label, i) => (
          <button
            key={label}
            disabled={busy}
            aria-pressed={tab === i}
            onClick={() => {
              select(i);
              setError('');
              setTime('');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 0 &&
        (!result ? (
          <div
            className="vx-drop"
            data-drag={drag}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              if (e.dataTransfer.files[0]) void image(e.dataTransfer.files[0]);
            }}
          >
            <UploadCloud size={52} />
            <h3>Suelta una imagen aquí</h3>
            <p>
              PNG, JPG o WebP · Hasta 20 MiB
              <br />
              La conversión conserva las dimensiones y se hace en este dispositivo.
            </p>
            <input
              ref={picker}
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void image(file);
              }}
            />
            <div className="vx-actions">
              <button className="vx-hot" disabled={busy} onClick={() => picker.current?.click()}>
                Elegir imagen
              </button>
              <button disabled={busy} onClick={() => image()}>
                Generar muestra
              </button>
            </div>
          </div>
        ) : (
          <div>
            {url && <img src={url} alt="Resultado WebP" />}
            <div className="vx-stats">
              <span>
                Original<b>{sizes(result.original)}</b>
              </span>
              <span>
                WebP<b>{sizes(result.blob.size)}</b>
              </span>
              <span>
                Variación<b>{((result.blob.size / result.original - 1) * 100).toFixed(1)} %</b>
              </span>
              <span>
                Resolución
                <b>
                  {result.width} × {result.height}
                </b>
              </span>
            </div>
            <div className="vx-actions">
              {url && (
                <a className="vx-hot" href={url} download="velyxora.webp">
                  <ArrowDownToLine size={16} />
                  Descargar WebP
                </a>
              )}
              <button
                onClick={() => {
                  setResult(undefined);
                  setUrl('');
                  setTime('');
                }}
              >
                Probar otra
              </button>
            </div>
          </div>
        ))}
      {tab === 1 && (
        <div className="vx-demo">
          <label>
            Texto para SHA-256
            <textarea
              rows={3}
              value={text}
              disabled={busy}
              onChange={(e) => {
                setText(e.target.value);
                setHash('');
              }}
            />
          </label>
          <div className="vx-actions">
            <button className="vx-hot" disabled={busy} onClick={() => digest()}>
              Calcular SHA-256
            </button>
            <label className="vx-file">
              Elegir archivo
              <input
                type="file"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) {
                    setHash('');
                    setText('');
                    void digest(f);
                  }
                }}
              />
            </label>
          </div>
          {hash && (
            <>
              <output>{hash}</output>
              <button onClick={async () => setCopied(await copyText(hash))}>
                <Copy size={15} />
                {copied ? 'Copiado' : 'Copiar hash'}
              </button>
            </>
          )}
        </div>
      )}
      {tab === 2 && (
        <form
          className="vx-demo"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => setVerdict(classify(address)));
          }}
        >
          <label>
            Filtro local de URL · SSRF
            <input
              value={address}
              maxLength={2048}
              onChange={(e) => {
                setAddress(e.target.value);
                setVerdict('');
              }}
            />
          </label>
          <div className="vx-actions">
            {['http://localhost/', 'https://example.org', 'file:///'].map((x) => (
              <button
                type="button"
                key={x}
                onClick={() => {
                  setAddress(x);
                  setVerdict(classify(x));
                }}
              >
                {x}
              </button>
            ))}
          </div>
          <button className="vx-hot">Analizar URL</button>
          <output>{verdict}</output>
          <p>Solo se revisa el texto. No se contacta al destino ni se certifica su seguridad.</p>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="vx-row">
        <small>{['CANVAS 2D', 'WEB CRYPTO', 'URL API'][tab]} · SIN SUBIDA</small>
        <small role="status">{busy ? 'Procesando…' : time || 'Listo'}</small>
      </div>
    </div>
  );
}
