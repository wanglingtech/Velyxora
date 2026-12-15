import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {getToolsForGroup, getToolRunnerKind} from '../src/registry/tools';
import {examples, parseSource, draftLimit, packageURL, projectZip, standalone} from '../src/services/webStudio';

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
