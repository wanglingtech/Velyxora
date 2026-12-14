import React, { useEffect, useRef, useState } from 'react';
import { ToolPanel } from '../workspace/ToolWorkspace';
import { workspaceButton as button } from '../workspace/workspaceStyles';
import { deviceRows, runCheck, type NetworkInfo, type Check } from '../../../services/networkChecks';
const LocalShare = React.lazy(()=>import('./LocalShare'));

const checks: Record<Check,string> = {
  latency:'Medir latencia',download:'Medir descarga',dns:'Probar DNS por HTTPS',ip:'Consultar IP pública',
};

function Connection() {
  const info = (navigator as Navigator & {connection?:NetworkInfo}).connection;
  const snapshot = React.useCallback(() => [
    ['Navegador',navigator.onLine ? 'En línea' : 'Sin conexión'],
    ['Interfaz',info?.type ?? 'No expuesta'],
    ['Perfil estimado',info?.effectiveType?.toUpperCase() ?? 'Sin datos'],
    ['Descarga estimada',info?.downlink == null ? 'Sin datos' : `${info.downlink} Mb/s`],
  ],[info]);
  const [rows,setRows] = useState(snapshot);
  useEffect(() => {
    const refresh = () => setRows(snapshot());
    window.addEventListener('online',refresh);
    window.addEventListener('offline',refresh);
    info?.addEventListener('change',refresh);
    return () => {
      window.removeEventListener('online',refresh);
      window.removeEventListener('offline',refresh);
      info?.removeEventListener('change',refresh);
    };
  },[info,snapshot]);
  return <ToolPanel title="Conexión actual" description="El estado y el perfil de velocidad son estimaciones del navegador. Un perfil 4G también puede aparecer en Wi-Fi.">
    <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{rows.map(([label,value]) =>
      <div key={label} className="rounded-xl bg-black/25 p-3"><dt className="text-xs text-slate-400">{label}</dt>
        <dd className="mt-1 font-semibold text-indigo-200">{value}</dd></div>)}</dl>
  </ToolPanel>;
}

function Diagnostics() {
  const [results,setResults] = useState<Partial<Record<Check,string>>>({});
  const [active,setActive] = useState<Check>();
  const current = useRef<AbortController|null>(null);
  useEffect(() => () => current.current?.abort(),[]);
  async function start(key:Check) {
    const controller = new AbortController();
    current.current = controller;
    const timeout = setTimeout(()=>controller.abort(),20000);
    setActive(key);
    try {
      const result = await runCheck(key,controller.signal);
      setResults(old=>({...old,[key]:result}));
    } catch {
      setResults(old=>({...old,[key]:controller.signal.aborted ? 'Prueba cancelada o tiempo agotado.' : 'No se pudo completar la prueba. Revisa la conexión o el bloqueo de solicitudes.'}));
    } finally {
      clearTimeout(timeout);
      current.current = null;
      setActive(undefined);
    }
  }
  return <ToolPanel title="Pruebas bajo demanda" description="Latencia y descarga usan recursos de VELYXORA (menos de 1 MB por prueba). DNS e IP consultan a Cloudflare solo al pulsar su botón.">
    <p className="mb-3 text-xs text-slate-400">La descarga estimada mide el enlace con VELYXORA; no es la velocidad máxima de tu red local.</p>
    <div className="grid gap-3 sm:grid-cols-2">{(Object.keys(checks) as Check[]).map(key =>
      <div key={key} className="min-w-0 rounded-xl border border-white/10 p-3">
        <button disabled={!!active && active!==key} className={`${button.secondary} disabled:opacity-40`}
          onClick={() => active===key ? current.current?.abort() : void start(key)}>
          {active===key ? 'Cancelar' : checks[key]}</button>
        <p role="status" className="mt-2 break-words text-sm text-slate-300">{active===key ? 'Midiendo…' : results[key] ?? 'Sin medir'}</p>
        {key==='ip' && results.ip && <button className={button.ghost} onClick={()=>setResults({...results,ip:undefined})}>Ocultar IP</button>}
      </div>)}</div>
  </ToolPanel>;
}

