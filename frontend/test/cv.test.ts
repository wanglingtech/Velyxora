import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFDict, PDFHexString, PDFName } from 'pdf-lib';
import { compose,initial,parseProject,templates } from '../src/services/cv';

test('CV: cuatro estilos y migración de índices anteriores sin perder contenido',()=>{
  assert.deepEqual(templates.map(t=>t.name.split(' — ')[0]),['Órbita','Pulso','Nébula','Clásico']);
  for(const [theme,expected] of [0,3,0,1,2,3].entries()){
    const migrated=parseProject(JSON.stringify({version:1,theme,source:'Mi CV',images:{}}));
    assert.equal(migrated.theme,expected);
    assert.equal(migrated.source,'Mi CV');
    assert.deepEqual(parseProject(JSON.stringify(migrated)),migrated);
  }
});

test('CV: cada fragmento de un enlace largo conserva su destino en el PDF',async()=>{
  const href='https://example.org/portfolio?q=uno&lang=es';
  const source=`Texto [${'mi proyecto '.repeat(20)}](${href}) final\n@pagina\n@skill Idiomas :: Español`;
  const result=await compose({...initial,source});
  assert.deepEqual(result.issues,[]);
  assert.equal(result.pages.length,2);
  const links=result.pages[0].filter(b=>b.href===href);
  assert.ok(links.length>1);
  const doc=await PDFDocument.load(await (await result.save()).arrayBuffer());
  const annotations=doc.getPage(0).node.Annots()!;
  assert.equal(annotations.size(),links.length);
  links.forEach((_,i)=>{
    const annotation=annotations.lookup(i,PDFDict);
    const action=annotation.lookup(PDFName.of('A'),PDFDict);
    assert.equal(action.lookup(PDFName.of('URI'),PDFHexString).decodeText(),href);
  });
});

test('CV: un destino ejecutable no produce enlaces',async()=>{
  const result=await compose({...initial,source:'[texto](javascript:alert(1))'});
  assert.equal(result.issues.length,1);
  assert.ok(result.pages.flat().every(b=>!b.href));
});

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
