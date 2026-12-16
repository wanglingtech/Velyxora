import test from 'node:test';
import assert from 'node:assert/strict';
import { SQL_DIALECTS, parseSqlSchema } from '../src/services/sqlSchema';
import { buildDiagramLayout } from '../src/services/sqlDiagramLayout';
import { diagramSvg } from '../src/services/sqlImage';
import { webIssues } from '../src/services/webIssues';
import { getToolsForGroup } from '../src/registry/tools';

test('Dev Tools incluye SVG y SQL y los cinco ejemplos generan relaciones', () => {
  for (const id of ['svg-editor','sql-to-diagram']) assert.ok(getToolsForGroup('dev-tools').some(t => t.id === id));
  for (const {id,sample} of SQL_DIALECTS) {
    const schema = parseSqlSchema(sample,id);
    assert.deepEqual(schema.warnings.filter(w=>w.severity==='error'), []);
    assert.ok(buildDiagramLayout(schema).edges.length >= 2,id);
  }
});

test('la imagen conserva claves compuestas, autorreferencias y cardinalidad sin inyectar XML', () => {
  const result = parseSqlSchema(`CREATE TABLE t(a INT,b INT, PRIMARY KEY(a,b),FOREIGN KEY(a,b) REFERENCES t(a,b));
    CREATE TABLE "<script>"(x INT,y INT,FOREIGN KEY(x,y) REFERENCES t);`);
  const layout = buildDiagramLayout(result);
  assert.equal(layout.edges[0].selfReference,true);
  assert.deepEqual(result.relationships[1].referencedColumns,['a','b']);
  const svg = diagramSvg(result,layout,{[layout.edges[1].relationshipId]:'N:M'});
  assert.match(svg,/N:M/);
  assert.match(svg,/&lt;script&gt;/);
  assert.doesNotMatch(svg,/<script>/);
});

test('localiza columnas duplicadas, separadores, literales y errores web', () => {
  for (const [input,code,column] of [
    ['id INT,','DUPLICATE_COLUMN',3], ['nombre TEXT','MISSING_COMMA',3],
  ] as const) {
    const sql = `CREATE TABLE t (\n id INT${code==='DUPLICATE_COLUMN'?',':''}\n  ${input}\n);`;
    const issue = parseSqlSchema(sql).warnings.find(w=>w.code===code);
    assert.deepEqual([issue?.line,issue?.column],[3,column]);
  }
  assert.equal(parseSqlSchema("SELECT 'x").warnings[0].column,8);
  assert.equal(webIssues('js','// ejemplo\nconst x = ;')[0].line,2);
  assert.ok(webIssues('css','a { color: red;').length);
  assert.ok(webIssues('html','<div></span>').length);
});
