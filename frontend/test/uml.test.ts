import test from 'node:test';
import assert from 'node:assert/strict';
import {models,parseUml,itemLine,linkLine} from '../src/services/uml';

test('14 modelos UML: ejemplos editables y relaciones válidas',()=>{
  assert.equal(new Set(models.map(m=>m.name)).size,14);
  models.forEach(({sample},index)=>{
    const {items,links,issues}=parseUml(index,sample);
    assert.deepEqual(issues,[]);
    assert.ok(items.length>=2);
    const copy=parseUml(index,[...items.map(itemLine),...links.map(linkLine)].join('\n'));
    assert.deepEqual(copy.items,items);
    assert.deepEqual(copy.links,links);
  });
});
test('detecta referencias rotas, ids duplicados y tiempos invertidos',()=>{
  assert.deepEqual(parseUml(0,'clase a 1 2\nclase a 3 4\na herencia b').issues.map(i=>i.line),[2,3]);
  assert.equal(parseUml(13,'señal x 10 20 | reloj | 2:alto | 1:bajo').issues.length,1);
});
