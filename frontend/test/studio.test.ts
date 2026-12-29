import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {compile,splitDocument,readStudio} from '../src/services/studioFiles';

test('único, separado y ZIP conservan SVG, estilos y scripts',async()=>{
  const files=splitDocument('<style>p{}</style><svg><circle/></svg><style>b{}</style><script>let n=1</script><script>n++</script>');
  const source=compile(files,false);
  assert.equal(source.html,files.svg);
  assert.equal(source.css,'p{}\nb{}');
  assert.match(source.js,/let n=1[\s\S]+n\+\+/);
  const project={files,workspaceMode:'grid'};
  const archive=await JSZip.loadAsync(await (await projectZip(source,[],files.svg,project)).arrayBuffer());
  assert.equal(await archive.file('assets.svg')!.async('text'),files.svg);
  assert.deepEqual(readStudio(await archive.file('proyecto.json')!.async('text')),{files,mode:2,libraries:[]});
  assert.throws(()=>readStudio(JSON.stringify({files:{...files,svg:123}})));
  assert.throws(()=>readStudio(JSON.stringify({files,libraries:[1]})));
  const typed=splitDocument('<style media="screen">a{}</style><script type="application/json">{"x":1}</script><script type="module">export {}</script>');
  assert.equal(typed.css,'a{}');
  assert.match(typed.html,/application\/json/);
  assert.equal(typed.js,'export {}');
});

test('un documento completo conserva atributos de página en modo separado',()=>{
  const doc=splitDocument('<!doctype html><html lang="es"><head><title>Demo</title><style>h1{color:gold}</style></head><body class="tema oscuro"><h1>Hola</h1><script>document.title="Listo"</script></body></html>');
  assert.match(doc.html,/<body class="tema oscuro">/);
  assert.match(doc.html,/<h1>Hola<\/h1>/);
  assert.equal(doc.css,'h1{color:gold}');
  assert.equal(doc.js,'document.title="Listo"');
  const source=compile(doc,false);
  assert.match(source.html,/<body class="tema oscuro">/);
  assert.equal(source.css,'h1{color:gold}');
  assert.equal(source.js,'document.title="Listo"');
});
import {getToolsForGroup, getToolRunnerKind} from '../src/registry/tools';
import {examples, parseSource, draftLimit, packageURL, projectZip, standalone} from '../src/services/webStudio';

test('un dashboard HTML completo conserva su cabecera y no carga app.js dos veces',async()=>{
  const source={html:'<!DOCTYPE html><html lang="es"><head><title>Nova</title><link rel="stylesheet" href="styles.css"></head><body class="dark"><main></main><script src="app.js"></script></body></html>',css:'main{display:grid}',js:'const $ = s=>document.querySelector(s);'};
  const html=standalone(source,[]);
  assert.equal(html.match(/<!doctype/gi)?.length,1);
  assert.match(html,/<title>Nova<\/title>/);
  assert.match(html,/<body class="dark">/);
  assert.doesNotMatch(html,/app\.js|styles\.css/);
  assert.ok(html.includes(source.js));
  const zip=await JSZip.loadAsync(await (await projectZip(source,[])).arrayBuffer());
  const index=await zip.file('index.html')!.async('text');
  assert.equal(index.match(/app\.js/g)?.length,1);
  assert.equal(index.match(/style\.css/g)?.length,1);
});

test('periféricos y editor tienen rutas y runners locales',()=>{
  const tools=getToolsForGroup('devices');
  assert.equal(tools.length,8);
  assert.ok(tools.every(t=>getToolRunnerKind(t)==='devices' && !t.requiresServer));
  assert.ok(getToolsForGroup('dev-tools').some(t=>getToolRunnerKind(t)==='studio'));
});

test('el borrador limita bytes y excluye dependencias de un JSON externo',()=>{
  assert.deepEqual(parseSource(JSON.stringify({...examples,libraries:['externa']})),examples);
  assert.throws(()=>parseSource('{"js":1}'));
  assert.throws(()=>parseSource(JSON.stringify({...examples,html:'🌎'.repeat(draftLimit/3)})));
  assert.throws(()=>packageURL('https://example.org/extra.js'));
});

test('exportación autónoma y ZIP conservan el código y el orden de ejecución',async()=>{
  const source={...examples,js:`console.log("</script>")`};
  const library='window.answer=42;';
  const page=standalone(source,[library]);
  assert.ok(page.indexOf(library)<page.indexOf(source.js.slice(0,10)));
  assert.equal(page.match(/<\/script>/g)?.length,2);
  const zip=await JSZip.loadAsync(await (await projectZip(source,[library])).arrayBuffer());
  assert.deepEqual(parseSource(await zip.file('proyecto.json')!.async('text')),source);
  assert.equal(await zip.file('vendor.js')!.async('text'),library);
  assert.equal(await zip.file('app.js')!.async('text'),source.js);
});
