import test from 'node:test';
import assert from 'node:assert/strict';
import { getToolRunnerKind, getToolsForGroup } from '../src/registry/tools';
import { categoryIdForTool } from '../src/services/toolOrigin';
import { deviceRows, runCheck, wifiLinks } from '../src/services/networkChecks';

test('Wi-Fi distingue SSID de BSSID y conserva valores de señal y nombres con dos puntos',()=>{
  assert.deepEqual(wifiLinks('  SSID : Casa:2\n BSSID : 00:00:00:00:00:00\n Señal : 87%\r\n Canal : 6\n'),[{SSID:'Casa:2',Señal:'87%',Canal:'6'}]);
  assert.deepEqual(wifiLinks('SSID 1 : Uno\nSSID 2 : Dos\nAuthentication : WPA2'),[{SSID:'Uno'},{SSID:'Dos',Authentication:'WPA2'}]);
  assert.deepEqual(wifiLinks('Sin conexión'),[]);
});
import { decodeSignal, encodeSignal, readManifest, TRANSFER_LIMIT, verification } from '../src/services/localTransfer';

const description = (hex:string) => [
  'v=0','m=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  `a=fingerprint:sha-256 ${Array(32).fill(hex).join(':')}`,
  'a=candidate:1 1 udp 2113937151 example.local 56789 typ host','',
].join('\r\n');

test('Redes contiene las cuatro herramientas y conserva el destino de retorno',()=>{
  const tools = getToolsForGroup('network');
  assert.deepEqual(tools.map(t=>t.id).sort(),['bluetooth-check','local-share','network-check','wifi-info']);
  for (const tool of tools) {
    assert.equal(getToolRunnerKind(tool),'network');
    assert.equal(categoryIdForTool(tool),'network');
    assert.ok(!tool.requiresServer);
  }
});

test('códigos de vinculación: distingue respuestas y rechaza medios o retransmisores',async()=>{
  const sdp = description('AC');
  const code = await encodeSignal({type:'offer',sdp});
  assert.deepEqual(await decodeSignal(code,'offer'),{type:'offer',sdp});
  await assert.rejects(decodeSignal(code,'answer'));
  for (const malformed of [sdp.replace('typ host','typ relay'),sdp+'m=video 0 RTP/AVP 96\r\n',sdp.replace('a=candidate:','')]) {
    const bad = await encodeSignal({type:'answer',sdp:malformed});
    await assert.rejects(decodeSignal(bad,'answer'));
  }
  await assert.rejects(decodeSignal('VX1.'+'A'.repeat(33000),'offer'));
});

test('la huella es igual en los dos extremos y cambia al sustituir un certificado',async()=>{
  const a=description('0A'), b=description('22');
  assert.equal(await verification(a,b),await verification(b,a));
  assert.notEqual(await verification(a,b),await verification(a,description('CC')));
  await assert.rejects(verification(a+a,b));
});

test('límites de recepción, nombres seguros y archivos vacíos',()=>{
  assert.deepEqual(readManifest([{name:'a/b.txt',size:0}]),[{name:'a_b.txt',size:0}]);
  for (const size of [-1,0.5,NaN,TRANSFER_LIMIT+1]) assert.throws(()=>readManifest([{name:'a',size}]));
  assert.throws(()=>readManifest([{name:'a',size:TRANSFER_LIMIT},{name:'b',size:1}]));
  assert.throws(()=>readManifest(Array(21).fill({name:'x',size:1})));
});

test('el listado local del router admite separadores y encabezados',()=>{
  assert.deepEqual(deviceRows('Nombre;IP\nMóvil;192.168.1.3'),[{Nombre:'Móvil',IP:'192.168.1.3'}]);
  assert.throws(()=>deviceRows('sin encabezados'));
  assert.throws(()=>deviceRows('a,b\n'+'x,y\n'.repeat(1001)));
});

test('las mediciones del sitio no consultan a terceros ni incluyen credenciales',async context=>{
  const calls:string[]=[];
  context.mock.method(globalThis,'fetch',async (url:string,options:RequestInit)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(options.cache,'no-store');
    calls.push(url);
    if (url.startsWith('https://cloudflare-dns.com/')) return Response.json({Status:0,Answer:[{type:1}]});
    if (url.startsWith('https://www.cloudflare.com/')) return new Response('ip=2001:db8::2\n');
    return new Response(new Uint8Array(54002),{headers:{'Content-Type':'image/webp'}});
  });
  const {signal}=new AbortController();
  assert.match(await runCheck('latency',signal),/ms/);
  assert.match(await runCheck('download',signal),/Mb\/s/);
  assert.ok(calls.every(url=>url.startsWith('/brand/')));
  assert.match(await runCheck('dns',signal),/resuelto/);
  assert.equal(await runCheck('ip',signal),'2001:db8::2');
});
