import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFiles, MAX_BYTES, MAX_FILES, outputName, prepareEntries } from '../src/services/archiveService';
import { getToolRunnerKind, getToolsForGroup } from '../src/registry/tools';

function file(path:string) {
  const item = new File([], path.split('/').at(-1)!);
  Object.defineProperty(item,'webkitRelativePath',{value:path});
  return item;
}

test('archivador local de Utilidades admite selección múltiple', () => {
  const tool = getToolsForGroup('utilities').find(tool => tool.id==='archive-maker');
  assert.ok(tool?.supportsBatch);
  assert.equal(getToolRunnerKind(tool),'archive');
  assert.equal(tool.processingMode,'CLIENT_SIDE');
});

test('las rutas no escapan de la raíz ni pisan archivos o directorios', () => {
  const files = ['../Fotos/CON.txt','Fotos/a?.txt','Fotos/a*.txt','fotos','__proto__/x',
    'c:/../archivo','c:/../archivo/resumen','Fotos/.env'].map(file);
  assert.deepEqual(prepareEntries(files,true).map(entry => entry.path),[
    'Fotos/_CON.txt','Fotos/a_.txt','Fotos/a_ (2).txt','fotos (2)','___proto__/x',
    'c_/archivo','c_/archivo (2)/resumen','Fotos/.env',
  ]);
  assert.equal(outputName('   demo.7z  ','zip'),'demo.zip');
  assert.equal(outputName('..','7z'),'archivo.7z');
});

test('al aplanar, conserva todos los archivos y normaliza Unicode sin cambiar su orden', () => {
  const files = ['uno/niño.txt','dos/NIÑO.txt','dos/niño (2).txt','niño.txt'].map(file);
  const flat = prepareEntries(files,false);
  assert.deepEqual(flat.map(entry => entry.path),['niño.txt','NIÑO (2).txt','niño (2) (2).txt','niño (3).txt']);
  flat.forEach((entry,index) => assert.equal(entry.file,files[index]));
});

test('controla el tamaño acumulado y la cantidad antes de comprimir, sin excluir ficheros vacíos', () => {
  const empty = file('vacío');
  assert.ok(checkFiles([]));
  assert.equal(checkFiles([empty]),'');
  assert.ok(checkFiles(Array(MAX_FILES+1).fill(empty)));
  assert.ok(checkFiles([{size:MAX_BYTES} as File,{size:1} as File]));
});