function Wifi() {
  const [rows,setRows] = useState<Record<string,unknown>[]>([]);
  const [query,setQuery] = useState('');
  const [error,setError] = useState('');
  async function load(file:File) {
    setRows([]); setQuery(''); setError('');
    try {
      if (file.size>262144) throw new Error('El CSV supera los 256 KB.');
      setRows(deviceRows(await file.text()));
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo leer la lista.'); }
  }
  const filtered = rows.filter(row=>Object.values(row).join(' ').toLowerCase().includes(query.toLowerCase()));
  return <div className="grid gap-4 md:grid-cols-2">
    <ToolPanel title="Redes Wi-Fi cercanas" description="El navegador no muestra el nombre de la red, otras redes disponibles ni su intensidad. Consulta el selector de tu dispositivo.">
      <ul className="space-y-3 text-sm text-slate-300">
        <li>Windows: pulsa Win + A y abre la lista junto a Wi-Fi.</li>
        <li>macOS o Linux: abre el menú de red de la barra superior o del panel.</li>
        <li>Android: Ajustes → Red e Internet → Internet o Wi-Fi.</li>
        <li>iPhone o iPad: Ajustes → Wi-Fi.</li>
      </ul>
    </ToolPanel>
    <ToolPanel title="Equipos conectados" description="El navegador no enumera los equipos de la LAN. Abre la aplicación de tu router y consulta Dispositivos conectados. Si permite exportar un CSV, puedes revisarlo aquí sin subirlo.">
      <input aria-label="Lista CSV del router" className="max-w-full text-sm" type="file" accept=".csv,text/csv" onChange={e=>{
        const file=e.target.files?.[0]; e.target.value=''; if(file) void load(file);
      }}/>
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
      {!!rows.length && <div className="mt-3 space-y-2 text-sm">
        <input className="w-full rounded-xl bg-black/25 p-3" type="search" placeholder="Filtrar equipos…" aria-label="Filtrar equipos" value={query} onChange={e=>setQuery(e.target.value)}/>
        <p>{filtered.length} de {rows.length} registros importados <button className={button.ghost} onClick={()=>setRows([])}>Borrar</button></p>
        <div className="max-h-80 space-y-2 overflow-y-auto">{filtered.map((row,i)=>
          <dl key={i} className="break-all rounded-xl bg-black/25 p-3">{Object.entries(row).map(([key,value])=>
            <div className="flex flex-wrap gap-2" key={key}><dt className="text-slate-400">{key}:</dt><dd>{String(value)}</dd></div>)}</dl>)}</div>
      </div>}
    </ToolPanel>
  </div>;
}

interface Device extends EventTarget {
  name?:string;
  gatt?: {
    connect():Promise<{getPrimaryServices():Promise<{uuid:string;getCharacteristics():Promise<{uuid:string}[]>}[]>}>;
    disconnect():void;
  };
}
interface Bluetooth {
  requestDevice(options:{acceptAllDevices:true;optionalServices:string[]}):Promise<Device>;
}
function BluetoothCheck() {
  const bluetooth = (navigator as Navigator & {bluetooth?:Bluetooth}).bluetooth;
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);
  const [device,setDevice] = useState<Device>();
  const [services,setServices] = useState<{uuid:string;ids:string[]}[]>([]);
  const active = useRef(0);
  useEffect(()=>{
    const disconnected = () => {
      active.current++; setDevice(undefined); setBusy(false); setServices([]); setStatus('Dispositivo desconectado.');
    };
    device?.addEventListener('gattserverdisconnected',disconnected);
    return () => {
      device?.removeEventListener('gattserverdisconnected',disconnected);
      device?.gatt?.disconnect();
    };
  },[device]);
  useEffect(()=>()=>{ active.current++; },[]);
  async function select() {
    if (!bluetooth) return;
    const id = ++active.current;
    setBusy(true); setStatus('Elige un dispositivo en el selector del navegador.');
    try {
      const selected = await bluetooth.requestDevice({acceptAllDevices:true,optionalServices:['battery_service','device_information']});
      if (id!==active.current) return;
      setDevice(selected); setStatus('Conectando…');
      const server = await selected.gatt?.connect();
      if (id!==active.current) { selected.gatt?.disconnect(); return; }
      if (!server) throw new Error();
      setStatus('Conectado. Consultando servicios…');
      const list = await server.getPrimaryServices().catch(()=>[]);
      const details = await Promise.all(list.map(async s=>({uuid:s.uuid,ids:(await s.getCharacteristics().catch(()=>[])).map(c=>c.uuid)})));
      if (active.current===id) {
        setServices(details);
        setStatus(details.length ? 'Conectado' : 'Conectado, sin servicios autorizados visibles.');
      }
    } catch (e) {
      if (active.current===id) {
        setDevice(undefined);
        setStatus(e instanceof DOMException && e.name==='NotFoundError' ? 'Selección cancelada o sin dispositivos.' : 'No se pudo conectar. Revisa Bluetooth, permisos y proximidad.');
      }
    } finally { if (active.current===id) setBusy(false); }
  }
  return <ToolPanel title="Bluetooth de bajo consumo (BLE)" description="Solo se consulta el equipo que elijas. Se solicitan los servicios de batería e información del dispositivo. No se modifican valores.">
    {!bluetooth || !window.isSecureContext ? <p className="text-sm text-amber-200">Web Bluetooth no está disponible aquí. En Safari, iOS o Firefox no existe; usa los ajustes Bluetooth del sistema o un navegador compatible con BLE mediante HTTPS.</p> :
      <div className="space-y-3 text-sm">
        {device ? <div className="flex flex-wrap items-center gap-3"><strong className="break-all">{device.name || 'Equipo BLE'}</strong>
          <button className={button.secondary} onClick={()=>{ active.current++; setBusy(false); setDevice(undefined); setServices([]); setStatus('Desconectado'); }}>Desconectar</button></div> :
          <button className={button.primary} disabled={busy} onClick={()=>void select()}>Buscar dispositivo</button>}
        <p role="status">{status}</p>
        {services.map(s=><div key={s.uuid} className="break-all rounded-xl bg-black/20 p-3">
          <p>Servicio: {s.uuid}</p><p className="text-slate-400">Características: {s.ids.join(', ') || 'No disponibles'}</p>
        </div>)}
      </div>}
  </ToolPanel>;
}

export default function NetworkTools({id}:{id:string}) {
  if (id==='local-share') return <LocalShare/>;
  if (id==='bluetooth-check') return <BluetoothCheck/>;
  return <div className="space-y-4"><Connection/>{id==='wifi-info' ? <Wifi/> : <Diagnostics/>}</div>;
}
