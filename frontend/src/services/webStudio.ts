import JSZip from 'jszip';

export const examples = {
  html:`<main class="card">
  <h1>¡Hola, mundo!</h1>
  <button id="count">Pulsaciones: 0</button>
</main>`,
  css:`body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #101525;
  color: white;
  font: 16px system-ui;
}
.card { padding: 1rem; text-align: center; }
button {
  background: #6ee7c9;
  border: 0;
  border-radius: 2rem;
  padding: .8rem 1.4rem;
  cursor: pointer;
}`,
  js:`const button = document.querySelector('#count');
let count = 0;
button.onclick = () => {
  button.textContent = 'Pulsaciones: ' + ++count;
  console.log({ count });
};
console.info('Vista lista');`,
};
export type Source = typeof examples;
export type Language = keyof Source;
export const draftKey='vx-studio-1';
export const draftLimit=1024*1024;
export const bytes=(value:string)=>new Blob([value]).size;
export function parseSource(text:string):Source {
  if (bytes(text)>draftLimit) throw Error('El proyecto supera 1 MiB.');
  const data=JSON.parse(text);
  if (!data || !Object.keys(examples).every(k=>typeof data[k]==='string')) throw Error('Proyecto no válido.');
  return {html:data.html,css:data.css,js:data.js};
}

export const packages=[
  {name:'Day.js · dayjs',file:'dayjs@1.11.13/dayjs.min.js'},
  {name:'Chart.js · Chart',file:'chart.js@4.4.9/dist/chart.umd.min.js'},
  {name:'Vue · Vue',file:'vue@3.5.13/dist/vue.runtime.global.prod.js'},
  {name:'Tailwind CSS',file:'@tailwindcss/browser@4.1.11/dist/index.global.js'},
  {name:'Lucide',file:'lucide@0.468.0/dist/umd/lucide.min.js'},
  {name:'GSAP',file:'gsap@3.12.5/dist/gsap.min.js'},
  {name:'Alpine.js',file:'alpinejs@3.14.9/dist/cdn.min.js'},
  {name:'Font Awesome',file:'@fortawesome/fontawesome-free@6.5.2/js/all.min.js'},
  {name:'Bootstrap CSS',file:'bootstrap@5.3.3/dist/css/bootstrap.min.css'},
  {name:'Bootstrap JS',file:'bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js'},
  {name:'Three.js',file:'three@0.128.0/build/three.min.js'},
];
export const cacheName='vx-studio-libraries-v1';
export function packageURL(file:string) {
  if (!packages.some(p=>p.file===file)&&!/^@?[\w.-]+(?:\/[\w.-]+)?@[\w.-]+\/[\w./-]+\.(js|css)$/.test(file)) throw Error('Usa una URL npm de jsDelivr con versión y archivo JS o CSS.');
  return `https://cdn.jsdelivr.net/npm/${file}`;
}
export async function getPackage(file:string,download:boolean) {
  const url=packageURL(file);
  const cache=window.caches ? await caches.open(cacheName) : null;
  const hit=await cache?.match(url);
  if (!hit && !download) return '';
  const response=hit ?? await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if (!response.ok || !response.body) throw Error('Descarga no disponible.');
  const reader=response.body.getReader();
  const decoder=new TextDecoder();
  let size=0, source='';
  while (true) {
    const {done,value}=await reader.read();
    if (done) break;
    size+=value.byteLength;
    if (size>2*1024*1024) {
      await reader.cancel();
      throw Error('Biblioteca demasiado grande (máximo 2 MiB).');
    }
    source+=decoder.decode(value,{stream:true});
  }
  source+=decoder.decode();
  if(file.endsWith('.css')){
    source=source.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi,(match,quote,path)=>{
      if(/^(?:data:|https?:|\/\/|#)/i.test(path.trim()))return match;
      try{return `url(${quote}${new URL(path.trim(),url).href}${quote})`;}catch{return match;}
    });
  }
  if (!hit && cache) await cache.put(url,new Response(source));
  return source;
}

function documentHTML(markup:string,style:string,scripts:string) {
  const clean=markup.replace(/<link\b[^>]*\bhref=["'](?:\.\/)?styles?\.css["'][^>]*>/gi,'')
    .replace(/<script\b[^>]*\bsrc=["'](?:\.\/)?app\.js["'][^>]*>\s*<\/script>/gi,'');
  if (/^\s*(?:<!doctype html>\s*)?<html\b/i.test(clean)) {
    const styled=/<\/head>/i.test(clean)?clean.replace(/<\/head>/i,()=>`${style}</head>`):clean.replace(/<html\b[^>]*>/i,tag=>`${tag}<head>${style}</head>`);
    return /<\/body>/i.test(styled)?styled.replace(/<\/body>/i,()=>`${scripts}</body>`):styled+scripts;
  }
  return `<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prototipo</title>${style}</head>\n<body>${clean}\n${scripts}</body></html>`;
}

export function standalone(source:Source,libraries:string[]) {
  const style=source.css.replace(/<\/style/gi,'<\\/style');
  const scripts=[...libraries,source.js].map(code=>`<script>${code.replace(/<\/script/gi,'<\\/script')}\n</script>`).join('\n');
  return documentHTML(source.html,`<style>${style}</style>`,scripts);
}

export function projectZip(source:Source,libraries:string[],svg='',project:unknown=source) {
  const zip=new JSZip();
  zip.file('proyecto.json',JSON.stringify(project));
  zip.file('assets.svg',svg);
  zip.file('prototipo.unico.html',standalone(source,libraries));
  zip.file('index.html',documentHTML(source.html,'<link rel="stylesheet" href="style.css">','<script src="vendor.js"></script><script src="app.js"></script>'));
  zip.file('style.css',source.css);
  zip.file('app.js',source.js);
  zip.file('vendor.js',libraries.join('\n;\n'));
  zip.file('package.json',JSON.stringify({private:true,scripts:{start:'node server.mjs'}},null,2));
  zip.file('server.mjs',`import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const routes = new Map([['/', 'index.html'], ['/style.css','style.css'], ['/app.js','app.js'], ['/vendor.js','vendor.js']]);
createServer((req,res) => {
  const file = req.url==='/assets.svg'?'assets.svg':routes.get(req.url);
  if (!file) return res.writeHead(404).end();
  const type = file.endsWith('.svg')?'image/svg+xml':file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html';
  res.writeHead(200, {'Content-Type': type+'; charset=utf-8'});
  res.end(readFileSync(new URL(file, import.meta.url)));
}).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'));
`);
  zip.file('LEEME.txt','Abre index.html o ejecuta npm start con Node.js instalado. Importa proyecto.json en VELYXORA y vuelve a activar tus bibliotecas. Revisa sus licencias antes de redistribuir.');
  return zip.generateAsync({type:'blob',compression:'DEFLATE'});
}
