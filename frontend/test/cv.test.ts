import test from 'node:test';
import assert from 'node:assert/strict';
import { compose,initial,parseProject,templates } from '../src/services/cv';

test('CV: plantillas, saltos y PDF',async()=>{
  for(const theme of templates.keys()){
    const p={...initial,theme,source:initial.source+'\n---\n## Referencias'};
    const result=await compose(parseProject(JSON.stringify(p)));
    assert.deepEqual(result.issues,[]);
    assert.equal(result.pages.length,2);
    assert.equal(await (await result.save()).slice(0,5).text(),'%PDF-');
  }
});
test('CV: límites, ajuste de texto, recursos y diagnóstico',async()=>{
  const layout=await compose({...initial,source:'@foto1\n'+'A'.repeat(6000)});
  assert.equal(layout.issues[0].line,1);
  assert.ok(layout.pages.length>1);
  assert.ok(layout.pages.flat().every(b=>b.width<=499));
  assert.throws(()=>parseProject(JSON.stringify({...initial,images:{foto1:'https://example.org'}})));
});
