import test from 'node:test';
import assert from 'node:assert/strict';
import {publicVideoUrl,videoExtension} from '../src/services/publicVideo';

test('vídeos relativos y URL públicas sin credenciales',()=>{
  assert.equal(publicVideoUrl('../a.mp4?t=1#x','https://example.org/p/1'),'https://example.org/a.mp4?t=1');
  for(const url of ['https://127.1/test','http://example.org','https://user@example.org','javascript:alert(1)','https://[::1]/'])
    assert.throws(()=>publicVideoUrl(url));
});
test('no descarga HTML disfrazado de vídeo y reconoce contenedores',()=>{
  const bytes=(s:string)=>new TextEncoder().encode(s);
  assert.throws(()=>videoExtension(bytes('<html>error'),'video/mp4'));
  assert.equal(videoExtension(bytes('0000ftypisom'),'application/octet-stream'),'mp4');
  assert.equal(videoExtension(Uint8Array.of(26,69,223,163),'video/webm'),'webm');
});
