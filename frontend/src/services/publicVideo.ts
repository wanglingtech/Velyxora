const formats:Record<string,string>={
  'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/x-matroska':'mkv',
  'video/ogg':'ogv','video/x-m4v':'m4v','video/x-msvideo':'avi','video/mpeg':'mpeg',
};
export function publicVideoUrl(input:string,base?:string){
  const u=new URL(input,base);
  const host=u.hostname;
  if(u.protocol!=='https:'||u.username||u.password||u.port||!host.includes('.')||
    host.endsWith('.')||/^\d+\.\d+\.\d+\.\d+$/.test(host)||/\.(localhost|local|internal|lan)$/i.test(host))
    throw Error('Usa un enlace HTTPS público sin credenciales.');
  u.hash='';
  return u.href;
}
export function videoExtension(bytes:Uint8Array,mime:string){
  const header=String.fromCharCode(...bytes.slice(0,16));
  if(header.slice(4,8)==='ftyp'&&['isom','iso2','iso5','iso6','mp41','mp42','avc1','dash','M4V ','qt  '].includes(header.slice(8,12)))
    return header.slice(8,12)==='qt  '?'mov':'mp4';
  if(header.startsWith('\x1a\x45\xdf\xa3'))return mime==='video/x-matroska'?'mkv':'webm';
  if(header.startsWith('RIFF')&&header.slice(8,12)==='AVI ')return 'avi';
  if(header.startsWith('OggS')&&mime==='video/ogg')return 'ogv';
  if(header.startsWith('\0\0\x01')&&mime==='video/mpeg')return 'mpeg';
  throw Error('El contenido recibido no coincide con un vídeo compatible.');
}
export function sources(html:string,base:string){
  // Template contents stay inert: never mount the remote document or run a player.
  const el=document.createElement('template');
  el.innerHTML=html;
  const urls=new Set<string>();
  for(const node of el.content.querySelectorAll('video[src],video source[src],meta[property="og:video"],meta[property="og:video:url"],meta[property="og:video:secure_url"],meta[itemprop="contentUrl"]')){
    const value=node.getAttribute('src')||node.getAttribute('content');
    if(!value)continue;
    try{
      const url=publicVideoUrl(value,base);
      if(url!==base&&!/\.(m3u8|mpd)$/i.test(new URL(url).pathname))urls.add(url);
    }catch{continue;}
    if(urls.size===12)break;
  }
  return [...urls];
}
async function readBody(response:Response,max:number,progress:(n:number)=>void){
  const reader=response.body?.getReader();
  if(!reader)throw Error('Respuesta vacía.');
  const chunks:Uint8Array<ArrayBuffer>[]=[];
  let size=0;
  try{
    if(Number(response.headers.get('content-length'))>max)throw Error('El recurso supera el límite local.');
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>max)throw Error('El recurso supera el límite local.');
      chunks.push(value.slice());progress(size);
    }
    return new Blob(chunks);
  }finally{await reader.cancel();}
}
export async function fetchVideo(input:string,signal:AbortSignal,progress:(n:number)=>void){
  const url=publicVideoUrl(input);
  const res=await fetch(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  const mime=res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()??'';
  if(!res.ok||res.status===206||!(Object.hasOwn(formats,mime)||['text/html','application/octet-stream'].includes(mime))){
    await res.body?.cancel();
    throw Error(`No se recibió un vídeo completo (HTTP ${res.status}, ${mime||'sin formato'}).`);
  }
  if(mime==='text/html'){
    const links=sources(await (await readBody(res,2000000,progress)).text(),url);
    if(!links.length)throw Error('Página sin archivo de vídeo público visible. Un reproductor externo o dinámico necesita un enlace directo del proveedor.');
    return {links};
  }
  const blob=await readBody(res,256*1024*1024,progress);
  const ext=videoExtension(new Uint8Array(await blob.slice(0,16).arrayBuffer()),mime);
  return {blob,ext};
}
