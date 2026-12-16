import { csvToJson } from './dataConverterService';

export interface NetworkInfo extends EventTarget {
  type?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

export function deviceRows(csv: string): Record<string,unknown>[] {
  if (csv.length > 262144 || csv.split(/\r?\n/).length > 1002 ||
      csv.split('\n',1)[0].split(/[,;\t]/).length > 32) {
    throw new Error('Usa un CSV de hasta 256 KB, 1.000 equipos y 32 columnas.');
  }
  const {json,error} = csvToJson(csv,'auto');
  if (error || !json.length || json.length > 1000 || Object.keys(json[0]).length < 2)
    throw new Error('El CSV debe tener encabezados y al menos dos columnas.');
  return json;
}

export type Check = 'latency' | 'download' | 'dns' | 'ip';
// Parse only visible link details, ignoring hardware addresses and profile IDs.
export function wifiLinks(input:string) {
  const links:Record<string,string>[]=[];
  let current:Record<string,string>|undefined;
  for (const line of input.slice(0,65536).split(/\r?\n/)) {
    const entry=line.match(/^\s*([^:]+?)\s*:\s*(.+?)\s*$/);
    if (!entry) continue;
    const [,key,value]=entry;
    if (/^SSID(?: \d+)?$/i.test(key)) {
      current={SSID:value};links.push(current);
    } else if (current && /^(signal|señal|channel|canal|radio type|tipo de radio|band|banda|authentication|autenticación|receive rate.*|transmit rate.*|velocidad.*|rssi)$/i.test(key)) {
      current[key]=value;
    }
  }
  return links;
}
export async function runCheck(check:Check, signal:AbortSignal):Promise<string> {
  async function get(url:string,accept='*/*') {
    const response = await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal,headers:{Accept:accept}});
    if (!response.ok) throw new Error();
    return response;
  }
  if (check === 'ip') {
    const text = await (await get('https://www.cloudflare.com/cdn-cgi/trace')).text();
    const ip = text.match(/^ip=([0-9a-f:.]+)$/im)?.[1];
    if (!ip) throw new Error();
    return ip;
  }
  if (check === 'dns') {
    const response = await get('https://cloudflare-dns.com/dns-query?name=example.org&type=A','application/dns-json');
    const dns = await response.json();
    if (dns.Status !== 0 || !dns.Answer?.some((item:{type:number}) => item.type===1)) throw new Error();
    return 'example.org resuelto correctamente por HTTPS';
  }
  // Measure an existing static resource so this works on static hosting too.
  async function sample(index:number) {
    const response = await get(`/brand/velyxora-logo-3-1.webp?measure=${Date.now()}-${index}`);
    if (!response.headers.get('content-type')?.startsWith('image/')) throw new Error();
    return (await response.arrayBuffer()).byteLength;
  }
  if (check === 'latency') {
    const ms = [];
    for (let i=0;i<5;i++) {
      const start = performance.now();
      await sample(i);
      ms.push(performance.now()-start);
    }
    return `${Math.round(ms.sort((a,b)=>a-b)[2])} ms · mediana de 5 descargas HTTP`;
  }
  const start = performance.now();
  const bytes = await Promise.all(Array.from({length:16},(_,i)=>sample(i)));
  const total=bytes.reduce((sum,n)=>sum+n,0);
  const duration=Math.max(1,performance.now()-start);
  const rate = 8*total/duration/1000;
  return `${rate.toFixed(1)} Mb/s · ${Math.round(total/1024)} KiB en ${Math.round(duration)} ms desde VELYXORA`;
}
